/// <reference types="node" />
import { webcrypto } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import {
  createReaderService, findReadingTargets, parseReadingPosition, verifyArabicEdition, sameReadingPosition,
  type ReadingPosition,
} from './index';

const edition = { identifier: 'quran-uthmani', language: 'ar', format: 'text', type: 'quran', englishName: 'Uthmani' };
const base: ReadingPosition = { surah: 2, ayah: 142, arabicEdition: 'quran-uthmani' };
const counts = [
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110,
  98, 135, 112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83,
  182, 88, 75, 85, 54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55,
  78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12, 12, 30, 52, 52, 44, 28, 28,
  20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26, 30, 20,
  15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3,
  6, 3, 5, 4, 5, 6,
];
const ends = counts.map((_, offset) => counts.slice(0, offset).reduce((sum, count) => sum + count, 0));
const juzStarts = [
  [1,1], [2,142], [2,253], [3,93], [4,24], [4,148], [5,82], [6,111],
  [7,88], [8,41], [9,93], [11,6], [12,53], [15,1], [17,1], [18,75],
  [21,1], [23,1], [25,21], [27,56], [29,46], [33,31], [36,28], [39,32],
  [41,47], [46,1], [51,31], [58,1], [67,1], [78,1],
].map(([surah, ayah]) => ends[surah - 1] + ayah);
const examples = new Map([[1, '  Test opening  '], [8, 'Test opening marker\nTest verse'], [149, 'Synthetic verse 2:142']]);

function fixtures() {
  let global = 0;
  const surahs = counts.map((numberOfAyahs, index) => ({
    number: index + 1, numberOfAyahs, name: 'Synthetic name ' + (index + 1),
    englishName: 'Synthetic chapter ' + (index + 1), englishNameTranslation: 'Chapter ' + (index + 1),
    ayahs: Array.from({ length: numberOfAyahs }, (_, verse) => {
      const number = ++global;
      return {
        number, numberInSurah: verse + 1,
        juz: juzStarts.filter((start) => start <= number).length,
        text: examples.get(number) ?? 'Synthetic verse number ' + number,
      };
    }),
  }));
  const ends = surahs.flatMap((surah) => surah.ayahs.map((ayah) => ({ surah: surah.number, ayah: ayah.numberInSurah })));
  return {
    meta: { code: 200, data: {
      ayahs: { count: 6236 }, surahs: { count: 114, references: surahs.map(({ ayahs: _verses, ...ref }) => ref) },
      juzs: { count: 30, references: juzStarts.map((index) => ends[index - 1]) },
    } },
    snapshot: { code: 200, data: { edition, surahs } },
    surah: { code: 200, data: { ...surahs[1], edition } },
  };
}

const verifiedAt = '2026-02-19T00:00:00Z';
const checks = {
  revision: 'test-reviewed-1', credit: 'Synthetic source attribution', evidence: 'Synthetic review',
  reviewedAt: verifiedAt, freeUnchangedDisplay: true as const,
  openingReviewed: true as const,
};
const idEdition = { id: 'indonesian_affairs', version: '1.0.1' };
const enEdition = { id: 'english_rwwad', version: '1.0.22' };
const idApproval = {
  ...idEdition, lang: 'id' as const, publisher: 'Synthetic ID Publisher', reviewedAt: verifiedAt,
  release: 'test-release-1', freeUnchangedDisplay: true as const,
};
const enApproval = { ...idApproval, ...enEdition, lang: 'en' as const, publisher: 'Synthetic EN Publisher' };
const translated = { id: 'local-id', sura: '2', aya: '142', translation: '  Test translation  ', footnotes: 'Test footnote\n second line' };
const fetchJson = (data: unknown, init: ResponseInit = {}) => new Response(JSON.stringify(data), init);

async function approvedFixture() {
  const fixture = fixtures();
  const verification = await verifyArabicEdition(fixture.meta, fixture.snapshot, webcrypto.subtle as SubtleCrypto);
  if (verification.status !== 'verified') throw new Error('Expected a verified synthetic edition');
  return { ...fixture, arabicApproval: { ...checks, chapterDigests: verification.chapterDigests } };
}

