import { JUZ_STARTS, SURAH_COUNTS, SURAH_NAMES } from './metadata';

export const ARABIC_EDITION = 'quran-uthmani' as const;

export interface VerseReference {
  surah: number;
  ayah: number;
  global: number;
  juz: number;
}

interface SurahIndex {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  count: number;
  firstGlobal: number;
}

export interface ReaderIndex {
  surahs: readonly SurahIndex[];
  juzs: readonly VerseReference[];
}

export interface TranslationIdentity {
  id: string;
  version: string;
}

export interface ReadingPosition {
  surah: number;
  ayah: number;
  arabicEdition: typeof ARABIC_EDITION;
  translationEdition?: TranslationIdentity;
}

export function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function within(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= max;
}

function present(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function parseReadingPosition(input: unknown): ReadingPosition | null {
  const source = record(input);
  if (!source || !within(source.surah, 114) || !within(source.ayah, SURAH_COUNTS[source.surah - 1]) || source.arabicEdition !== ARABIC_EDITION) return null;
  const position: ReadingPosition = { surah: source.surah, ayah: source.ayah, arabicEdition: ARABIC_EDITION };
  if (source.translationEdition !== undefined) {
    const translation = record(source.translationEdition);
    if (!translation || typeof translation.id !== 'string' || !/^[a-z][a-z0-9_]{1,63}$/.test(translation.id) ||
      typeof translation.version !== 'string' || !/^\d+(?:\.\d+){1,3}$/.test(translation.version)) return null;
    position.translationEdition = { id: translation.id, version: translation.version };
  }
  return position;
}

export function sameReadingPosition(a: ReadingPosition, b: ReadingPosition) {
  return a.surah === b.surah && a.ayah === b.ayah && a.arabicEdition === b.arabicEdition &&
    a.translationEdition?.id === b.translationEdition?.id && a.translationEdition?.version === b.translationEdition?.version;
}

export function lookupVerse(index: ReaderIndex, surah: number, ayah: number): VerseReference | null {
  if (!within(surah, 114)) return null;
  const row = index.surahs[surah - 1];
  if (!row || !within(ayah, row.count)) return null;
  const global = row.firstGlobal + ayah - 1;
  const juz = index.juzs.reduce((selected, boundary) => boundary.global <= global ? boundary.juz : selected, 1);
  return { surah, ayah, global, juz };
}

function cleanQuery(value: string) {
  return value.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[\s'’-]/g, '');
}

export function findReadingTargets(index: ReaderIndex, query: string): VerseReference[] {
  const clean = cleanQuery(query);
  if (!clean) return [];
  const juz = /^(?:juz|جزء)(\d{1,2})$/u.exec(clean);
  if (juz) {
    const start = index.juzs[Number(juz[1]) - 1];
    return start ? [start] : [];
  }
  const verse = /^(\d{1,3})(?::(\d{1,3}))?$/.exec(clean);
  if (verse) {
    const target = lookupVerse(index, Number(verse[1]), Number(verse[2] ?? 1));
    return target ? [target] : [];
  }
  return index.surahs.filter((surah) =>
    [surah.name, surah.englishName, surah.englishNameTranslation].some((name) => cleanQuery(name).includes(clean)))
    .map((surah) => lookupVerse(index, surah.number, 1)!);
}

export function localReaderIndex(): ReaderIndex {
  let nextGlobal = 1;
  const surahs = SURAH_COUNTS.map((count, offset) => {
    const name = SURAH_NAMES[offset];
    const firstGlobal = nextGlobal;
    nextGlobal += count;
    return { number: offset + 1, name, englishName: name, englishNameTranslation: '', count, firstGlobal };
  });
  const juzs = JUZ_STARTS.map(([surah, ayah], offset) => ({
    surah, ayah, global: surahs[surah - 1].firstGlobal + ayah - 1, juz: offset + 1,
  }));
  return { surahs, juzs };
}

export function cloudData(input: unknown) {
  const envelope = record(input);
  return envelope?.code === 200 ? record(envelope.data) : null;
}

export function parseReaderIndex(input: unknown): ReaderIndex | null {
  const data = cloudData(input);
  const sections = record(data?.surahs);
  const groups = record(data?.juzs);
  if (record(data?.ayahs)?.count !== 6236 || sections?.count !== 114 || groups?.count !== 30 ||
    !Array.isArray(sections.references) || sections.references.length !== 114 ||
    !Array.isArray(groups.references) || groups.references.length !== 30) return null;
  const surahs: SurahIndex[] = [];
  let nextGlobal = 1;
  for (const [offset, value] of sections.references.entries()) {
    const row = record(value);
    if (!row || row.number !== offset + 1 || row.numberOfAyahs !== SURAH_COUNTS[offset] ||
      !present(row.name) || !present(row.englishName) || !present(row.englishNameTranslation)) return null;
    surahs.push({
      number: row.number, name: row.name, englishName: row.englishName, englishNameTranslation: row.englishNameTranslation,
      count: row.numberOfAyahs, firstGlobal: nextGlobal,
    });
    nextGlobal += row.numberOfAyahs;
  }
  if (nextGlobal !== 6237) return null;
  const juzs: VerseReference[] = [];
  let previous = 0;
  for (const [offset, value] of groups.references.entries()) {
    const row = record(value);
    const [surah, ayah] = JUZ_STARTS[offset];
    if (!row || row.surah !== surah || row.ayah !== ayah) return null;
    const global = surahs[surah - 1].firstGlobal + ayah - 1;
    if (global <= previous) return null;
    juzs.push({ surah, ayah, global, juz: offset + 1 });
    previous = global;
  }
  if (juzs[0].global !== 1 || juzs[1].surah !== 2 || juzs[1].ayah !== 142 || juzs[1].global !== 149) return null;
  return { surahs, juzs };
}

export function isArabicEdition(value: unknown) {
  const edition = record(value);
  return edition?.identifier === ARABIC_EDITION && edition.language === 'ar' && edition.format === 'text' && edition.type === 'quran';
}

export function parseArabicChapter(input: unknown, index: ReaderIndex, number: number) {
  const chapter = record(input);
  const expected = index.surahs[number - 1];
  if (!expected || !chapter || chapter.number !== expected.number ||
    (chapter.numberOfAyahs !== undefined && chapter.numberOfAyahs !== expected.count) ||
    !Array.isArray(chapter.ayahs) || chapter.ayahs.length !== expected.count) return null;
  const verses: (VerseReference & { text: string })[] = [];
  for (const [offset, value] of chapter.ayahs.entries()) {
    const ayah = record(value);
    const expectedVerse = lookupVerse(index, number, offset + 1)!;
    if (!ayah || ayah.number !== expectedVerse.global || ayah.numberInSurah !== expectedVerse.ayah ||
      ayah.juz !== expectedVerse.juz || !present(ayah.text)) return null;
    verses.push({ ...expectedVerse, text: ayah.text });
  }
  return verses;
}

export async function digestChapter(verses: NonNullable<ReturnType<typeof parseArabicChapter>>, subtle: SubtleCrypto) {
  const raw = new TextEncoder().encode(JSON.stringify(verses.map(({ surah, ayah, global, juz, text }) => [surah, ayah, global, juz, text])));
  const integrity = await subtle.digest('SHA-256', raw);
  return Array.from(new Uint8Array(integrity), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function verifyArabicEdition(metadata: unknown, snapshot: unknown, subtle = globalThis.crypto?.subtle) {
  const index = parseReaderIndex(metadata);
  const data = cloudData(snapshot);
  if (!index || !data || !isArabicEdition(data.edition) || !Array.isArray(data.surahs) || data.surahs.length !== 114 || !subtle) {
    return { status: 'invalid' } as const;
  }
  const chapters = data.surahs.map((surah, offset) => parseArabicChapter(surah, index, offset + 1));
  if (chapters.some((surah) => !surah)) return { status: 'invalid' } as const;
  const chapterDigests = await Promise.all(chapters.map((surah) => digestChapter(surah!, subtle)));
  return { status: 'verified', index, chapterDigests } as const;
}
