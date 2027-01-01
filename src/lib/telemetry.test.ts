import { beforeEach, describe, expect, it } from 'vitest';
import { trackClientEvent } from '@/lib/telemetry';

describe('telemetry buffer', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('retains only coarse event identifiers, including when migrating older events', () => {
    localStorage.setItem('myramadhanku_telemetry_buffer', JSON.stringify([{ message: 'synthetic-note' }]));
    trackClientEvent({
      level: 'error', type: 'boot_error', message: 'synthetic-note', stack: 'synthetic-note',
      timestamp: '2026-02-11T00:00:00.000Z', pathname: '/synthetic-note', userAgent: 'test-agent',
    });
    const raw = localStorage.getItem('myramadhanku_telemetry_buffer');
    expect(JSON.parse(raw)).toEqual([{ level: 'error', type: 'boot_error', timestamp: '2026-02-11T00:00:00.000Z' }]);
    expect(raw).not.toMatch(/synthetic-note|test-agent/);
  });
});
