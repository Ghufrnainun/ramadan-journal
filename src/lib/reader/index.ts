import { requestDeadline } from '@/lib/time/request';
import {
  cloudData, digestChapter, isArabicEdition, localReaderIndex, lookupVerse, parseArabicChapter,
  parseReadingPosition, record, type ReaderIndex, type ReadingPosition, type TranslationIdentity, type VerseReference,
} from './index-data';

export {
  ARABIC_EDITION, findReadingTargets, lookupVerse, parseReadingPosition, sameReadingPosition, verifyArabicEdition,
  type ReaderIndex, type ReadingPosition, type TranslationIdentity, type VerseReference,
} from './index-data';

export type ReaderLanguage = 'id' | 'en';
const editionIds: Record<ReaderLanguage, readonly string[]> = {
  id: ['indonesian_affairs', 'indonesian_sabiq'],
  en: ['english_rwwad', 'english_saheeh'],
};

export interface TranslationApproval extends TranslationIdentity {
  lang: ReaderLanguage;
  publisher: string;
  reviewedAt: string;
  release: string;
  freeUnchangedDisplay: true;
}

export interface ArabicApproval {
  revision: string;
  credit: string;
  evidence: string;
  reviewedAt: string;
  openingReviewed: true;
  freeUnchangedDisplay: true;
  chapterDigests: readonly string[];
}

interface ArabicPackage {
  revision: string;
  distributionEvidence: string;
  loadSurah: (surah: number) => Promise<unknown>;
}

export interface TranslationEdition extends TranslationIdentity {
  lang: ReaderLanguage;
  title: string;
  publisher: string;
  reviewedAt: string;
  credit: 'Sumber: QuranEnc.com';
  source: 'https://quranenc.com/';
  rights: 'online-free-unchanged-no-store';
}

type Held = { status: 'held'; reason: 'edition-unapproved' | 'edition-changed' | 'empty-catalog' };
type Unavailable = {
  status: 'unavailable';
  reason: 'invalid-position' | 'invalid-response' | 'network' | 'timeout' | 'cancelled' | 'forbidden' | 'rate-limited' | 'http';
  retryAfter?: string;
  httpStatus?: number;
};
type Failure = Held | Unavailable;

type ArabicPassage = { status: 'available'; text: string; dir: 'rtl'; lang: 'ar'; credit: string; source: string; revision: string; saved: boolean };
type TranslationPassage = { status: 'available'; text: string; footnotes: string; edition: TranslationEdition };
type ArabicResult = ArabicPassage | Failure;
type TranslationResult = TranslationPassage | Failure | { status: 'none' };
type IndexResult = { status: 'available'; index: ReaderIndex } | Failure;
type EditionsResult = { status: 'available'; editions: TranslationEdition[] } | Failure;

export interface PassageResult {
  position: ReadingPosition | null;
  reference: VerseReference | null;
  arabic: ArabicResult;
  translation: TranslationResult;
}

export interface ReaderService {
  loadIndex(signal?: AbortSignal): Promise<IndexResult>;
  listEditions(lang: ReaderLanguage, signal?: AbortSignal): Promise<EditionsResult>;
  loadPassage(position: ReadingPosition, signal?: AbortSignal): Promise<PassageResult>;
}

const arabicSource = 'https://alquran.cloud/credits';
const alQuran = 'https://api.alquran.cloud/v1';
const quranEnc = 'https://quranenc.com/api/v1';
const held = (reason: Held['reason'] = 'edition-unapproved'): Held => ({ status: 'held', reason });
const unavailable = (reason: Unavailable['reason']): Unavailable => ({ status: 'unavailable', reason });

