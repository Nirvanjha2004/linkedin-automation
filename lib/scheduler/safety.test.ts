import { describe, it, expect } from 'vitest';
import {
  getEffectiveDailyLimit,
  getBackoffDelayMs,
  shouldDeactivateAccount,
  WEEKLY_CONNECTION_LIMIT,
} from '@/lib/scheduler/safety';

describe('lib/scheduler/safety', () => {
  const now = new Date('2026-06-01T12:00:00Z');

  it('ramps daily connection limits during warm-up weeks', () => {
    const day2 = new Date(now.getTime() - 2 * 86400_000).toISOString();
    const day10 = new Date(now.getTime() - 10 * 86400_000).toISOString();
    const day18 = new Date(now.getTime() - 18 * 86400_000).toISOString();
    const day40 = new Date(now.getTime() - 40 * 86400_000).toISOString();

    expect(getEffectiveDailyLimit(day2, 100, now)).toBe(15);
    expect(getEffectiveDailyLimit(day10, 100, now)).toBe(25);
    expect(getEffectiveDailyLimit(day18, 100, now)).toBe(40);
    expect(getEffectiveDailyLimit(day40, 100, now)).toBe(50);
  });

  it('respects a lower user-configured daily limit', () => {
    const day40 = new Date(now.getTime() - 40 * 86400_000).toISOString();
    expect(getEffectiveDailyLimit(day40, 10, now)).toBe(10);
  });

  it('uses 6-hour backoff for rate_limited errors and exponential backoff otherwise', () => {
    expect(getBackoffDelayMs('rate_limited', 1)).toBe(6 * 60 * 60 * 1000);
    expect(getBackoffDelayMs('network_error', 1)).toBe(2 * 60 * 1000);
    expect(getBackoffDelayMs('network_error', 2)).toBe(4 * 60 * 1000);
  });

  it('flags account deactivation only on account_disconnected', () => {
    expect(shouldDeactivateAccount('account_disconnected')).toBe(true);
    expect(shouldDeactivateAccount('rate_limited')).toBe(false);
    expect(shouldDeactivateAccount('network_error')).toBe(false);
  });

  it('defines a conservative weekly connection limit', () => {
    expect(WEEKLY_CONNECTION_LIMIT).toBe(150);
  });
});
