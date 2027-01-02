import { useEffect, useId, useMemo, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import {
  cityLocalDay, defaultCityIndex, defaultScheduleService, expiredSchedule, nextScheduleEvent,
  shiftLocalDay, type City, type CityId, type CityIndex, type ScheduleResult, type ScheduleService,
} from '@/lib/time';

type Language = 'id' | 'en';
const systemClock = () => new Date();
const text = {
  id: {
    search: 'Cari kota', select: 'Pilih kota', noMatch: 'Kota belum tersedia di katalog.',
    title: 'Jadwal salat', choose: 'Pilih kota untuk memeriksa jadwal.', held: 'Jadwal kota ini menunggu verifikasi.',
    loading: 'Memeriksa jadwal…', unavailable: 'Jadwal belum tersedia.', retry: 'Coba lagi',
    next: 'Berikutnya', saved: 'Data tersimpan', minutes: 'menit', calculated: 'Perhitungan AlAdhan',
    imsak: 'Imsak', subuh: 'Subuh', dzuhur: 'Zuhur', ashar: 'Asar', maghrib: 'Maghrib', isya: 'Isya',
  },
  en: {
    search: 'Search cities', select: 'Choose city', noMatch: 'This city is missing from the catalogue.',
    title: 'Prayer times', choose: 'Choose a city to check its schedule.', held: 'This city’s schedule is awaiting verification.',
    loading: 'Checking the schedule…', unavailable: 'The schedule is unavailable.', retry: 'Try again',
    next: 'Next', saved: 'Saved data', minutes: 'min', calculated: 'AlAdhan calculation',
    imsak: 'Imsak', subuh: 'Fajr', dzuhur: 'Dhuhr', ashar: 'Asr', maghrib: 'Maghrib', isya: 'Isha',
  },
};

export function VerifiedCityPicker({ lang, index = defaultCityIndex, cityId, onCityChange }: {
  lang: Language; index?: CityIndex; cityId: CityId | null; onCityChange: (id: CityId) => void;
}) {
  const searchId = useId();
  const [query, setQuery] = useState('');
  const t = text[lang];
  const countryNames = new Intl.DisplayNames([lang], { type: 'region' });
  const selected = cityId ? index.get(cityId) : undefined;
  const matches = useMemo(() => index.search(query), [index, query]);
  const label = (city: City) => [city.name, city.region, countryNames.of(city.country), city.zone].join(' · ');

  return <div className="space-y-2">
    <label className="block" htmlFor={searchId}>{t.search}</label>
    <input id={searchId} className="rounded border bg-background px-2 py-1" type="search"
      value={query} onChange={(event) => setQuery(event.target.value)} />
    {selected && <p>{label(selected)}</p>}
    {query.trim() && (matches.length ? <ul aria-label={t.select}>
      {matches.map((city) => <li key={city.id}>
        <button className="p-2 text-left underline" type="button" onClick={() => { onCityChange(city.id); setQuery(''); }}>
          {label(city)}
        </button>
      </li>)}
    </ul> : <p role="status">{t.noMatch}</p>)}
    <p className="text-xs">
      <a className="underline" href={index.credit.source}>{index.credit.name}</a>{' · '}
      <a className="underline" href={index.credit.licenseUrl}>{index.credit.license}</a>{' · '}{index.credit.revision}
    </p>
    <p className="text-xs">{lang === 'id' ? 'Subset wilayah GeoNames dengan label wilayah untuk pencarian lokal.' : index.credit.changes}</p>
  </div>;
}

export function VerifiedSchedule({ lang, city, service = defaultScheduleService, now = systemClock }: {
  lang: Language; city?: City | null; service?: ScheduleService; now?: () => Date;
}) {
  const [clock, setClock] = useState(now);
  const [attempt, setAttempt] = useState(0);
  const day = city ? cityLocalDay(clock, city.zone) : '';
  const key = city ? JSON.stringify([city.id, city.zone, city.country, city.latitude, city.longitude, day, attempt]) : '';
  const active = useMemo(() => ({ service, day, key }), [service, day, key]);
  const [response, setResponse] = useState<{ request: typeof active; result: ScheduleResult } | null>(null);
  const [following, setFollowing] = useState<{ request: typeof active; result: ScheduleResult } | null>(null);
  const received = response?.request === active ? response.result : null;
  const result = received?.status === 'available' && expiredSchedule(received.schedule, clock)
    ? { status: 'unavailable' as const } : received;
  const tomorrow = following?.request === active && following.result.status === 'available' ? following.result.schedule : undefined;
  const schedule = result?.status === 'available' ? result.schedule : undefined;
  const next = schedule ? nextScheduleEvent(schedule, clock, tomorrow) : null;
  const needTomorrow = Boolean(schedule && !nextScheduleEvent(schedule, clock));

  useEffect(() => {
    setClock(now());
    const handle = setInterval(() => setClock(now()), 1_000);
    return () => clearInterval(handle);
  }, [now]);

  useEffect(() => {
    if (!city) return;
    const request = new AbortController();
    const accept = (result: ScheduleResult) => {
      if (!request.signal.aborted) setResponse({ request: active, result });
    };
    void active.service.load(city, active.day, request.signal).then(
      accept, () => accept({ status: 'unavailable', reason: 'request-failed' }),
    );
    return () => request.abort();
  }, [city, active]);

  useEffect(() => {
    if (!city || !needTomorrow) return;
    const request = new AbortController();
    const accept = (result: ScheduleResult) => {
      if (!request.signal.aborted) setFollowing({ request: active, result });
    };
    void active.service.load(city, shiftLocalDay(active.day, 1), request.signal).then(
      accept, () => accept({ status: 'unavailable', reason: 'request-failed' }),
    );
    return () => request.abort();
  }, [city, active, needTomorrow]);

  const t = text[lang];
  return <Card>
    <CardContent className="space-y-2 p-4">
      <h3 className="font-medium">{t.title}</h3>
      {!city ? <p>{t.choose}</p> : <>
        <p>{city.name} · {city.zone} · <time dateTime={day}>{
          new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeZone: city.zone }).format(clock)
        }</time></p>
        {!result ? <p role="status">{t.loading}</p> : result.status === 'held' ? <p role="status">{t.held}</p> :
          result.status === 'unavailable' ? <>
            <p role="status">{t.unavailable}</p>
            <button className="underline" type="button" onClick={() => setAttempt((count) => count + 1)}>{t.retry}</button>
          </> : <>
            <p>{result.schedule.source === 'equran' ? 'eQuran' : t.calculated}{result.saved ? ' · ' + t.saved : ''}</p>
            <dl className="grid grid-cols-2 gap-1">
              {Object.entries(result.schedule.events).map(([event, time]) => <div key={event}>
                <dt>{t[event as keyof typeof result.schedule.events]}</dt>
                <dd><time dateTime={new Date(time.instant).toISOString()}>{time.time}</time></dd>
              </div>)}
            </dl>
            {next && <p>{t.next} · {t[next.event]} · {
              new Intl.NumberFormat(lang).format(Math.ceil(next.remainingMs / 60_000))
            } {t.minutes}</p>}
          </>}
      </>}
    </CardContent>
  </Card>;
}
