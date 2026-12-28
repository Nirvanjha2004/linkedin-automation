import type { CampaignSchedule, TimeWindow } from '@/types';

function parseTimeToMinutes(timeStr: string): number {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return (hours || 0) * 60 + (minutes || 0);
}

function getCurrentMinutesInTimezone(timezone: string, now: Date): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: timezone,
  });
  const parts = formatter.formatToParts(now);
  const hours = parseInt(parts.find((p) => p.type === 'hour')?.value || '0', 10) % 24;
  const minutes = parseInt(parts.find((p) => p.type === 'minute')?.value || '0', 10);
  return hours * 60 + minutes;
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function getCurrentDayOfWeekInTimezone(timezone: string, now: Date): number {
  const weekday = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    timeZone: timezone,
  }).format(now);
  return WEEKDAY_MAP[weekday] ?? now.getUTCDay();
}

function isInTimeWindow(window: TimeWindow, currentMinutes: number): boolean {
  const startMinutes = parseTimeToMinutes(window.start_time);
  const endMinutes = parseTimeToMinutes(window.end_time);

  // Overnight window (e.g., 22:00 - 02:00)
  if (startMinutes > endMinutes) {
    return currentMinutes >= startMinutes || currentMinutes < endMinutes;
  }

  return currentMinutes >= startMinutes && currentMinutes < endMinutes;
}

/**
 * Checks whether a campaign is currently within its configured operational schedule.
 */
export function isWithinOperationalWindow(
  schedule?: CampaignSchedule | null,
  now: Date = new Date()
): boolean {
  if (!schedule) return true;
  if (!schedule.days_of_week?.length || !schedule.time_windows?.length) return false;

  const timezone = schedule.timezone || 'UTC';
  const currentDay = getCurrentDayOfWeekInTimezone(timezone, now);
  if (!schedule.days_of_week.includes(currentDay)) {
    return false;
  }

  const currentMinutes = getCurrentMinutesInTimezone(timezone, now);
  return schedule.time_windows.some((w) => isInTimeWindow(w, currentMinutes));
}

/**
 * Returns a new array of campaigns sorted by priority descending (higher runs first).
 */
export function sortCampaignsByPriority<T extends { priority?: number | null }>(campaigns: T[]): T[] {
  return [...campaigns].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
}