describe('reader position and structural edition integrity', () => {
  it('projects only the position, rejecting unsupported editions and unsafe numbers', () => {
    expect(parseReadingPosition({ ...base, translationEdition: { ...idEdition, text: 'discard' }, text: 'discard' }))
      .toEqual({ ...base, translationEdition: idEdition });
    expect(parseReadingPosition({ ...base, ayah: 0 })).toBeNull();
    expect(parseReadingPosition({ ...base, surah: 115 })).toBeNull();
    expect(parseReadingPosition({ ...base, arabicEdition: 'other' })).toBeNull();
    expect(sameReadingPosition(base, { ...base, translationEdition: idEdition })).toBe(false);
    expect(sameReadingPosition({ ...base, translationEdition: idEdition }, { ...base, translationEdition: { ...idEdition } })).toBe(true);
  });

  it('verifies the full edition and enables chapter, numeric and juz search', async () => {
    const { meta, snapshot } = fixtures();
    const verification = await verifyArabicEdition(meta, snapshot, webcrypto.subtle as SubtleCrypto);
    if (verification.status !== 'verified') throw new Error('Expected verification to pass');
    expect(verification.chapterDigests).toHaveLength(114);
    expect(findReadingTargets(verification.index, 'juz 2')).toEqual([expect.objectContaining({ surah: 2, ayah: 142, global: 149, juz: 2 })]);
    expect(findReadingTargets(verification.index, '2:142')).toEqual([expect.objectContaining({ global: 149 })]);
    expect(findReadingTargets(verification.index, 'chapter 114')).toEqual([expect.objectContaining({ surah: 114, ayah: 1 })]);
    expect(findReadingTargets(verification.index, '2:287')).toEqual([]);
    expect(findReadingTargets(verification.index, '')).toEqual([]);
  });

  it.each(['duplicate', 'count', 'empty', 'boundary', 'edition'] as const)('rejects a full snapshot with a broken %s', async (condition) => {
    const { meta, snapshot } = fixtures();
    const chapter = snapshot.data.surahs[1];
    if (condition === 'duplicate') chapter.ayahs[141].number = 148;
    if (condition === 'count') chapter.numberOfAyahs -= 1;
    if (condition === 'empty') chapter.ayahs[0].text = ' ';
    if (condition === 'boundary') chapter.ayahs[141].juz = 1;
    if (condition === 'edition') snapshot.data.edition = { ...edition, identifier: 'other' };
    expect(await verifyArabicEdition(meta, snapshot, webcrypto.subtle as SubtleCrypto)).toMatchObject({ status: 'invalid' });
  });
});

