BEGIN;

-- Allow a completion to reference only a shared item or the account's own item.
ALTER POLICY "Users can manage their daily checklist"
ON public.daily_checklist
WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.checklist_items AS item
    WHERE item.id = daily_checklist.item_id
      AND (item.user_id IS NULL OR item.user_id = auth.uid())
  )
);

-- Old clients could already have created a cross-owner reference. Preserve both
-- records until the affected owner corrects it, including on account deletion.
CREATE INDEX daily_checklist_item_owner_idx ON public.daily_checklist (item_id, user_id);

CREATE FUNCTION teman_private.guard_checklist_delete() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF OLD.user_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.daily_checklist AS completion
    WHERE completion.item_id = OLD.id AND completion.user_id <> OLD.user_id
  ) THEN
    RAISE EXCEPTION 'legacy checklist ownership requires reconciliation' USING ERRCODE = '23503';
  END IF;
  RETURN OLD;
END
$$;

REVOKE ALL ON FUNCTION teman_private.guard_checklist_delete() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER guard_checklist_delete
BEFORE DELETE ON public.checklist_items
FOR EACH ROW EXECUTE FUNCTION teman_private.guard_checklist_delete();

COMMIT;
