import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { VerifiedCityPicker, VerifiedSchedule } from '@/components/dashboard/VerifiedSchedule';
import { Account, ExportControl } from '@/components/journey/Account';
import { Archive } from '@/components/journey/Archive';
import { Goals, JournalEditor, Tracker, type Run } from '@/components/journey/Records';
import Reading from '@/components/journey/Reading';
import MobileContainer from '@/components/layout/MobileContainer';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/useAuth';
import { createJourney } from '@/lib/journey';
import { formatFor } from '@/lib/journey/format';
import { loadSession, type SessionData } from '@/lib/journey/session';
import type { PrivateStore } from '@/lib/private';
import { cityLocalDay, defaultCityIndex, isLocalDay, type Season } from '@/lib/time';

const links = {
  id: { dashboard: 'Hari ini', tracker: 'Catat', reflection: 'Jurnal', goals: 'Target', quran: 'Quran', stats: 'Riwayat', settings: 'Data dan akun' },
  en: { dashboard: 'Today', tracker: 'Track', reflection: 'Journal', goals: 'Goals', quran: 'Quran', stats: 'History', settings: 'Data and account' },
};
const statuses = {
  id: { local: 'Di perangkat ini', pending: 'Menunggu sinkronisasi', synced: 'Tersinkron', conflict: 'Konflik', failed: 'Sinkronisasi gagal' },
  en: { local: 'On this device', pending: 'Sync pending', synced: 'Synced', conflict: 'Conflict', failed: 'Sync failed' },
};
const unapproved: readonly Season[] = [];

