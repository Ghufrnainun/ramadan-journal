import { useEffect, useState } from 'react';
import type { Lang } from '@/i18n';
import type { Journey } from '@/lib/journey';
import { formatFor } from '@/lib/journey/format';
import { latestSeasons, seasonDay, type Season } from '@/lib/time';

const names = {
  id: { days: 'Hari dalam musim', completed: 'Selesai berpuasa', ongoing: 'Sedang berpuasa',
    notFasting: 'Tidak berpuasa', prayers: 'Salat', tarawih: 'Tarawih', tadarus: 'Tadarus',
    charity: 'Sedekah', journals: 'Jurnal', goals: 'Target' },
  en: { days: 'Season length', completed: 'Fasts completed', ongoing: 'In progress',
    notFasting: 'Not fasting', prayers: 'Prayers', tarawih: 'Tarawih', tadarus: 'Quran reading',
    charity: 'Charity', journals: 'Journals', goals: 'Goals' },
};

export function Archive({ lang, journey, periods, today, history, open }: {
  lang: Lang; journey: Journey; periods: readonly Season[]; today: string; history: string[];
  open: (date: string) => void;
}) {
  const [selection, setSelection] = useState('');
  const seasons = latestSeasons(periods);
  const season = seasons.find(s => s.id === selection) ?? seasons[seasons.length - 1];
  const [summary, setSummary] = useState<Awaited<ReturnType<Journey['recap']>>>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    setSummary(undefined);
    setFailed(false);
    if (season && seasonDay(season, today)?.canFinalize) {
      void journey.recap(season).then(value => { if (active) setSummary(value); })
        .catch(() => { if (active) setFailed(true); });
    }
    return () => { active = false; };
  }, [journey, season, today, history]);
  const format = formatFor(lang);
  const id = lang === 'id';
  return <>
    {season && <label>{id ? 'Musim' : 'Season'}{' '}
      <select className="bg-background" value={season.id} onChange={e => setSelection(e.target.value)}>
        {seasons.map(period => <option key={period.id} value={period.id}>{period.id} · {period.region}</option>)}
      </select>
    </label>}
    {failed ? <p role="alert">{id ? 'Rekap gagal dimuat.' : 'Summary unavailable.'}</p>
      : summary ? <dl>{Object.entries(summary).map(([name, count]) =>
        <div key={name} className="flex gap-3"><dt>{names[lang][name]}</dt><dd>{format.number(count)}</dd></div>)}</dl>
        : <p>{id ? 'Rekap final menunggu akhir musim yang terkonfirmasi.' : 'A final summary requires a confirmed season end.'}</p>}
    <h2>{id ? 'Semua tanggal tersimpan' : 'All saved dates'}</h2>
    {history.length === 0 && <p>{id ? 'Belum ada catatan.' : 'No records yet.'}</p>}
    <ul>{history.map(date => <li key={date}>
      <button className="underline py-2" onClick={() => open(date)}>{format.date(date)}</button>
    </li>)}</ul>
  </>;
}
