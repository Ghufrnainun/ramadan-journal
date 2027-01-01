import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { createJourney } from '@/lib/journey';
import { createPrivateStore } from '@/lib/private';
import { createReaderService, parseReadingPosition, type ReadingPosition } from '@/lib/reader';

describe('reader continuity acceptance', () => {
  it('restores the saved verse and edition while holding unapproved text', async () => {
    const position: ReadingPosition = {
      surah: 2,
      ayah: 142,
      arabicEdition: 'quran-uthmani',
      translationEdition: { id: 'indonesian_affairs', version: '1.0' },
    };
    const storeOptions = {
      owner: { kind: 'guest' } as const,
      databaseName: 'acceptance-reader-position',
    };
    await createPrivateStore(storeOptions).put('position', position);

    const saved = parseReadingPosition(await createPrivateStore(storeOptions).read('position').then((record) => record?.value));
    if (!saved) throw new Error('Saved reader position did not parse');
    const fetcher = vi.fn(async () => { throw new Error('Unapproved text must not be requested'); });
    const passage = await createReaderService({ fetch: fetcher }).loadPassage(saved);

    expect(saved).toEqual(position);
    expect(passage).toMatchObject({
      position,
      reference: { surah: 2, ayah: 142, global: 149, juz: 2 },
      arabic: { status: 'held', reason: 'edition-unapproved' },
      translation: { status: 'held', reason: 'edition-unapproved' },
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('does not mark tadarus complete when opening a saved verse', async () => {
    const store = createPrivateStore({
      owner: { kind: 'guest' },
      databaseName: 'acceptance-reader-no-tadarus',
    });
    const journey = createJourney(store);
    await store.put('position', { surah: 2, ayah: 142, arabicEdition: 'quran-uthmani' });
    const position = parseReadingPosition((await store.read('position'))?.value);
    if (!position) throw new Error('Saved reader position did not parse');

    await createReaderService({ fetch: async () => { throw new Error('No approved fixture'); } }).loadPassage(position);

    await expect(journey.getDay({ date: '2026-02-01', zone: 'Asia/Jakarta', seasonId: 'ramadan-1447' }))
      .resolves.toEqual({});
  });
});
