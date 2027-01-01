import { createCityIndex } from './cities';

// GeoNames cities15000, last modified 2027-01-01. Columns unused by this index were omitted.
// The two regency entries come from the GeoNames Indonesia extract of the same date.
const rows = [
  ['2147714', 'Sydney', 'Sydney', -33.86785, 151.20732, 'P', 'PPLA', 'AU', '02', 'Australia/Sydney'],
  ['6058560', 'London', 'London', 42.98339, -81.23304, 'P', 'PPL', 'CA', '08', 'America/Toronto'],
  ['2643743', 'London', 'London', 51.50853, -0.12574, 'P', 'PPLC', 'GB', 'ENG', 'Europe/London'],
  ['1214520', 'Medan', 'Medan', 3.58333, 98.66667, 'P', 'PPLA', 'ID', '26', 'Asia/Jakarta'],
  ['1621177', 'Yogyakarta', 'Yogyakarta', -7.80139, 110.36472, 'P', 'PPLA', 'ID', '10', 'Asia/Jakarta'],
  ['1622786', 'Makassar', 'Makassar', -5.14861, 119.43194, 'P', 'PPLA', 'ID', '38', 'Asia/Makassar'],
  ['1625822', 'Surabaya', 'Surabaya', -7.24917, 112.75083, 'P', 'PPLA', 'ID', '08', 'Asia/Jakarta'],
  ['1627896', 'Semarang', 'Semarang', -6.99306, 110.42083, 'P', 'PPLA', 'ID', '07', 'Asia/Jakarta'],
  ['1630058', 'Rangkasbitung', 'Rangkasbitung', -6.3591, 106.2494, 'P', 'PPLA2', 'ID', '33', 'Asia/Jakarta'],
  ['1631761', 'Pekanbaru', 'Pekanbaru', 0.51667, 101.44167, 'P', 'PPLA', 'ID', '37', 'Asia/Jakarta'],
  ['1642858', 'Jambi City', 'Jambi City', -1.6, 103.61667, 'P', 'PPLA', 'ID', '05', 'Asia/Jakarta'],
  ['1642911', 'Jakarta', 'Jakarta', -6.21462, 106.84513, 'P', 'PPLC', 'ID', '04', 'Asia/Jakarta'],
  ['1645565', 'Delanggu', 'Delanggu', -7.61667, 110.68333, 'P', 'PPL', 'ID', '07', 'Asia/Jakarta'],
  ['1649378', 'Bekasi', 'Bekasi', -6.2349, 106.9896, 'P', 'PPL', 'ID', '30', 'Asia/Jakarta'],
  ['1650213', 'Banjarmasin', 'Banjarmasin', -3.31987, 114.59075, 'P', 'PPLA2', 'ID', '12', 'Asia/Makassar'],
  ['1650357', 'Bandung', 'Bandung', -6.92222, 107.60694, 'P', 'PPLA', 'ID', '30', 'Asia/Jakarta'],
  ['1650352', 'Kabupaten Bandung', 'Kabupaten Bandung', -7.1, 107.61667, 'A', 'ADM2', 'ID', '30', 'Asia/Jakarta'],
  ['1642655', 'Kabupaten Jayapura', 'Kabupaten Jayapura', -2.98333, 139.98333, 'A', 'ADM2', 'ID', '36', 'Asia/Jayapura'],
  ['2082600', 'Jayapura', 'Jayapura', -2.53371, 140.71813, 'P', 'PPLA', 'ID', '36', 'Asia/Jayapura'],
  ['3133895', 'Tromsø', 'Tromso', 69.6489, 18.95508, 'P', 'PPLA', 'NO', '18', 'Europe/Oslo'],
  ['104515', 'Makkah', 'Makkah', 21.42664, 39.82563, 'P', 'PPLA', 'SA', '14', 'Asia/Riyadh'],
  ['4250542', 'Springfield', 'Springfield', 39.80172, -89.64371, 'P', 'PPLA', 'US', 'IL', 'America/Chicago'],
  ['4951788', 'Springfield', 'Springfield', 42.10148, -72.58981, 'P', 'PPL', 'US', 'MA', 'America/New_York'],
  ['5128581', 'New York City', 'New York City', 40.71427, -74.00597, 'P', 'PPL', 'US', 'NY', 'America/New_York'],
] as const;

const admin = {
  'AU.02': 'New South Wales', 'CA.08': 'Ontario', 'GB.ENG': 'England',
  'ID.04': 'DKI Jakarta', 'ID.05': 'Jambi', 'ID.07': 'Jawa Tengah', 'ID.08': 'Jawa Timur',
  'ID.10': 'DI Yogyakarta', 'ID.12': 'Kalimantan Selatan', 'ID.26': 'Sumatera Utara', 'ID.30': 'Jawa Barat',
  'ID.33': 'Banten', 'ID.36': 'Papua', 'ID.37': 'Riau', 'ID.38': 'Sulawesi Selatan',
  'NO.18': 'Troms', 'SA.14': 'Mecca', 'US.IL': 'Illinois', 'US.MA': 'Massachusetts', 'US.NY': 'New York',
};

export const defaultCityIndex = createCityIndex(rows.map(([id, name, ascii, lat, lng, feature, code, country, region, zone]) =>
  [id, name, ascii, '', lat, lng, feature, code, country, '', region, '', '', '', '', '', '', zone, ''].join('\t'),
).join('\n'), '2027-01-01', admin);
