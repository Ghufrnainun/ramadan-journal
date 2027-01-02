import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { Lang } from '@/i18n';
import { activities, type Day, type DayVersions, type Entries, type Fasting, type JournalVersions, type Journey } from '@/lib/journey';
import { formatFor } from '@/lib/journey/format';

export type Run = (task: () => Promise<unknown>) => Promise<boolean>;
interface Props {
  journey: Journey;
  day: Day;
  entries: Partial<Entries>;
  lang: Lang;
  run: Run;
}
const labels = {
  id: { ongoing: 'Sedang berpuasa', completed: 'Selesai berpuasa', 'not-fasting': 'Tidak berpuasa',
    subuh: 'Subuh', zuhur: 'Zuhur', asar: 'Asar', maghrib: 'Maghrib', isya: 'Isya',
    tarawih: 'Tarawih', tadarus: 'Tadarus', charity: 'Sedekah' },
  en: { ongoing: 'Fasting in progress', completed: 'Fast completed', 'not-fasting': 'Not fasting',
    subuh: 'Fajr', zuhur: 'Dhuhr', asar: 'Asr', maghrib: 'Maghrib', isya: 'Isha',
    tarawih: 'Tarawih', tadarus: 'Quran reading', charity: 'Charity' },
};

type TrackerProps = Props & { versions: DayVersions };

function FastingReason({ journey, day, entries, lang, run, versions }: TrackerProps) {
  const id = lang === 'id';
  const [edit, setEdit] = useState<{ text: string; base: DayVersions }>();
  const reason = edit?.text ?? entries.fasting?.reason ?? '';
  const base = edit?.base ?? versions;
  return <>
    <label className="block">{id ? 'Alasan (opsional)' : 'Reason (optional)'}
      <Input value={reason} onChange={e => setEdit({ text: e.target.value, base })} />
    </label>
    <Button variant="outline" onClick={async () => {
      if (await run(() => journey.save(day, 'fasting', { state: 'not-fasting', reason },
        base.fasting ?? null, base.origin))) setEdit(undefined);
    }}>
      {id ? 'Simpan alasan' : 'Save reason'}
    </Button>
  </>;
}

export function Tracker(props: TrackerProps) {
  const { journey, day, entries, lang, run, versions } = props;
  const id = lang === 'id';
  const state = entries.fasting?.state;
  const text = labels[lang];
  return <>
    <fieldset className="space-y-2">
      <legend>{id ? 'Puasa' : 'Fasting'}</legend>
      <label className="block">
        <input type="radio" name="fast" checked={!state}
          onChange={() => run(() => journey.remove(day, 'fasting', versions.fasting ?? null, versions.origin))} />
        {' '}{id ? 'Belum dicatat' : 'Not recorded'}
      </label>
      {(['ongoing', 'completed', 'not-fasting'] as const).map((value: Fasting['state']) =>
        <label key={value} className="block">
          <input type="radio" name="fast" checked={value === state}
            onChange={() => run(() => journey.save(day, 'fasting', { state: value }, versions.fasting ?? null, versions.origin))} />
          {' '}{text[value]}
        </label>)}
      {state === 'not-fasting' && <FastingReason key={versions.origin} {...props} />}
    </fieldset>
    <fieldset className="space-y-2">
      <legend>{formatFor(lang).activities(activities.filter(name => entries[name]).length)}</legend>
      {activities.map(name => <label key={name} className="block">
        <input type="checkbox" checked={!!entries[name]} onChange={() => run(() =>
          entries[name] ? journey.remove(day, name, versions[name], versions.origin)
            : journey.save(day, name, true, null, versions.origin))} />
        {' '}{text[name]}
      </label>)}
    </fieldset>
  </>;
}

