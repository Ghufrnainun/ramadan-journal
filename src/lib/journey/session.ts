import type { PrivateStore } from '@/lib/private';
import { cityLocalDay, defaultCityIndex, isLocalDay, seasonDay, seasonForDay, type Season } from '@/lib/time';
import type { Day, Journey } from './index';

// No region goes live until both its profile and its authority have passed review.
export async function loadSession(store: PrivateStore, journey: Journey, now: Date,
  selected: string | null, periods: readonly Season[] = []) {
  const state = await store.snapshot();
  const { records, status, conflicts } = state;
  const cityId = records.find(row => row.key === 'city')?.value;
  const language = records.find(row => row.key === 'language')?.value;
  const city = typeof cityId === 'string' ? defaultCityIndex.get(cityId) : undefined;
  const zone = city?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = cityLocalDay(now, zone);
  const date = isLocalDay(selected) ? selected : today;
  const season = city ? seasonForDay(periods, city.country, date) : null;
  const day: Day = { date, zone, seasonId: season && seasonDay(season, date)?.phase === 'during' ? season.id : null };
  const { entries, versions, goals, history } = await journey.snapshot(day, state);
  const lang = language === 'en' ? 'en' as const : 'id' as const;
  return { city, lang, today, day, season, entries, versions, goals, history, status, conflicts };
}

export type SessionData = Awaited<ReturnType<typeof loadSession>>;
