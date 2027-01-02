import { expect, it } from 'vitest';
import { formatFor } from './format';

it('formats the selected zone and calendar date independently of language', () => {
  const time = new Date('2026-03-01T16:15:00Z');
  expect(formatFor('en').time(time, 'Asia/Jayapura')).toBe('01:15');
  expect(formatFor('id').date('2026-03-01')).toContain('Maret');
  expect(formatFor('en').date('2026-03-01')).toContain('March');
  expect(formatFor('en').activities(1)).toBe('1 activity');
  expect(formatFor('en').activities(2)).toBe('2 activities');
  expect(formatFor('id').activities(1000)).toBe('1.000 kegiatan');
  expect(formatFor('en').error({ code: 'quota' })).toContain('Copy your draft');
  expect(formatFor('id').error({ code: 'deletion-blocked' })).toContain('Akun belum dihapus');
  expect(formatFor('en').error({ code: 'deletion-blocked' })).toContain('Account not deleted');
  expect(formatFor('id').error({ code: 'session' })).toContain('akun yang sama');
});
