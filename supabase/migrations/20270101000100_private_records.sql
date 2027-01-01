-- Versioned account records. Access tokens select an account, and only these
-- RPCs can change records or acknowledgements.
BEGIN;

CREATE SCHEMA teman_private;
REVOKE ALL ON SCHEMA teman_private FROM PUBLIC, anon, authenticated;

CREATE TABLE public.private_records (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  key text COLLATE "C" NOT NULL CHECK (char_length(key) BETWEEN 1 AND 200 AND btrim(key) <> ''),
  value jsonb NOT NULL,
  version bigint NOT NULL CHECK (version BETWEEN 1 AND 9007199254740991),
  deleted boolean NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (user_id, key),
  CHECK (NOT deleted OR value = 'null'::jsonb)
);

CREATE TABLE teman_private.receipts (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  operation_id uuid NOT NULL,
  request_digest bytea NOT NULL,
  response jsonb NOT NULL,
  PRIMARY KEY (user_id, operation_id)
);

ALTER TABLE public.private_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE teman_private.receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.private_records, teman_private.receipts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.private_records TO authenticated;
CREATE FUNCTION teman_private.live_owner() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT s.user_id FROM auth.sessions s
  WHERE s.user_id = auth.uid() AND s.id::text = auth.jwt() ->> 'session_id'
$$;

CREATE POLICY private_records_read_owner ON public.private_records
  FOR SELECT TO authenticated USING ((SELECT teman_private.live_owner()) = user_id);

-- Protect legacy tables without an owner FK, including older variants of the
-- two legacy tables that already had a FK in another migration.
DO $$
DECLARE relation text;
BEGIN
  FOREACH relation IN ARRAY ARRAY[
    'fasting_log', 'tarawih_log', 'sedekah_log', 'ramadan_goals', 'daily_status', 'reflections'
  ] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_catalog.pg_constraint
      WHERE conrelid = format('public.%I', relation)::regclass
        AND confrelid = 'auth.users'::regclass AND contype = 'f' AND confdeltype = 'c'
    ) THEN
      EXECUTE format(
        'ALTER TABLE public.%I ADD CONSTRAINT private_owner_fk FOREIGN KEY (user_id)
         REFERENCES auth.users(id) ON DELETE CASCADE NOT VALID', relation
      );
    END IF;
  END LOOP;
END
$$;

CREATE FUNCTION teman_private.assert_owner(p_owner uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE owner_id uuid := auth.uid();
BEGIN
  IF owner_id IS NULL OR owner_id IS DISTINCT FROM p_owner THEN
    RAISE EXCEPTION 'Private account changed' USING ERRCODE = '42501';
  END IF;
  IF teman_private.live_owner() IS DISTINCT FROM owner_id THEN
    RAISE EXCEPTION 'Private session expired' USING ERRCODE = '28000';
  END IF;
  RETURN owner_id;
END
$$;

CREATE FUNCTION teman_private.record_json(record public.private_records) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'key', record.key, 'value', record.value, 'version', record.version,
    'deleted', record.deleted, 'updatedAt', record.updated_at
  )
$$;

