import { isIanaZone } from './date';

export type CityId = string;

export interface City {
  id: CityId;
  name: string;
  region: string;
  country: string;
  zone: string;
  latitude: number;
  longitude: number;
}

export interface CityIndex {
  search(query: string, country?: string): City[];
  get(id: CityId): City | undefined;
  credit: { name: string; source: string; license: string; licenseUrl: string; revision: string; changes: string };
}

function searchKey(value: string) {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

const geoNamesCredit = {
  name: 'GeoNames', source: 'https://www.geonames.org/',
  license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
};

export function createCityIndex(geonamesTsv: string, revision: string, adminNames: Readonly<Record<string, string>> = {}): CityIndex {
  const entries = new Map<CityId, { city: City; names: string[] }>();
  const zones = new Map<string, boolean>();
  for (const line of geonamesTsv.trim().split(/\r?\n/)) {
    const [id, name, ascii, aliases, latitude, longitude, feature, , country, , admin] = line.split('\t');
    const zone = line.split('\t')[17];
    if (!/^\d+$/.test(id) || !name?.trim() || !/^[A-Z]{2}$/.test(country) ||
      !admin || !zone || entries.has(id) || !latitude || !longitude) continue;
    if (!zones.has(zone)) zones.set(zone, isIanaZone(zone));
    if (!zones.get(zone) || (feature !== 'P' && feature !== 'A')) continue;
    const lat = Number(latitude);
    const lon = Number(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
    const region = adminNames[country + '.' + admin] ?? admin;
    entries.set(id, {
      city: { id, name, region, country, zone, latitude: lat, longitude: lon },
      names: [name, ascii, ...aliases.split(',')].filter(Boolean).map(searchKey),
    });
  }
  return {
    search(query, country) {
      const key = searchKey(query);
      if (!key) return [];
      const matches = [...entries.values()].filter(({ city, names }) =>
        (!country || city.country === country.toUpperCase()) && names.some((name) => name.includes(key)));
      return matches.sort((left, right) => Number(right.names.includes(key)) - Number(left.names.includes(key)))
        .map(({ city }) => ({ ...city }));
    },
    get(id) {
      const entry = entries.get(id);
      return entry && { ...entry.city };
    },
    credit: {
      ...geoNamesCredit,
      revision,
      changes: 'Subset of GeoNames populated places and administrative divisions, with region labels and a local search index.',
    },
  };
}
