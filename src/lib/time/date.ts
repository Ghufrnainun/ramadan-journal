const dayPattern = /^\d{4}-\d{2}-\d{2}$/;
const clockPattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const formatters = new Map<string, Intl.DateTimeFormat>();
const dayMs = 86_400_000;

export function isLocalDay(value: unknown): value is string {
  if (typeof value !== 'string' || !dayPattern.test(value) || value.startsWith('0000')) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isIanaZone(value: string) {
  if (value === 'UTC') return true;
  if (!value.includes('/')) return false;
  try {
    zonedParts(new Date(0), value);
    return true;
  } catch {
    return false;
  }
}

function zonedParts(now: Date, zone: string) {
  let formatter = formatters.get(zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
      calendar: 'iso8601', numberingSystem: 'latn',
    });
    formatters.set(zone, formatter);
  }
  return Object.fromEntries(formatter.formatToParts(now).map(({ type, value }) => [type, value]));
}

function localDateTime(now: Date, zone: string) {
  const { year, month, day, hour, minute, second } = zonedParts(now, zone);
  return `${year.padStart(4, '0')}-${month}-${day}T${hour}:${minute}:${second}`;
}

export function cityLocalDay(now: Date, zone: string) {
  return localDateTime(now, zone).slice(0, 10);
}

export function shiftLocalDay(day: string, distance: number) {
  return new Date(Date.parse(day + 'T00:00:00Z') + distance * dayMs).toISOString().slice(0, 10);
}

export function dayDistance(from: string, to: string) {
  return (Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / dayMs;
}

export function gregorianFromDmy(date: unknown) {
  if (typeof date !== 'string' || !/^\d{2}-\d{2}-\d{4}$/.test(date)) return null;
  const [day, month, year] = date.split('-');
  const result = `${year}-${month}-${day}`;
  return isLocalDay(result) ? result : null;
}

export function clockInstant(day: string, time: unknown, zone: string) {
  if (typeof time !== 'string' || !clockPattern.test(time)) return null;
  const wall = `${day}T${time}:00`;
  const nominal = Date.parse(wall + 'Z');
  const candidates = new Set<number>();
  // Probe offsets on both sides of the requested date, then round-trip each candidate.
  for (const delta of [-dayMs, 0, dayMs]) {
    const probe = nominal + delta;
    const offset = Date.parse(localDateTime(new Date(probe), zone) + 'Z') - probe;
    const candidate = nominal - offset;
    if (localDateTime(new Date(candidate), zone) === wall) candidates.add(candidate);
  }
  return candidates.size === 1 ? [...candidates][0] : null;
}

export function explicitInstant(day: string, value: unknown, zone: string) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:00(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    return null;
  }
  const instant = Date.parse(value);
  if (!Number.isFinite(instant) || value.slice(0, 10) !== day || localDateTime(new Date(instant), zone) !== value.slice(0, 19)) {
    return null;
  }
  return instant;
}
