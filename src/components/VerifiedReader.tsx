import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import {
  ARABIC_EDITION, defaultReaderService, findReadingTargets, lookupVerse, parseReadingPosition, sameReadingPosition,
  type PassageResult, type ReaderIndex, type ReaderLanguage, type ReaderService, type ReadingPosition, type TranslationEdition,
} from '@/lib/reader';

const words = {
  id: {
    title: 'Bacaan Al-Quran', search: 'Cari surah, juz, atau ayat', open: 'Buka', noMatches: 'Surah, juz, atau ayat tidak ditemukan.',
    surah: 'Surah', ayah: 'Ayat', juz: 'Juz', translation: 'Terjemahan', chooseEdition: 'Pilih edisi', arabicOnly: 'Arab saja',
    bookmark: 'Tandai ayat', unbookmark: 'Hapus penanda', bookmarks: 'Penanda ayat', loading: 'Memeriksa bacaan…',
    indexUnavailable: 'Indeks belum tersedia. Masukkan nomor surah dan ayat untuk membuka posisi.',
    held: 'Edisi ini masih ditahan sambil menunggu verifikasi.', unavailable: 'Teks belum tersedia.',
    network: 'Teks memerlukan koneksi.', limit: 'Batas akses sumber tercapai. Coba lagi nanti.',
    invalid: 'Nomor surah atau ayat tidak valid.', saved: 'Teks tersimpan', retry: 'Coba lagi', previous: 'Ayat sebelumnya',
    next: 'Ayat berikutnya', editionMissing: 'Edisi yang dipilih belum tersedia.',
  },
  en: {
    title: 'Quran reader', search: 'Search for a surah, juz, or verse', open: 'Open', noMatches: 'No surah, juz, or verse matched.',
    surah: 'Surah', ayah: 'Verse', juz: 'Juz', translation: 'Translation', chooseEdition: 'Choose an edition', arabicOnly: 'Arabic only',
    bookmark: 'Bookmark verse', unbookmark: 'Remove bookmark', bookmarks: 'Verse bookmarks', loading: 'Checking the passage…',
    indexUnavailable: 'The index is unavailable. Enter the surah and verse number to open a position.',
    held: 'This edition is held pending verification.', unavailable: 'The text is unavailable.',
    network: 'The text requires a connection.', limit: 'The provider’s rate limit was reached. Try again later.',
    invalid: 'The surah or verse number is invalid.', saved: 'Saved text', retry: 'Try again', previous: 'Previous verse',
    next: 'Next verse', editionMissing: 'The selected edition is unavailable.',
  },
};

export interface VerifiedReaderProps {
  lang: ReaderLanguage;
  service?: ReaderService;
  position: ReadingPosition | null;
  bookmarks?: readonly ReadingPosition[];
  onPositionChange: (position: ReadingPosition) => void;
  onBookmarkToggle: (position: ReadingPosition) => void;
}

const start: ReadingPosition = { surah: 1, ayah: 1, arabicEdition: ARABIC_EDITION };