async function requestJson(fetcher: typeof fetch, url: string, signal?: AbortSignal): Promise<{ status: 'ok'; body: unknown } | Unavailable> {
  if (signal?.aborted) return unavailable('cancelled');
  const request = requestDeadline(signal);
  try {
    const response = await request.wait(fetcher(url, { method: 'GET', cache: 'no-store', credentials: 'omit', signal: request.signal }));
    if (signal?.aborted) return unavailable('cancelled');
    if (request.signal.aborted || !response) return unavailable('timeout');
    if (response.status === 403) return unavailable('forbidden');
    if (response.status === 429) {
      const retryAfter = response.headers.get('retry-after');
      return { ...unavailable('rate-limited'), ...(retryAfter ? { retryAfter } : {}) };
    }
    if (!response.ok) return { ...unavailable('http'), httpStatus: response.status };
    const body = await request.wait(response.json());
    if (signal?.aborted) return unavailable('cancelled');
    if (request.signal.aborted) return unavailable('timeout');
    return { status: 'ok', body };
  } catch (error) {
    if (signal?.aborted) return unavailable('cancelled');
    if (request.signal.aborted || (record(error)?.name === 'TimeoutError')) return unavailable('timeout');
    return unavailable(error instanceof SyntaxError ? 'invalid-response' : 'network');
  } finally {
    request.close();
  }
}

function acceptsArabic(approval: ArabicApproval | undefined) {
  return approval?.openingReviewed === true && approval.freeUnchangedDisplay === true &&
    approval.credit.trim() && approval.evidence.trim() && approval.revision.trim() &&
    Number.isFinite(Date.parse(approval.reviewedAt)) &&
    approval.chapterDigests.length === 114 && approval.chapterDigests.every((digest) => /^[a-f\d]{64}$/.test(digest));
}

