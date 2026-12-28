/**
 * LinkedIn account safety & warm-up guards.
 * Protects connected accounts from LinkedIn restrictions by ramping daily invite caps
 * based on account age, enforcing a rolling weekly invite cap, and applying long
 * backoffs or automatic pauses on rate-limit / disconnect errors.
 */

export const WEEKLY_CONNECTION_LIMIT = 150;
export const MAX_SAFE_DAILY_CONNECTIONS = 50;
export const STUCK_JOB_TIMEOUT_MINUTES = 5;

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

/**
 * Returns the effective daily connection-request cap for an account,
 * applying a progressive warm-up ramp during the first 3 weeks after connecting.
 */
export function getEffectiveDailyLimit(
  accountCreatedAt: string | null | undefined,
  configuredLimit: number,
  now: Date = new Date()
): number {
  const safeConfigured = Math.max(1, Math.min(configuredLimit || MAX_SAFE_DAILY_CONNECTIONS, MAX_SAFE_DAILY_CONNECTIONS));

  if (!accountCreatedAt) return safeConfigured;
  const created = new Date(accountCreatedAt);
  if (Number.isNaN(created.getTime())) return safeConfigured;

  const ageDays = Math.max(0, (now.getTime() - created.getTime()) / (24 * 60 * 60 * 1000));

  let warmupCap: number;
  if (ageDays < 7) warmupCap = 15;
  else if (ageDays < 14) warmupCap = 25;
  else if (ageDays < 21) warmupCap = 40;
  else warmupCap = MAX_SAFE_DAILY_CONNECTIONS;

  return Math.min(safeConfigured, warmupCap);
}

/**
 * Computes retry backoff duration in milliseconds.
 * Rate-limited errors back off for 6 hours; other transient errors use exponential backoff.
 */
export function getBackoffDelayMs(errorCode: string, retryCount: number): number {
  if (errorCode === 'rate_limited') {
    return SIX_HOURS_MS;
  }
  return Math.pow(2, Math.max(1, retryCount)) * 60 * 1000;
}

/**
 * Returns true if the LinkedIn error indicates an expired/restricted session
 * that should automatically deactivate the account and pause its campaigns.
 */
export function shouldDeactivateAccount(errorCode: string): boolean {
  return errorCode === 'account_disconnected';
}