export function VerifiedReader({ lang, service = defaultReaderService, position, bookmarks = [], onPositionChange, onBookmarkToggle }: VerifiedReaderProps) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [catalogueLanguage, setCatalogueLanguage] = useState<ReaderLanguage | null>(null);
  const [invalid, setInvalid] = useState(false);
  const parsed = parseReadingPosition(position) ?? start;
  const { surah, ayah } = parsed;
  const editionId = parsed.translationEdition?.id;
  const editionVersion = parsed.translationEdition?.version;
  const active = useMemo(() => ({ service, attempt }), [service, attempt]);
  const passageRequest = useMemo(() => ({ active, surah, ayah, editionId, editionVersion }),
    [active, surah, ayah, editionId, editionVersion]);
  const catalogueRequest = useMemo(() => ({ active, lang: catalogueLanguage }), [active, catalogueLanguage]);
  const [indexed, setIndex] = useState<{ request: typeof active; index: ReaderIndex | null } | null>(null);
  const [loaded, setLoaded] = useState<{ request: typeof passageRequest; result: PassageResult } | null>(null);
  const [editions, setCatalogue] = useState<{ request: typeof catalogueRequest; editions: TranslationEdition[] } | null>(null);
  const index = indexed?.request === active ? indexed.index : null;
  const result = loaded?.request === passageRequest ? loaded.result : null;
  const catalogue = editions?.request === catalogueRequest ? editions.editions : null;
  const t = words[lang];
  const matches = index ? findReadingTargets(index, query) : [];
  const activeEditions = catalogue ?? [];
  const currentEdition = editionId && editionVersion ? editionId + '@' + editionVersion : '';
  const bookmarked = bookmarks.some((item) => sameReadingPosition(item, parsed));
  const reference = index ? lookupVerse(index, surah, ayah) : null;
  const number = new Intl.NumberFormat(lang, { useGrouping: false });

  useEffect(() => {
    const request = new AbortController();
    const accept = (index: ReaderIndex | null) => {
      if (!request.signal.aborted) setIndex({ request: active, index });
    };
    void active.service.loadIndex(request.signal).then(
      (response) => accept(response.status === 'available' ? response.index : null),
      () => accept(null),
    );
    return () => request.abort();
  }, [active]);

  useEffect(() => {
    const request = new AbortController();
    const { active, surah, ayah, editionId, editionVersion } = passageRequest;
    const next: ReadingPosition = { surah, ayah, arabicEdition: ARABIC_EDITION };
    if (editionId && editionVersion) next.translationEdition = { id: editionId, version: editionVersion };
    const accept = (result: PassageResult) => {
      if (!request.signal.aborted) setLoaded({ request: passageRequest, result });
    };
    void active.service.loadPassage(next, request.signal).then(accept, () => {
      const failure = { status: 'unavailable', reason: 'http' } as const;
      accept({ position: next, reference: null, arabic: failure, translation: next.translationEdition ? failure : { status: 'none' } });
    });
    return () => request.abort();
  }, [passageRequest]);

  useEffect(() => {
    const { active, lang } = catalogueRequest;
    if (!lang) return;
    const request = new AbortController();
    const accept = (editions: TranslationEdition[]) => {
      if (!request.signal.aborted) setCatalogue({ request: catalogueRequest, editions });
    };
    void active.service.listEditions(lang, request.signal).then(
      (response) => accept(response.status === 'available' ? response.editions : []),
      () => accept([]),
    );
    return () => request.abort();
  }, [catalogueRequest]);

  function open(surah: number, ayah: number) {
    const next = parseReadingPosition({ ...parsed, surah, ayah });
    if (!next || (index && !lookupVerse(index, next.surah, next.ayah))) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onPositionChange(next);
  }

  function openReference(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    open(Number(data.get('surah')), Number(data.get('ayah')));
  }

  function adjacent(delta: number) {
    if (!reference || !index || reference.global + delta < 1 || reference.global + delta > 6236) return;
    const chapter = index.surahs[reference.surah - 1];
    const nextAyah = reference.ayah + delta;
    if (nextAyah < 1) {
      const previous = index.surahs[reference.surah - 2];
      open(previous.number, previous.count);
    } else if (nextAyah > chapter.count) {
      open(chapter.number + 1, 1);
    } else {
      open(chapter.number, nextAyah);
    }
  }

  function formatFailure(failure: { status: string; reason?: string }) {
    if (failure.status === 'held') return t.held;
    if (failure.reason === 'network') return t.network;
    if (failure.reason === 'rate-limited') return t.limit;
    if (failure.reason === 'invalid-position') return t.invalid;
    return t.unavailable;
  }

  return <section className="space-y-4">
    <h2 className="text-lg font-medium">{t.title}</h2>
    {index ? <div className="space-y-2">
      <label className="block" htmlFor={id + '-search'}>{t.search}</label>
      <input id={id + '-search'} className="rounded border bg-background p-2" type="search" value={query}
        onChange={(event) => setQuery(event.target.value)} />
      {query.trim() && (matches.length ? <ul className="space-y-2">
        {matches.map((match) => <li key={match.global}>
          <button type="button" className="underline" onClick={() => { open(match.surah, match.ayah); setQuery(''); }}>
            {index.surahs[match.surah - 1].englishName} · {number.format(match.surah)}:{number.format(match.ayah)} · {t.juz} {number.format(match.juz)}
          </button>
        </li>)}
      </ul> : <p role="status">{t.noMatches}</p>)}
    </div> : <p>{t.indexUnavailable}</p>}
    <form className="flex flex-wrap items-end gap-2" onSubmit={openReference} key={surah + ':' + ayah}>
      <label>{t.surah}<input className="block w-24 rounded border bg-background p-2" type="number"
        name="surah" min={1} max={114} required defaultValue={surah} /></label>
      <label>{t.ayah}<input className="block w-24 rounded border bg-background p-2" type="number"
        name="ayah" min={1} max={286} required defaultValue={ayah} /></label>
      <button type="submit" className="rounded border px-3 py-2">{t.open}</button>
    </form>
    {invalid && <p role="alert">{t.invalid}</p>}
    <p>{t.surah} {number.format(surah)} · {t.ayah} {number.format(ayah)}
      {reference && <> · {t.juz} {number.format(reference.juz)}</>}</p>
    <div className="flex flex-wrap gap-3">
      {reference && <>
        <button type="button" className="underline" disabled={reference.global <= 1} onClick={() => adjacent(-1)}>{t.previous}</button>
        <button type="button" className="underline" disabled={reference.global >= 6236} onClick={() => adjacent(1)}>{t.next}</button>
      </>}
      <button className="underline" type="button" aria-pressed={bookmarked} onClick={() => onBookmarkToggle(parsed)}>
        {bookmarked ? t.unbookmark : t.bookmark}
      </button>
    </div>
    <div className="space-y-2">
      <label className="block" htmlFor={id + '-translation'}>{t.translation}</label>
      <select id={id + '-translation'} className="rounded border bg-background p-2" value={catalogueLanguage ?? ''}
        onChange={(event) => setCatalogueLanguage(event.target.value === 'id' || event.target.value === 'en' ? event.target.value : null)}>
        <option value="">{t.chooseEdition}</option>
        <option value="id">Bahasa Indonesia</option>
        <option value="en">English</option>
      </select>
      {(currentEdition || activeEditions.length > 0) && <select aria-label={t.chooseEdition} className="rounded border bg-background p-2"
        value={currentEdition} onChange={(event) => {
          const match = activeEditions.find((item) => item.id + '@' + item.version === event.target.value);
          const next = { ...parsed };
          delete next.translationEdition;
          if (match) next.translationEdition = { id: match.id, version: match.version };
          onPositionChange(next);
        }}>
        <option value="">{t.arabicOnly}</option>
        {currentEdition && !activeEditions.some((item) => item.id + '@' + item.version === currentEdition) &&
          <option value={currentEdition}>{editionId} · {editionVersion}</option>}
        {activeEditions.map((item) => <option key={item.id} value={item.id + '@' + item.version}>{item.title} · {item.version}</option>)}
      </select>}
      {catalogue && !catalogue.length &&
        <p role="status">{t.editionMissing}</p>}
    </div>
    {!result ? <p role="status">{t.loading}</p> : <>
      {result.arabic.status === 'available' ? <>
        <p className="whitespace-pre-wrap text-xl" dir="rtl" lang="ar">{result.arabic.text}</p>
        <p><a className="underline" href={result.arabic.source}>{result.arabic.credit}</a> · {result.arabic.revision}
          {result.arabic.saved && ' · ' + t.saved}</p>
      </> : <p role="status">{formatFailure(result.arabic)}</p>}
      {result.translation.status === 'available' ? <>
        <div className="space-y-2" lang={result.translation.edition.lang} dir="ltr">
          <p className="whitespace-pre-wrap">{result.translation.text}</p>
          {!!result.translation.footnotes && <p className="whitespace-pre-wrap">{result.translation.footnotes}</p>}
        </div>
        <p>{result.translation.edition.title} · {result.translation.edition.publisher} · {result.translation.edition.version}</p>
        <p><a className="underline" href={result.translation.edition.source}>{result.translation.edition.credit}</a></p>
      </> : result.translation.status !== 'none' && <p role="status">{t.translation} · {formatFailure(result.translation)}</p>}
      {(result.arabic.status === 'unavailable' || result.translation.status === 'unavailable') &&
        <button type="button" className="underline" onClick={() => setAttempt((value) => value + 1)}>{t.retry}</button>}
    </>}
    {bookmarks.length > 0 && <div className="space-y-2">
      <h3>{t.bookmarks}</h3>
      <ul>{bookmarks.map((item) => <li key={JSON.stringify(item)}>
        <button className="underline" type="button" onClick={() => onPositionChange(item)}>
          {number.format(item.surah)}:{number.format(item.ayah)}
          {item.translationEdition && ` · ${item.translationEdition.id} · ${item.translationEdition.version}`}
        </button>
        {item.translationEdition && <> · <a className="underline" href="https://quranenc.com/">Sumber: QuranEnc.com</a></>}
      </li>)}</ul>
    </div>}
  </section>;
}

export default VerifiedReader;