describe('reader provider and rights boundaries', () => {
  it('keeps the exact position and edition when the requested text is held', async () => {
    const fetcher = vi.fn();
    const position = { ...base, translationEdition: idEdition };
    const service = createReaderService({ fetch: fetcher });
    await expect(service.loadPassage(position)).resolves.toMatchObject({
      position, arabic: { status: 'held' }, translation: { status: 'held' },
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('matches translation by local ayah, preserves raw text, credit and language, and never persists it', async () => {
    const fixture = await approvedFixture();
    const fetcher = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url.endsWith('/v1/meta')) return fetchJson(fixture.meta);
      if (url.endsWith('/v1/surah/2/quran-uthmani')) return fetchJson(fixture.surah);
      if (url.endsWith('/translations/list/id')) return fetchJson({ translations: [
        { key: idEdition.id, version: idEdition.version, title: 'Synthetic ID edition', language_iso_code: 'id' },
      ] });
      if (url.includes('/translations/updates')) return fetchJson({ key: idEdition.id, version: idEdition.version });
      if (url.endsWith('/translation/aya/indonesian_affairs/2/142')) {
        return fetchJson({ result: { ...translated, arabic_text: 'Ignored source' } }, { headers: { 'Cache-Control': 'private, no-store' } });
      }
      throw new Error('Unexpected provider request');
    });
    const service = createReaderService({
      fetch: fetcher, arabicApproval: fixture.arabicApproval, translationApprovals: [idApproval, enApproval],
      release: 'test-release-1', subtle: webcrypto.subtle as SubtleCrypto,
    });
    const position = { ...base, translationEdition: idEdition };
    expect(await service.loadPassage(position)).toMatchObject({
      position,
      reference: { surah: 2, ayah: 142, global: 149, juz: 2 },
      arabic: { status: 'available', text: examples.get(149), dir: 'rtl', lang: 'ar', credit: checks.credit },
      translation: {
        status: 'available', text: translated.translation, footnotes: translated.footnotes,
        edition: { ...idEdition, lang: 'id', title: 'Synthetic ID edition', publisher: idApproval.publisher, credit: 'Sumber: QuranEnc.com' },
      },
    });
    expect(fetcher.mock.calls.every(([, options]) => options?.cache === 'no-store')).toBe(true);
    fetcher.mockRejectedValue(new TypeError('offline'));
    expect(await service.loadPassage(position)).toMatchObject({
      reference: { global: 149 }, arabic: { status: 'unavailable' }, translation: { status: 'unavailable' }, position,
    });
  });

  it('does not alter first verses, trim an opening marker, or invent a verse after a chapter end', async () => {
    const fixture = await approvedFixture();
    const fetcher = async (input: RequestInfo | URL) => String(input).endsWith('/v1/meta')
      ? fetchJson(fixture.meta) : fetchJson({ code: 200, data: {
        ...fixture.snapshot.data.surahs[String(input).includes('/surah/1/') ? 0 : 1], edition,
      } });
    const service = createReaderService({ fetch: fetcher, arabicApproval: fixture.arabicApproval, subtle: webcrypto.subtle as SubtleCrypto });
    expect(await service.loadPassage({ ...base, surah: 1, ayah: 1 })).toMatchObject({ arabic: { status: 'available', text: examples.get(1) } });
    expect(await service.loadPassage({ ...base, ayah: 1 })).toMatchObject({ arabic: { status: 'available', text: examples.get(8) } });
    expect(await service.loadPassage({ ...base, ayah: 286 })).toMatchObject({ arabic: { status: 'available' }, reference: { global: 293 } });
    expect(await service.loadPassage({ ...base, ayah: 287 })).toMatchObject({ arabic: { status: 'unavailable', reason: 'invalid-position' }, reference: null });
    fixture.surah.data.ayahs[141].text = 'Changed after review';
    expect(await service.loadPassage(base)).toMatchObject({ arabic: { status: 'held', reason: 'edition-changed' } });
  });

  it.each(['empty', 'changed catalog', 'changed version', 'wrong ayah'] as const)('withholds translation on %s', async (condition) => {
    const fixture = await approvedFixture();
    const fetcher = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url.endsWith('/v1/meta')) return fetchJson(fixture.meta);
      if (url.endsWith('/v1/surah/2/quran-uthmani')) return fetchJson(fixture.surah);
      if (url.endsWith('/translations/list/id')) return fetchJson({ translations: condition === 'empty' ? [] : [
        { key: idEdition.id, version: condition === 'changed catalog' ? '1.0.2' : idEdition.version, title: 'Synthetic ID edition', language_iso_code: 'id' },
      ] });
      if (url.includes('/translations/updates')) return fetchJson({ key: idEdition.id, version: condition === 'changed version' ? '1.0.2' : idEdition.version });
      return fetchJson({ result: { ...translated, aya: '149' } });
    });
    const service = createReaderService({
      fetch: fetcher, arabicApproval: fixture.arabicApproval, translationApprovals: [idApproval, enApproval],
      release: 'test-release-1', subtle: webcrypto.subtle as SubtleCrypto,
    });
    expect(await service.loadPassage({ ...base, translationEdition: idEdition })).toMatchObject({
      arabic: { status: 'available' },
      translation: { status: condition === 'wrong ayah' ? 'unavailable' : 'held' },
    });
    expect(fetcher.mock.calls.some(([url]) => String(url).includes('english_rwwad'))).toBe(false);
  });

  it.each([[403, 'forbidden'], [429, 'rate-limited']] as const)('reports HTTP %s without loading an alternative', async (status, reason) => {
    const fetcher = vi.fn<typeof fetch>(async () => fetchJson({}, { status, headers: { 'Retry-After': '15' } }));
    const reader = createReaderService({ fetch: fetcher, translationApprovals: [idApproval, enApproval], release: 'test-release-1' });
    expect(await reader.listEditions('id')).toMatchObject({ status: 'unavailable', reason });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('reports connection loss distinctly from a timed out provider', async () => {
    const options = { translationApprovals: [idApproval], release: 'test-release-1' };
    const offline = createReaderService({ ...options, fetch: async () => { throw new TypeError('offline'); } });
    const timeout = createReaderService({ ...options, fetch: async () => { throw new DOMException('Timeout', 'TimeoutError'); } });
    expect(await offline.listEditions('id')).toMatchObject({ status: 'unavailable', reason: 'network' });
    expect(await timeout.listEditions('id')).toMatchObject({ status: 'unavailable', reason: 'timeout' });
  });
});


