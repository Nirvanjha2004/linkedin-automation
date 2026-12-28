import { describe, it, expect } from 'vitest';
import { isWithinOperationalWindow, sortCampaignsByPriority } from '@/lib/scheduler/schedule';
import type { CampaignSchedule } from '@/types';

describe('lib/scheduler/schedule', () => {
  const weekdaySchedule: CampaignSchedule = {
    time_windows: [{ start_time: '09:00', end_time: '17:00' }],
    days_of_week: [1, 2, 3, 4, 5], // Mon-Fri
    timezone: 'UTC',
  };

  it('returns true when inside operational day and time window', () => {
    // Wednesday 2026-01-07 12:30 UTC
    const wedNoon = new Date('2026-01-07T12:30:00Z');
    expect(isWithinOperationalWindow(weekdaySchedule, wedNoon)).toBe(true);
  });

  it('returns false when outside time window on an operational day', () => {
    // Wednesday 2026-01-07 18:00 UTC
    const wedEvening = new Date('2026-01-07T18:00:00Z');
    expect(isWithinOperationalWindow(weekdaySchedule, wedEvening)).toBe(false);
  });

  it('returns false on a non-operational day (weekend)', () => {
    // Sunday 2026-01-04 12:00 UTC
    const sunNoon = new Date('2026-01-04T12:00:00Z');
    expect(isWithinOperationalWindow(weekdaySchedule, sunNoon)).toBe(false);
  });

  it('handles overnight time windows across midnight', () => {
    const overnight: CampaignSchedule = {
      time_windows: [{ start_time: '22:00', end_time: '02:00' }],
      days_of_week: [1, 2, 3, 4, 5],
      timezone: 'UTC',
    };
    expect(isWithinOperationalWindow(overnight, new Date('2026-01-07T23:30:00Z'))).toBe(true);
    expect(isWithinOperationalWindow(overnight, new Date('2026-01-07T01:15:00Z'))).toBe(true);
    expect(isWithinOperationalWindow(overnight, new Date('2026-01-07T12:00:00Z'))).toBe(false);
  });

  it('respects campaign timezone conversion', () => {
    const nySchedule: CampaignSchedule = {
      time_windows: [{ start_time: '09:00', end_time: '17:00' }],
      days_of_week: [1, 2, 3, 4, 5],
      timezone: 'America/New_York', // UTC-5 in Jan
    };
    // 15:00 UTC = 10:00 EST (inside window)
    expect(isWithinOperationalWindow(nySchedule, new Date('2026-01-07T15:00:00Z'))).toBe(true);
    // 13:00 UTC = 08:00 EST (before window)
    expect(isWithinOperationalWindow(nySchedule, new Date('2026-01-07T13:00:00Z'))).toBe(false);
  });

  it('sorts campaigns by priority descending', () => {
    const campaigns = [
      { id: 'low', priority: 1 },
      { id: 'high', priority: 10 },
      { id: 'mid', priority: 5 },
    ];
    expect(sortCampaignsByPriority(campaigns).map((c) => c.id)).toEqual(['high', 'mid', 'low']);
  });
});