CREATE FUNCTION public.private_apply(p_owner uuid, p_operations jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  owner_id uuid := teman_private.assert_owner(p_owner);
  operation jsonb;
  op_id uuid;
  operation_key text;
  base_version bigint;
  removing boolean;
  prior teman_private.receipts%ROWTYPE;
  fingerprint bytea;
  current_record public.private_records%ROWTYPE;
  result jsonb;
  results jsonb := '[]'::jsonb;
BEGIN
  -- Serializes one account, including first writes to a key and deletion.
  PERFORM 1 FROM auth.users WHERE id = owner_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Private session expired' USING ERRCODE = '28000';
  END IF;
  IF jsonb_typeof(p_operations) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Invalid private operations' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_operations) > 64 THEN
    RAISE EXCEPTION 'Private operation batch is too large' USING ERRCODE = '22023';
  END IF;

  FOR operation IN SELECT value FROM jsonb_array_elements(p_operations) LOOP
    operation_key := operation ->> 'key';
    IF jsonb_typeof(operation) IS DISTINCT FROM 'object'
      OR jsonb_typeof(operation -> 'key') IS DISTINCT FROM 'string'
      OR operation_key IS NULL OR btrim(operation_key) = '' OR char_length(operation_key) > 200
      OR jsonb_typeof(operation -> 'id') IS DISTINCT FROM 'string'
      OR jsonb_typeof(operation -> 'baseVersion') IS DISTINCT FROM 'number'
      OR (operation ->> 'baseVersion') !~ '^[0-9]{1,16}$'
      OR jsonb_typeof(operation -> 'deleted') IS DISTINCT FROM 'boolean'
      OR jsonb_typeof(operation -> 'createdAt') IS DISTINCT FROM 'string'
      OR NOT (operation ? 'value') THEN
      RAISE EXCEPTION 'Invalid private operation' USING ERRCODE = '22023';
    END IF;
    op_id := (operation ->> 'id')::uuid;
    base_version := (operation ->> 'baseVersion')::bigint;
    removing := (operation ->> 'deleted')::boolean;
    IF base_version >= 9007199254740991 OR (removing AND operation -> 'value' <> 'null'::jsonb) THEN
      RAISE EXCEPTION 'Invalid private version or deletion' USING ERRCODE = '22023';
    END IF;

    -- Keep proof of identity without keeping deleted journal text in the retry ledger.
    fingerprint := sha256(convert_to(operation::text, 'UTF8'));
    SELECT r.* INTO prior FROM teman_private.receipts r
      WHERE r.user_id = owner_id AND r.operation_id = op_id;
    IF FOUND THEN
      IF prior.request_digest IS DISTINCT FROM fingerprint THEN
        RAISE EXCEPTION 'Private operation identity already used' USING ERRCODE = '22023';
      END IF;
      IF prior.response ->> 'status' = 'applied' THEN
        result := jsonb_set(prior.response, '{record,value}', operation -> 'value');
      ELSE
        -- The conflict still exists. Let the client compare its edit to the latest version.
        SELECT r.* INTO current_record FROM public.private_records r
          WHERE r.user_id = owner_id AND r.key = operation_key;
        result := prior.response || jsonb_build_object('record',
          CASE WHEN current_record.version IS NULL THEN NULL ELSE teman_private.record_json(current_record) END);
      END IF;
      results := results || jsonb_build_array(result);
      CONTINUE;
    END IF;

    SELECT r.* INTO current_record FROM public.private_records r
      WHERE r.user_id = owner_id AND r.key = operation_key;
    IF coalesce(current_record.version, 0) <> base_version THEN
      result := jsonb_build_object('id', op_id, 'status', 'conflict', 'record',
        CASE WHEN current_record.version IS NULL THEN NULL ELSE teman_private.record_json(current_record) END);
    ELSE
      INSERT INTO public.private_records (user_id, key, value, version, deleted)
      VALUES (owner_id, operation_key, operation -> 'value', base_version + 1, removing)
      ON CONFLICT (user_id, key) DO UPDATE
        SET value = excluded.value, version = excluded.version,
            deleted = excluded.deleted, updated_at = excluded.updated_at
      RETURNING * INTO current_record;
      result := jsonb_build_object(
        'id', op_id, 'status', 'applied', 'record', teman_private.record_json(current_record)
      );
    END IF;
    INSERT INTO teman_private.receipts (user_id, operation_id, request_digest, response)
    VALUES (owner_id, op_id, fingerprint, result #- '{record,value}');
    results := results || jsonb_build_array(result);
  END LOOP;
  RETURN results;
END
$$;

CREATE FUNCTION public.private_changes(p_owner uuid, p_after text, p_limit integer) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE owner_id uuid := teman_private.assert_owner(p_owner);
BEGIN
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 200 OR char_length(p_after) > 200 THEN
    RAISE EXCEPTION 'Invalid private page' USING ERRCODE = '22023';
  END IF;
  RETURN (
    SELECT coalesce(jsonb_agg(teman_private.record_json(r) ORDER BY r.key), '[]'::jsonb)
    FROM (
      SELECT records.* FROM public.private_records records
      WHERE records.user_id = owner_id AND (p_after IS NULL OR records.key > p_after)
      ORDER BY records.key
      LIMIT p_limit
    ) r
  );
END
$$;

CREATE FUNCTION public.private_legacy(p_owner uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  owner_id uuid := teman_private.assert_owner(p_owner);
  relation text;
  archive jsonb := '{}'::jsonb;
  rows jsonb;
BEGIN
  FOREACH relation IN ARRAY ARRAY[
    'profiles', 'daily_status', 'daily_tracker', 'reading_progress', 'dhikr_sessions',
    'ramadan_goals', 'reflections', 'tarawih_log', 'sedekah_log', 'fasting_log',
    'checklist_items', 'daily_checklist', 'dhikr_presets', 'bookmarks', 'juz30_memorization_progress'
  ] LOOP
    EXECUTE format(
      'SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.id), ''[]''::jsonb)
       FROM public.%I t WHERE t.user_id = $1', relation
    ) INTO rows USING owner_id;
    archive := archive || jsonb_build_object(relation, rows);
  END LOOP;
  RETURN archive;
END
$$;

CREATE FUNCTION public.private_delete_account(p_owner uuid, p_confirmed boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE owner_id uuid := teman_private.assert_owner(p_owner);
BEGIN
  IF p_confirmed IS NOT TRUE THEN RETURN false; END IF;
  -- Supabase Auth sessions and the application's private rows cascade from this row.
  DELETE FROM auth.users WHERE id = owner_id;
  RETURN FOUND;
END
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA teman_private FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION teman_private.live_owner() TO authenticated;
REVOKE ALL ON FUNCTION public.private_apply(uuid, jsonb), public.private_changes(uuid, text, integer),
  public.private_legacy(uuid), public.private_delete_account(uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.private_apply(uuid, jsonb), public.private_changes(uuid, text, integer),
  public.private_legacy(uuid), public.private_delete_account(uuid, boolean) TO authenticated;

COMMIT;