export function JournalEditor({ journey, day, entries, lang, run, versions, onBeginEdit }: Props & {
  onBeginEdit: () => void;
  versions: JournalVersions;
}) {
  const id = lang === 'id';
  const current = entries.draft ?? entries.journal;
  const [edit, setEdit] = useState<{ day: Day; text: string; mood: string; base: typeof versions }>();
  const form = edit ?? { day, text: current?.text ?? '', mood: current?.mood ?? '', base: versions };

  function update(field: 'text' | 'mood', value: string) {
    if (!edit) onBeginEdit();
    setEdit({ ...form, [field]: value });
  }

  async function save(kind: 'draft' | 'journal') {
    const done = await run(async () => {
      const value = form.mood ? { text: form.text, mood: form.mood } : { text: form.text };
      if (kind === 'journal') await journey.saveJournal(form.day, value, form.base);
      else await journey.saveDraft(form.day, value, form.base);
    });
    if (done) setEdit(undefined);
  }

  return <div className="space-y-3">
    <label className="block">{id ? 'Jurnal pribadi' : 'Private journal'}
      <Textarea rows={6} value={form.text} onChange={e => update('text', e.target.value)} />
    </label>
    <label className="block">{id ? 'Suasana hati (opsional)' : 'Mood (optional)'}
      <Input value={form.mood} onChange={e => update('mood', e.target.value)} />
    </label>
    <div className="flex flex-wrap gap-2">
      <Button disabled={!form.text.trim()} onClick={() => save('journal')}>{id ? 'Simpan jurnal' : 'Save journal'}</Button>
      <Button variant="outline" onClick={() => save('draft')}>{id ? 'Simpan draf' : 'Save draft'}</Button>
      {(['draft', 'journal'] as const).map(kind => entries[kind] && <Button key={kind} variant="outline"
        onClick={async () => {
          if (await run(() => journey.remove(day, kind, form.base[kind], form.base.origin))) setEdit(undefined);
        }}>{kind === 'draft' ? (id ? 'Hapus draf' : 'Delete draft') : (id ? 'Hapus jurnal' : 'Delete journal')}</Button>)}
    </div>
    {edit ? <p role="status">{id ? 'Belum disimpan. Salin tulisan jika gagal.' : 'Unsaved. Copy the text if saving fails.'}</p>
      : entries.draft && <p>{id ? 'Draf tersimpan' : 'Draft saved'}</p>}
    {entries.draft && entries.journal && <details><summary>{id ? 'Jurnal tersimpan' : 'Saved journal'}</summary>
      <p className="whitespace-pre-wrap break-words">{entries.journal.text}</p></details>}
  </div>;
}

type SavedGoal = Awaited<ReturnType<Journey['goals']>>[number];

export function Goals({ journey, day, lang, run, goals, versions }: Omit<TrackerProps, 'entries'> & {
  goals: SavedGoal[];
}) {
  const id = lang === 'id';
  const [editing, setEditing] = useState(new Map<string, SavedGoal & { formVersion: number }>());
  // Keep the original form mounted if a peer pauses, edits or removes its target.
  const visible = new Map(goals.map(goal => [goal.id, goal]));
  for (const [key, goal] of editing) if (!visible.has(key)) visible.set(key, goal);
  function finish(goal: SavedGoal) {
    setEditing(current => {
      const next = new Map(current);
      next.delete(goal.id);
      return next;
    });
  }
  return <div className="space-y-4">
    {[...visible.values(), null].map(goal => {
      const draft = goal && editing.get(goal.id);
      const base = draft ?? goal;
      return <form className="space-y-2" key={base ? base.id + ':' + (draft?.formVersion ?? base.version) : 'new'}
        onChange={() => {
          if (goal && !draft) setEditing(current => new Map(current).set(goal.id, { ...goal, formVersion: goal.version }));
        }}
        onSubmit={async e => {
          e.preventDefault();
          const form = e.currentTarget;
          const fields = new FormData(form);
          const ok = await run(() => journey.setGoal(goal ?? day, goal?.id ?? crypto.randomUUID(), {
            title: String(fields.get('title')).trim(), target: Number(fields.get('target')), paused: goal?.paused ?? false,
          }, base?.version ?? null, versions.origin));
          if (ok) {
            if (goal) finish(goal);
            else form.reset();
          }
        }}>
        <label className="block">{id ? 'Nama target' : 'Goal name'}
          <Input name="title" required defaultValue={base?.title} />
        </label>
        <label className="block">{id ? 'Jumlah' : 'Amount'}
          <Input name="target" type="number" required min={1} step={1} defaultValue={base?.target ?? 1} />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button>{goal ? (id ? 'Ubah' : 'Update') : (id ? 'Tambah target' : 'Add goal')}</Button>
          {goal && <>
            <Button type="button" variant="outline" onClick={async () => {
              const ok = await run(() => journey.setGoal(goal, goal.id, { ...goal, paused: !goal.paused },
                base.version, versions.origin));
              // Advance the edit only for our own successful pause, never for a peer's version.
              if (ok && draft) setEditing(current => new Map(current).set(goal.id, { ...draft, version: base.version + 1 }));
            }}>
              {goal.paused ? (id ? 'Lanjutkan' : 'Resume') : (id ? 'Jeda' : 'Pause')}
            </Button>
            <Button type="button" variant="outline" onClick={async () => {
              if (await run(() => journey.removeGoal(goal.seasonId, goal.id, base.version, versions.origin))) finish(goal);
            }}>
              {id ? 'Hapus' : 'Delete'}
            </Button>
          </>}
        </div>
      </form>;
    })}
  </div>;
}