describe('held reader navigation', () => {
  it('searches known chapter and juz metadata offline before content release', async () => {
    const fetcher = vi.fn();
    const service = createReaderService({ fetch: fetcher });
    const index = await service.loadIndex();
    if (index.status !== 'available') throw new Error('Expected local navigation metadata');
    expect(findReadingTargets(index.index, 'al-baqarah')).toEqual([expect.objectContaining({ surah: 2, ayah: 1 })]);
    expect(findReadingTargets(index.index, 'Juz 2')).toEqual([expect.objectContaining({ surah: 2, ayah: 142, global: 149 })]);
    expect(await service.loadPassage(base)).toMatchObject({
      position: base, reference: { surah: 2, ayah: 142, global: 149, juz: 2 }, arabic: { status: 'held' },
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each([ [1, 8], [114, 7] ])('rejects verse %s:%s even without an online edition', async (surah, ayah) => {
    const position = { ...base, surah, ayah };
    expect(parseReadingPosition(position)).toBeNull();
    expect(await createReaderService().loadPassage(position)).toMatchObject({
      position: null, reference: null, arabic: { status: 'unavailable', reason: 'invalid-position' },
    });
  });
});

it('rejects internally consistent counts which shift a verse between chapters', async () => {
  const { meta, snapshot } = fixtures();
  const references = meta.data.surahs.references;
  references[3].numberOfAyahs += 1;
  references[4].numberOfAyahs -= 1;
  for (const index of [3, 4]) snapshot.data.surahs[index].numberOfAyahs = references[index].numberOfAyahs;
  const moved = snapshot.data.surahs[4].ayahs.shift()!;
  moved.numberInSurah = references[3].numberOfAyahs;
  snapshot.data.surahs[3].ayahs.push(moved);
  snapshot.data.surahs[4].ayahs.forEach((verse, index) => { verse.numberInSurah = index + 1; });
  expect(await verifyArabicEdition(meta, snapshot, webcrypto.subtle as SubtleCrypto)).toMatchObject({ status: 'invalid' });
});

it('rejects an internally consistent shifted juz boundary', async () => {
  const { meta, snapshot } = fixtures();
  const start = meta.data.juzs.references[2];
  snapshot.data.surahs[start.surah - 1].ayahs[start.ayah - 1].juz -= 1;
  start.ayah += 1;
  expect(await verifyArabicEdition(meta, snapshot, webcrypto.subtle as SubtleCrypto)).toMatchObject({ status: 'invalid' });
});

it('renders a separately reviewed Arabic package offline without substituting a translation', async () => {
  const fixture = await approvedFixture();
  const position = { ...base, translationEdition: idEdition };
  const fetcher = vi.fn<typeof fetch>(async () => { throw new TypeError('offline'); });
  const loadSurah = vi.fn(async () => fixture.surah);
  const options = {
    fetch: fetcher, arabicApproval: fixture.arabicApproval, translationApprovals: [idApproval],
    release: 'test-release-1', subtle: webcrypto.subtle as SubtleCrypto,
  };
  const pack = { revision: checks.revision, distributionEvidence: 'Synthetic offline rights', loadSurah };
  const service = createReaderService({ ...options, verifiedArabicPackage: pack });
  expect(await service.loadPassage(position)).toMatchObject({
    position, arabic: { status: 'available', text: examples.get(149), saved: true },
    translation: { status: 'unavailable', reason: 'network' },
  });
  expect(loadSurah).toHaveBeenCalledWith(2);
  loadSurah.mockClear();
  const incompatible = createReaderService({ ...options, verifiedArabicPackage: { ...pack, revision: 'other' } });
  expect(await incompatible.loadPassage(position)).toMatchObject({ arabic: { status: 'unavailable', reason: 'network' } });
  expect(loadSurah).not.toHaveBeenCalled();
});

it.each([404, 410, 451])('does not open the offline package after the provider responds with HTTP %s', async (status) => {
  const fixture = await approvedFixture();
  const loadSurah = vi.fn(async () => fixture.surah);
  const service = createReaderService({
    fetch: async () => fetchJson({}, { status }),
    arabicApproval: fixture.arabicApproval, subtle: webcrypto.subtle as SubtleCrypto,
    verifiedArabicPackage: { revision: checks.revision, distributionEvidence: 'Synthetic offline rights', loadSurah },
  });
  const passage = await service.loadPassage(base);
  expect(passage).toMatchObject({ position: base, arabic: { status: 'unavailable' } });
  expect(loadSurah).not.toHaveBeenCalled();
});

it('withholds an unversioned verse response if the provider changes the selected version while loading it', async () => {
  let version = idEdition.version;
  const service = createReaderService({
    translationApprovals: [idApproval, enApproval], release: 'test-release-1',
    fetch: async (input, init) => {
      expect(init?.cache).toBe('no-store');
      const url = String(input);
      if (url.endsWith('/translations/list/id')) return fetchJson({ translations: [
        { key: idEdition.id, version, title: 'Synthetic ID edition', language_iso_code: 'id' },
      ] });
      if (url.includes('/translations/updates?key=' + idEdition.id)) return fetchJson({ key: idEdition.id, version });
      if (url.endsWith('/translation/aya/indonesian_affairs/2/142')) {
        version = '1.0.2';
        return fetchJson({ result: { ...translated, translation: 'Unapproved revision' } });
      }
      throw new Error('Unexpected provider request');
    },
  });
  const position = { ...base, translationEdition: idEdition };
  const passage = await service.loadPassage(position);
  expect(passage).toMatchObject({ position, translation: { status: 'held', reason: 'edition-changed' } });
  expect(passage.translation).not.toHaveProperty('text');
});

it('checks the full edition against metadata when chapter totals appear only in the metadata', async () => {
  const { meta, snapshot } = fixtures();
  const chapters = snapshot.data.surahs.map(({ number, ayahs }) => ({ number, ayahs }));
  const edition = { code: 200, data: { ...snapshot.data, surahs: chapters } };
  const verify = () => verifyArabicEdition(meta, edition, webcrypto.subtle as SubtleCrypto);
  expect(await verify()).toMatchObject({ status: 'verified' });
  chapters[0].ayahs.pop();
  expect(await verify()).toEqual({ status: 'invalid' });
});

it('returns a bounded failure when the edition request ignores abort', async () => {
  vi.useFakeTimers();
  try {
    const service = createReaderService({ translationApprovals: [idApproval], release: 'test-release-1',
      fetch: () => new Promise<Response>(() => {}) });
    const result = vi.fn();
    void service.listEditions('id').then(result);
    await vi.advanceTimersByTimeAsync(8001);
    expect(result).toHaveBeenCalledWith({ status: 'unavailable', reason: 'timeout' });
  } finally {
    vi.useRealTimers();
  }
});

it.each(['timeout', 'cancelled'] as const)('returns %s while an approved offline chapter remains unreadable', async reason => {
  const fixture = await approvedFixture();
  vi.useFakeTimers();
  try {
    const controller = new AbortController();
    const loadSurah = vi.fn(() => new Promise<unknown>(() => {}));
    const service = createReaderService({
      fetch: async () => { throw new TypeError('offline'); },
      arabicApproval: fixture.arabicApproval, subtle: webcrypto.subtle as SubtleCrypto,
      verifiedArabicPackage: { revision: checks.revision, distributionEvidence: 'Synthetic offline rights', loadSurah },
    });
    const result = vi.fn();
    void service.loadPassage(base, controller.signal).then(result);
    await vi.advanceTimersByTimeAsync(0);
    expect(loadSurah).toHaveBeenCalledWith(2);
    if (reason === 'cancelled') controller.abort();
    await vi.advanceTimersByTimeAsync(reason === 'timeout' ? 8_001 : 0);
    expect(result).toHaveBeenCalledWith(expect.objectContaining({
      position: base, arabic: { status: 'unavailable', reason },
    }));
  } finally {
    vi.useRealTimers();
  }
});
