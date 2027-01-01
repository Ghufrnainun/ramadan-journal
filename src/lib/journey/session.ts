import type { PrivateStore } from '@/lib/private';
import { cityLocalDay, defaultCityIndex, isLocalDay, seasonDay, seasonForDay, type Season } from '@/lib/time';
import type { Day, Journey } from './index';

// No region goes live until both its profile and its authority have passed review.
export async function loadSession(store: PrivateStore, journey: Journey, now: Date,
  selected: string | null, periods: readonly Season[] = []) {
  const [cityRecord, language, status, conflicts] = await Promise.all([
    store.read<string>('city'), store.read<string>('language'), store.status(), store.conflicts(),
  ]);
  const city = cityRecord ? defaultCityIndex.get(cityRecord.value) : undefined;
  const zone = city?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = cityLocalDay(now, zone);
  const date = isLocalDay(selected) ? selected : today;
  const season = city ? seasonForDay(periods, city.country, date) : null;
  const day: Day = { date, zone, seasonId: season && seasonDay(season, date)?.phase === 'during' ? season.id : null };
  const [{ entries, versions }, goals, history] = await Promise.all([
    journey.snapshot(day), journey.goals(day.seasonId), journey.history(),
  ]);
  const lang = language?.value === 'en' ? 'en' as const : 'id' as const;
  return { city, lang, today, day, season, entries, versions, goals, history, status, conflicts };
}

export type SessionData = Awaited<ReturnType<typeof loadSession>>;
