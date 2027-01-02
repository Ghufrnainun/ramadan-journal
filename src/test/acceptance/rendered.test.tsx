import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { VerifiedSchedule } from '@/components/dashboard/VerifiedSchedule';
import { Archive } from '@/components/journey/Archive';
import { createJourney } from '@/lib/journey';
import { createPrivateStore } from '@/lib/private';
import { reconcileSeason } from '@/lib/time';
import 'fake-indexeddb/auto';
import { VerifiedReader } from '@/components/VerifiedReader';
import { createScheduleService, defaultCityIndex, type ScheduleProfile } from '@/lib/time';
import { ARABIC_EDITION, createReaderService, type ReaderService } from '@/lib/reader';

function surface() {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const node = document.createElement('div');
  const root = createRoot(node);
  return { node, root, close() { act(() => root.unmount()); vi.unstubAllGlobals(); } };
}

it('renders saved times with a countdown only until the selected city changes', async () => {
  const { node, root, close } = surface();
  const city = defaultCityIndex.get('1642911')!;
  const profile: ScheduleProfile = { source: 'equran', cityId: city.id, zone: city.zone, province: 'Synthetic',
    district: 'Synthetic', evidence: 'test', revision: '1', cacheMaxAgeMs: 60_000 };
  const fixture = { code: 200, data: { provinsi: 'Synthetic', kabkota: 'Synthetic', bulan: 2, tahun: 2026,
    jadwal: [{ tanggal: 19, tanggal_lengkap: '2026-02-19', imsak: '04:10', subuh: '04:20', dzuhur: '12:00',
      ashar: '15:00', maghrib: '18:00', isya: '19:00' }] } };
  vi.useFakeTimers();
  let time = Date.parse('2026-02-19T04:00:00Z');
  const now = () => new Date(time);
  const fetch = vi.fn(async () => Response.json(fixture));
  const service = createScheduleService({ profiles: [profile], storage: localStorage, now, fetch });
  try {
    await service.load(city, '2026-02-19');
    fetch.mockRejectedValue(new TypeError('offline'));
    await act(async () => root.render(<VerifiedSchedule lang="id" city={city} service={service} now={now} />));
    expect(node.textContent).toContain('Data tersimpan');
    expect(node.textContent).toContain('Berikutnya · Zuhur · 60 menit');
    time += 60_000;
    await act(async () => vi.advanceTimersByTimeAsync(1000));
    expect(node.textContent).not.toContain('Data tersimpan');
    expect(node.textContent).not.toContain('12:00');
    expect(node.textContent).not.toContain('Berikutnya');
    expect(node.querySelector('button')).not.toBeNull();
    await act(async () => root.render(<VerifiedSchedule lang="en" city={defaultCityIndex.get('2643743')} service={service} now={now} />));
    expect(node.textContent).toContain('awaiting verification');
    expect(node.textContent).not.toContain('12:00');
    expect(node.textContent).not.toContain('Next');
  } finally { close(); vi.useRealTimers(); }
});

it('keeps the approved edition, footnotes, literal text and RTL metadata in both interface languages', async () => {
  const { node, root, close } = surface();
  const position = { surah: 2, ayah: 142, arabicEdition: ARABIC_EDITION,
    translationEdition: { id: 'indonesian_affairs', version: '1.2' } };
  const service: ReaderService = {
    ...createReaderService(),
    async loadPassage() {
      return { position, reference: { surah: 2, ayah: 142, global: 149, juz: 2 },
        arabic: { status: 'available', lang: 'ar', dir: 'rtl', text: 'Synthetic RTL', credit: 'Test',
          source: 'https://example.test/', revision: '1', saved: true },
        translation: { status: 'available', text: '<b>synthetic</b>', footnotes: '  note 1  ', edition: {
          ...position.translationEdition, title: 'Example edition', lang: 'id', publisher: 'Test', reviewedAt: '2026-01-01',
          credit: 'Sumber: QuranEnc.com', source: 'https://quranenc.com/', rights: 'online-free-unchanged-no-store',
        } },
      };
    },
  };
  try {
    for (const lang of ['id', 'en'] as const) {
      await act(async () => root.render(<VerifiedReader lang={lang} position={position} service={service} bookmarks={[position]}
        onPositionChange={vi.fn()} onBookmarkToggle={vi.fn()} />));
      expect(node.querySelector('[dir=rtl][lang=ar]')?.textContent).toBe('Synthetic RTL');
      expect(node.querySelector('[lang=id][dir=ltr]')?.textContent).toBe('<b>synthetic</b>  note 1  ');
      expect(node.querySelector('b')).toBeNull();
      expect(node.querySelector('a[href="https://quranenc.com/"]')?.textContent).toBe('Sumber: QuranEnc.com');
      expect(node.textContent).toContain('Example edition · Test · 1.2');
      expect(node.querySelector('li a[href="https://quranenc.com/"]')?.textContent).toBe('Sumber: QuranEnc.com');
    }
  } finally { close(); }
});

it('lists each archived season once and only calculates the latest revision', async () => {
  const { node, root, close } = surface();
  const journey = createJourney(createPrivateStore({ owner: { kind: 'guest' }, databaseName: crypto.randomUUID() }));
  const boundary = (day: string) => ({
    day, source: 'Fixture', reviewedAt: '2026-04-01T00:00:00Z', status: 'confirmed' as const,
  });
  const first = reconcileSeason(null, { id: 'id-1447', region: 'ID', revision: 1,
    start: boundary('2026-02-19'), end: boundary('2026-03-19') }, 'Fixture')!;
  const revised = reconcileSeason(first, { id: first.id, region: first.region, revision: 2,
    start: boundary(first.start), end: boundary('2026-03-20') }, 'Fixture')!;
  const recap = vi.spyOn(journey, 'recap').mockResolvedValue(null);
  try {
    await act(async () => root.render(<Archive lang="id" journey={journey} periods={[revised, first]}
      today="2026-03-21" history={[]} open={vi.fn()} />));
    expect(recap).toHaveBeenCalledWith(revised);
    expect(node.querySelectorAll('option')).toHaveLength(1);
  } finally { close(); }
});
