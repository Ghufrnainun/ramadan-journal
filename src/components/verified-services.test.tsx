import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { VerifiedReader } from './VerifiedReader';
import { VerifiedSchedule } from './dashboard/VerifiedSchedule';
import { ARABIC_EDITION, createReaderService, type PassageResult, type ReaderService, type ReadingPosition, type TranslationEdition } from '@/lib/reader';
import type { City, ScheduleResult, ScheduleService } from '@/lib/time';

let node: HTMLDivElement;
let root: Root | null;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  node = document.createElement('div');
  root = createRoot(node);
});
afterEach(() => {
  act(() => root?.unmount());
  vi.unstubAllGlobals();
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

const city: City = { id: '101', name: 'Test city', region: 'Test', country: 'ID', zone: 'Asia/Jakarta', latitude: -6, longitude: 108 };
const day = '2026-02-19';
const tomorrow = '2026-02-20';
const now = () => new Date(day + 'T14:00:00Z');

function schedule(date: string, revision: string): ScheduleResult {
  return { status: 'available', saved: false, schedule: {
    cityId: city.id, day: date, zone: city.zone, revision, source: 'equran', method: 'equran:shalat', fetchedAt: now().getTime(),
    events: {
      isya: { time: '19:43', instant: Date.parse(date + 'T12:43:00Z') },
    },
  } };
}

function renderSchedule(service: ScheduleService) {
  return act(async () => root?.render(<VerifiedSchedule lang="en" city={city} now={now} service={service} />));
}

const position: ReadingPosition = { surah: 2, ayah: 142, arabicEdition: ARABIC_EDITION };
const baseReader = createReaderService();
const callbacks = { onPositionChange: vi.fn(), onBookmarkToggle: vi.fn() };
const translation: TranslationEdition = {
  id: 'indonesian_affairs', version: '1.0.1', lang: 'id', title: 'Synthetic approved edition', publisher: 'Test',
  reviewedAt: day, credit: 'Sumber: QuranEnc.com', source: 'https://quranenc.com/', rights: 'online-free-unchanged-no-store',
};

function passage(ref: ReadingPosition, text: string): PassageResult {
  return { position: ref, reference: null,
    arabic: { status: 'available', text, lang: 'ar', dir: 'rtl', credit: 'Test', source: 'https://example.test/', revision: '1', saved: false },
    translation: { status: 'none' },
  };
}

function renderReader(service: ReaderService, reference = position) {
  return act(async () => root?.render(<VerifiedReader lang="en" position={reference} service={service} {...callbacks} />));
}

it('hides the old timetable and countdown immediately on a same-city service replacement', async () => {
  const first: ScheduleService = { load: async (_city, date) => schedule(date, 'first') };
  const pending = deferred<ScheduleResult>();
  const second: ScheduleService = { load: vi.fn(() => pending.promise) };

  await renderSchedule(first);
  expect(node).toHaveTextContent('19:43');
  expect(node).toHaveTextContent('Next');
  await renderSchedule(second);
  expect(node).toHaveTextContent('Checking the schedule');
  expect(node).not.toHaveTextContent('19:43');
  expect(node).not.toHaveTextContent('Next');
  expect(second.load).toHaveBeenCalledTimes(1);

  await act(async () => pending.resolve({ status: 'held', reason: 'profile-unapproved' }));
  expect(node).toHaveTextContent('awaiting verification');
  expect(node).not.toHaveTextContent('Checking the schedule');
});

it('forgets an old schedule error while the replacement loads and handles a rejected current request', async () => {
  const pending = deferred<ScheduleResult>();
  await renderSchedule({ load: async () => ({ status: 'unavailable', reason: 'request-failed' }) });
  expect(node).toHaveTextContent('The schedule is unavailable');

  await renderSchedule({ load: () => pending.promise });
  expect(node).toHaveTextContent('Checking the schedule');
  expect(node).not.toHaveTextContent('The schedule is unavailable');

  await act(async () => pending.reject(new Error('Synthetic provider failure')));
  expect(node).toHaveTextContent('The schedule is unavailable');
  expect(node).not.toHaveTextContent('Checking the schedule');
});

it('uses only the replacement service for tomorrow even if the old promise completes late', async () => {
  const earlier = deferred<ScheduleResult>();
  const later = deferred<ScheduleResult>();
  const first: ScheduleService = { load: vi.fn((_city, date: string) => date === tomorrow ? earlier.promise : Promise.resolve(schedule(date, 'same'))) };
  const second: ScheduleService = { load: vi.fn((_city, date: string) => date === tomorrow ? later.promise : Promise.resolve(schedule(date, 'same'))) };
  await renderSchedule(first);
  await renderSchedule(second);
  const signal = vi.mocked(first.load).mock.calls.find(([, date]) => date === tomorrow)?.[2];
  expect(signal?.aborted).toBe(true);
  await act(async () => earlier.resolve(schedule(tomorrow, 'same')));
  expect(node).not.toHaveTextContent('Next');
  await act(async () => later.resolve(schedule(tomorrow, 'same')));
  expect(node).toHaveTextContent('Next');
});

it('clears both reader text and catalogue when the service changes at the same position', async () => {
  const first: ReaderService = {
    ...baseReader, loadPassage: async () => passage(position, 'Synthetic earlier passage'),
    listEditions: async () => ({ status: 'available', editions: [translation] }),
  };
  const nextPassage = deferred<PassageResult>();
  const nextCatalogue = deferred<Awaited<ReturnType<ReaderService['listEditions']>>>();
  const second: ReaderService = { ...baseReader, loadPassage: () => nextPassage.promise, listEditions: () => nextCatalogue.promise };
  await renderReader(first);
  await act(async () => {
    const select = node.querySelector('select')!;
    select.value = 'id';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  expect(node).toHaveTextContent('Synthetic earlier passage');
  expect(node).toHaveTextContent(translation.title);

  await renderReader(second);
  expect(node).toHaveTextContent('Checking the passage');
  expect(node).not.toHaveTextContent('Synthetic earlier passage');
  expect(node).not.toHaveTextContent(translation.title);

  await act(async () => {
    nextPassage.resolve({ position, reference: null, arabic: { status: 'held', reason: 'edition-unapproved' }, translation: { status: 'none' } });
    nextCatalogue.resolve({ status: 'held', reason: 'edition-unapproved' });
  });
  expect(node).toHaveTextContent('held pending verification');
  expect(node).not.toHaveTextContent('Checking the passage');
});

it('ignores a late result after an edition change and does not revive it when returning to the first position', async () => {
  const first = deferred<PassageResult>();
  const second = deferred<PassageResult>();
  const third = deferred<PassageResult>();
  const other = { ...position, translationEdition: { id: translation.id, version: translation.version } };
  const service: ReaderService = {
    ...baseReader, loadPassage: vi.fn<ReaderService['loadPassage']>()
      .mockImplementationOnce(() => first.promise)
      .mockImplementationOnce(() => second.promise)
      .mockImplementationOnce(() => third.promise),
  };
  await renderReader(service);
  await act(async () => first.resolve(passage(position, 'Synthetic first passage')));
  expect(node).toHaveTextContent('Synthetic first passage');
  await renderReader(service, other);
  expect(node).toHaveTextContent('Checking the passage');
  expect(node).not.toHaveTextContent('Synthetic first passage');

  await renderReader(service);
  expect(node).toHaveTextContent('Checking the passage');
  expect(node).not.toHaveTextContent('Synthetic first passage');
  await act(async () => second.resolve(passage(other, 'Synthetic old edition')));
  expect(node).not.toHaveTextContent('Synthetic old edition');
  await act(async () => third.resolve(passage(position, 'Synthetic current passage')));
  expect(node).toHaveTextContent('Synthetic current passage');
});

it('shows a reader error for the current rejected request and aborts a later request on unmount', async () => {
  const old = deferred<PassageResult>();
  const current = deferred<PassageResult>();
  const third = deferred<PassageResult>();
  const loadPassage = vi.fn<ReaderService['loadPassage']>()
    .mockImplementationOnce(() => old.promise)
    .mockImplementationOnce(() => current.promise)
    .mockImplementationOnce(() => third.promise);
  const service: ReaderService = { ...baseReader, loadPassage };
  await renderReader(service);
  await renderReader(service, { ...position, ayah: 143 });
  expect(loadPassage.mock.calls[0]?.[1]?.aborted).toBe(true);
  await act(async () => old.resolve(passage(position, 'Synthetic late position')));
  expect(node).toHaveTextContent('Checking the passage');
  expect(node).not.toHaveTextContent('Synthetic late position');
  await act(async () => current.reject(new Error('Synthetic provider failure')));
  expect(node).toHaveTextContent('The text is unavailable');
  await renderReader(service, { ...position, ayah: 144 });
  await act(async () => root?.unmount());
  root = null;
  expect(loadPassage.mock.calls[2]?.[1]?.aborted).toBe(true);
  await act(async () => third.resolve(passage(position, 'Synthetic after unmount')));
  expect(node).toBeEmptyDOMElement();
});

it('aborts the active timetable request on unmount and ignores a later rejection', async () => {
  const pending = deferred<ScheduleResult>();
  const load = vi.fn<ScheduleService['load']>(() => pending.promise);
  await renderSchedule({ load });
  const signal = load.mock.calls[0]?.[2];
  expect(signal?.aborted).toBe(false);
  await act(async () => root?.unmount());
  root = null;
  expect(signal?.aborted).toBe(true);
  await act(async () => pending.reject(new Error('Synthetic failure after unmount')));
  expect(node).toBeEmptyDOMElement();
});