export function createReaderService({
  fetch: fetcher = globalThis.fetch, arabicApproval, translationApprovals = [], release,
  subtle = globalThis.crypto?.subtle, verifiedArabicPackage,
}: {
  fetch?: typeof fetch;
  arabicApproval?: ArabicApproval;
  translationApprovals?: readonly TranslationApproval[];
  release?: string;
  subtle?: SubtleCrypto;
  verifiedArabicPackage?: ArabicPackage;
} = {}): ReaderService {
  const allowArabic = acceptsArabic(arabicApproval) && Boolean(subtle);
  const offline = allowArabic && verifiedArabicPackage?.revision === arabicApproval?.revision &&
    verifiedArabicPackage?.distributionEvidence.trim() ? verifiedArabicPackage : undefined;

  async function loadIndex(signal?: AbortSignal): Promise<IndexResult> {
    return signal?.aborted ? unavailable('cancelled') : { status: 'available', index: localReaderIndex() };
  }

  function approved(item: TranslationApproval, lang: ReaderLanguage) {
    return item.lang === lang && editionIds[lang].includes(item.id) && Boolean(release?.trim()) &&
      item.release === release && item.freeUnchangedDisplay === true && item.publisher.trim() &&
      Number.isFinite(Date.parse(item.reviewedAt)) && /^\d+(?:\.\d+){1,3}$/.test(item.version);
  }

  async function checkTranslationVersion(edition: TranslationIdentity, signal?: AbortSignal): Promise<Failure | null> {
    const update = await requestJson(fetcher, quranEnc + '/translations/updates?key=' + encodeURIComponent(edition.id), signal);
    if (update.status !== 'ok') return update;
    const verified = record(update.body);
    return verified?.key === edition.id && verified.version === edition.version ? null : held('edition-changed');
  }

  async function listEditions(lang: ReaderLanguage, signal?: AbortSignal, selected?: TranslationIdentity): Promise<EditionsResult> {
    const approvals = translationApprovals.filter((item) => approved(item, lang) &&
      (!selected || (selected.id === item.id && selected.version === item.version)));
    if (!approvals.length) return held();
    const catalogue = await requestJson(fetcher, quranEnc + '/translations/list/' + lang, signal);
    if (catalogue.status !== 'ok') return catalogue;
    const rows = record(catalogue.body)?.translations;
    if (!Array.isArray(rows)) return unavailable('invalid-response');
    if (!rows.length) return held('empty-catalog');
    const editions: TranslationEdition[] = [];
    let failure: Failure = held('edition-changed');
    for (const approval of approvals) {
      const matches = rows.map(record).filter((row) => row?.key === approval.id);
      const match = matches[0];
      if (matches.length !== 1 || match?.language_iso_code !== lang || match.version !== approval.version ||
        typeof match.title !== 'string' || !match.title.trim()) continue;
      const mismatch = await checkTranslationVersion(approval, signal);
      if (mismatch) {
        failure = mismatch;
        continue;
      }
      editions.push({
        id: approval.id, version: approval.version, lang, title: match.title, publisher: approval.publisher,
        reviewedAt: approval.reviewedAt, credit: 'Sumber: QuranEnc.com', source: 'https://quranenc.com/',
        rights: 'online-free-unchanged-no-store',
      });
    }
    return editions.length ? { status: 'available', editions } : failure;
  }

  async function loadArabic(surah: number, ayah: number, currentIndex: ReaderIndex, signal?: AbortSignal): Promise<ArabicResult> {
    const result = await requestJson(fetcher, alQuran + `/surah/${surah}/quran-uthmani`, signal);
    const extract = async (body: unknown, saved: boolean): Promise<ArabicResult> => {
      const data = cloudData(body);
      if (!data || !isArabicEdition(data.edition)) return unavailable('invalid-response');
      const chapter = parseArabicChapter(data, currentIndex, surah);
      if (!chapter) return unavailable('invalid-response');
      const digest = await digestChapter(chapter, subtle!);
      if (signal?.aborted) return unavailable('cancelled');
      if (digest !== arabicApproval!.chapterDigests[surah - 1]) return held('edition-changed');
      return { status: 'available', text: chapter[ayah - 1].text, dir: 'rtl', lang: 'ar', credit: arabicApproval!.credit,
        source: arabicSource, revision: arabicApproval!.revision, saved };
    };
    if (result.status === 'ok') return extract(result.body, false);
    const transient = ['network', 'timeout', 'rate-limited'].includes(result.reason) ||
      (result.reason === 'http' && result.httpStatus !== undefined && result.httpStatus >= 500);
    if (offline && !signal?.aborted && transient) {
      const deadline = requestDeadline(signal);
      try {
        const body = await deadline.wait(offline.loadSurah(surah));
        if (deadline.signal.aborted) return unavailable(signal?.aborted ? 'cancelled' : 'timeout');
        return await extract(body, true);
      } catch {
        return result;
      } finally {
        deadline.close();
      }
    }
    return result;
  }

  async function loadTranslation({ surah, ayah, translationEdition }: ReadingPosition, signal?: AbortSignal): Promise<TranslationResult> {
    if (!translationEdition) return { status: 'none' };
    const lang = editionIds.id.includes(translationEdition.id) ? 'id' : editionIds.en.includes(translationEdition.id) ? 'en' : null;
    if (!lang) return held();
    const catalog = await listEditions(lang, signal, translationEdition);
    if (catalog.status !== 'available') return catalog;
    const edition = catalog.editions.find((item) => item.id === translationEdition.id && item.version === translationEdition.version);
    if (!edition) return held('edition-changed');
    const result = await requestJson(fetcher, quranEnc + `/translation/aya/${edition.id}/${surah}/${ayah}`, signal);
    if (result.status !== 'ok') return result;
    const data = record(record(result.body)?.result);
    if ((data?.sura !== String(surah) && data?.sura !== surah) || (data?.aya !== String(ayah) && data?.aya !== ayah) ||
      typeof data.translation !== 'string' || !data.translation.trim() ||
      (data.footnotes !== null && data.footnotes !== undefined && typeof data.footnotes !== 'string')) {
      return unavailable('invalid-response');
    }
    // The passage endpoint is unversioned. Withhold it if the version changed while it loaded.
    const mismatch = await checkTranslationVersion(edition, signal);
    if (mismatch) return mismatch;
    return { status: 'available', edition, text: data.translation, footnotes: typeof data.footnotes === 'string' ? data.footnotes : '' };
  }

  return {
    loadIndex,
    listEditions,
    async loadPassage(input, signal) {
      const position = parseReadingPosition(input);
      if (!position) return {
        position: null, reference: null, arabic: unavailable('invalid-position'), translation: { status: 'none' },
      };
      const known = await loadIndex(signal);
      const missing = (reason: Failure): PassageResult => ({
        position, reference: null, arabic: reason, translation: position.translationEdition ? reason : { status: 'none' },
      });
      if (known.status !== 'available') return missing(known);
      const reference = lookupVerse(known.index, position.surah, position.ayah);
      if (!reference) return missing(unavailable('invalid-position'));
      const [arabic, translation] = await Promise.all([
        allowArabic ? loadArabic(position.surah, position.ayah, known.index, signal) : held(), loadTranslation(position, signal),
      ]);
      return { position, reference, arabic, translation };
    },
  };
}

export const defaultReaderService = createReaderService();
