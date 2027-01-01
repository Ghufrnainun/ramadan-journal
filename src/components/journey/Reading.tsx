import { useEffect, useState } from 'react';
import { VerifiedReader } from '@/components/VerifiedReader';
import { parseReadingPosition, sameReadingPosition, type ReadingPosition } from '@/lib/reader';
import type { PrivateStore } from '@/lib/private';
import type { Lang } from '@/i18n';
import type { Run } from './Records';

export default function Reading({ store, lang, run }: { store: PrivateStore; lang: Lang; run: Run }) {
  const [state, setState] = useState<{ position: ReadingPosition | null; bookmarks: ReadingPosition[] }>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let version = 0;
    async function refresh() {
      const request = ++version;
      try {
        const [saved, marked] = await Promise.all([store.read('position'), store.list('bookmark:')]);
        const position = parseReadingPosition(saved?.value);
        const bookmarks = marked.map(row => parseReadingPosition(row.value));
        if (request !== version) return;
        setFailed((!!saved && !position) || bookmarks.some(item => !item));
        setState({ position, bookmarks: bookmarks.filter(Boolean) });
      } catch {
        if (request === version) setFailed(true);
      }
    }
    const stop = store.subscribe(refresh);
    void refresh();
    return () => { version++; stop(); };
  }, [store]);
  if (failed) return <p role="alert">{lang === 'id' ? 'Posisi baca tidak valid. Periksa ekspor.' : 'Invalid saved position. Check your export.'}</p>;
  if (!state) return <p role="status">…</p>;
  return <VerifiedReader lang={lang} position={state.position} bookmarks={state.bookmarks}
    onPositionChange={position => { void run(() => store.put('position', position)); }}
    onBookmarkToggle={position => {
      const edition = position.translationEdition;
      const key = 'bookmark:' + position.surah + ':' + position.ayah + (edition ? ':' + edition.id + ':' + edition.version : '');
      const marked = state.bookmarks.some(item => sameReadingPosition(item, position));
      void run(() => marked ? store.remove(key) : store.put(key, position));
    }} />;
}