export default function JourneyPage({ store, periods = unapproved }: {
  store: PrivateStore; periods?: readonly Season[];
}) {
  const { signOut } = useAuth();
  const page = useLocation().pathname.slice(1);
  const navigate = useNavigate();
  const [query, setQuery] = useSearchParams();
  const selected = ['tracker', 'reflection', 'goals'].includes(page) ? query.get('date') : null;
  const journey = useMemo(() => createJourney(store), [store]);
  const [data, setData] = useState<SessionData>();
  const [error, setError] = useState<unknown>();
  const [clock, setClock] = useState(new Date());
  const [busy, setBusy] = useState(false);
  const request = useRef(0);
  const lock = useRef(false);
  const refresh = useCallback(async () => {
    const seq = ++request.current;
    try {
      const next = await loadSession(store, journey, new Date(), selected, periods);
      if (seq === request.current) setData(next);
    } catch (failure) {
      if (seq === request.current) setError(failure);
    }
  }, [store, journey, selected, periods]);

  useEffect(() => {
    void refresh();
    const stop = store.subscribe(refresh);
    const invalidate = () => { request.current += 1; };
    return () => { invalidate(); stop(); };
  }, [store, refresh]);

  useEffect(() => {
    document.documentElement.lang = data?.lang ?? 'id';
    const check = () => {
      const time = new Date();
      setClock(last => last.getMinutes() !== time.getMinutes() || last.getHours() !== time.getHours() ? time : last);
      if (data && cityLocalDay(time, data.day.zone) !== data.today) void refresh();
    };
    const timer = setInterval(check, 1000);
    window.addEventListener('focus', check);
    return () => { clearInterval(timer); window.removeEventListener('focus', check); };
  }, [data, refresh]);

  const run: Run = async task => {
    if (lock.current) { setError(new Error('busy')); return false; }
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await task();
      await refresh();
      return true;
    } catch (failure) {
      setError(failure);
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  const cityId = data?.city?.id;
  const city = useMemo(() => cityId ? defaultCityIndex.get(cityId) : undefined, [cityId]);
  const lang = data?.lang ?? 'id';
  const id = lang === 'id';
  const format = formatFor(lang);
  const path = page === 'bookmarks' ? 'quran' : page === 'calendar' ? 'stats' : page;
  if (!data) return error ? <main aria-busy={busy}>
    <p role="alert">{format.error(error)}</p>
    <Button disabled={busy} onClick={() => { setError(null); void refresh(); }}>{id ? 'Coba lagi' : 'Retry'}</Button>
    <ExportControl store={store} run={run} lang={lang} />
    {store.owner.kind === 'account' && <Button disabled={busy} onClick={() => run(signOut)}>{id ? 'Keluar' : 'Sign out'}</Button>}
  </main> : <p role="status">…</p>;
  const { day, season, entries, versions, status } = data;
  const editor = ['tracker', 'reflection', 'goals'].includes(path);
  const props = { lang, journey, day, entries, versions, run };
  const switching = editor && (isLocalDay(selected) ? selected : data.today) !== day.date;
  return <MobileContainer className="p-4 text-foreground">
    <main className="mx-auto max-w-2xl space-y-4 break-words" aria-busy={busy}>
      <fieldset disabled={busy} className="min-w-0 space-y-4">
      <nav className="flex flex-wrap gap-3" aria-label="Menu">
        {Object.entries(links[lang]).map(([name, title]) =>
          <Link key={name} aria-current={path === name ? 'page' : undefined}
            className="underline py-1" to={'/' + name + (selected && ['tracker','reflection','goals'].includes(name) ? '?date=' + day.date : '')}>
            {title}
          </Link>)}
      </nav>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span role="status">{store.owner.kind === 'guest' ? (id ? 'Tamu' : 'Guest') : (id ? 'Akun' : 'Account')}
          {' · '}{statuses[lang][status.state]}{status.pending > 0 && ' (' + format.number(status.pending) + ')'}</span>
        <Button variant="outline" onClick={() => run(() => store.put('language', id ? 'en' : 'id'))}>
          {id ? 'English' : 'Indonesia'}
        </Button>
      </div>
      {status.state === 'conflict' && <Link className="underline" to="/settings">
        {id ? 'Periksa dua versi' : 'Review both versions'}</Link>}
      {store.owner.kind === 'account' && <Button variant="outline" onClick={() => run(store.retry)}>
        {id ? 'Sinkronkan' : 'Sync now'}
      </Button>}
      {error != null && <p role="alert">{format.error(error)}</p>}
      <h1 className="text-xl font-semibold">{links[lang][path]}</h1>
      <Card><CardContent className="p-4 space-y-4">
        {path === 'dashboard' && <>
          <VerifiedCityPicker lang={lang} cityId={city?.id ?? null} onCityChange={key => void run(() => store.put('city', key))} />
          <VerifiedSchedule lang={lang} city={city} />
          {city && !season && <p>{id ? 'Kalender wilayah belum terverifikasi.' : 'Regional calendar awaiting verification.'}</p>}
          {season && <p>{season.source} · {season.status === 'estimated' ? (id ? 'Perkiraan' : 'Estimated') : (id ? 'Terkonfirmasi' : 'Confirmed')}
            {' · '}{format.date(season.start)} – {season.end ? format.date(season.end) : '…'}</p>}
          <p>{format.date(data.today)} · {format.time(clock, day.zone)} · {day.zone}</p>
          <Tracker key={day.date} {...props} />
        </>}
        {editor && <label className="block">{id ? 'Tanggal catatan' : 'Record date'}
          <Input type="date" value={day.date} onChange={e => {
            if (isLocalDay(e.target.value)) setQuery({ date: e.target.value });
          }} />
        </label>}
        {!switching && <>
          {path === 'tracker' && <Tracker key={day.date} {...props} />}
          {path === 'reflection' && <JournalEditor key={day.date} {...props}
            onBeginEdit={() => {
              if (selected !== day.date) setQuery({ date: day.date }, { replace: true });
            }} />}
          {path === 'goals' && <Goals key={JSON.stringify([day.date, day.seasonId, versions.origin])} {...props} goals={data.goals} />}
        </>}
        {path === 'quran' && <Reading store={store} lang={lang} run={run} />}
        {path === 'settings' && <Account store={store} conflicts={data.conflicts} lang={lang} run={run} />}
        {path === 'stats' && <Archive lang={lang} journey={journey} periods={periods} today={data.today}
          history={data.history} open={date => navigate('/tracker?date=' + date)} />}
        {(editor || path === 'dashboard') && !switching && journey.canUndoOn(day) &&
          <Button variant="outline" onClick={() => run(journey.undo)}>{id ? 'Urungkan' : 'Undo'}</Button>}
      </CardContent></Card>
      </fieldset>
    </main>
  </MobileContainer>;
}
