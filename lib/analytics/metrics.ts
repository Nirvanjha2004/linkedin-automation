export interface AnalyticsLeadRow {
  status: string;
  created_at?: string | null;
  connection_sent_at?: string | null;
  connected_at?: string | null;
  message_sent_at?: string | null;
  replied_at?: string | null;
}

export interface FunnelStage {
  stage: 'Imported' | 'Invited' | 'Accepted' | 'Messaged' | 'Replied';
  count: number;
  conversionFromPrev: number; // 0-100 integer percentage
  percentOfTotal: number;     // 0-100 integer percentage
}

export interface DailySeriesPoint {
  date: string;  // YYYY-MM-DD
  label: string; // e.g. "Jun 1"
  invited: number;
  accepted: number;
  messaged: number;
  replied: number;
}

const INVITED_STATUSES = new Set([
  'connection_sent',
  'connected',
  'message_sent',
  'followup_1_sent',
  'followup_2_sent',
  'replied',
  'completed',
]);

const ACCEPTED_STATUSES = new Set([
  'connected',
  'message_sent',
  'followup_1_sent',
  'followup_2_sent',
  'replied',
  'completed',
]);

const MESSAGED_STATUSES = new Set([
  'message_sent',
  'followup_1_sent',
  'followup_2_sent',
  'replied',
  'completed',
]);

/**
 * Computes the 5-stage outreach funnel (Imported -> Invited -> Accepted -> Messaged -> Replied)
 * along with step-to-step conversion rates.
 */
export function buildFunnelStages(leads: AnalyticsLeadRow[]): FunnelStage[] {
  const imported = leads.length;
  let invited = 0;
  let accepted = 0;
  let messaged = 0;
  let replied = 0;

  for (const lead of leads) {
    if (lead.connection_sent_at || INVITED_STATUSES.has(lead.status)) invited++;
    if (lead.connected_at || ACCEPTED_STATUSES.has(lead.status)) accepted++;
    if (lead.message_sent_at || MESSAGED_STATUSES.has(lead.status)) messaged++;
    if (lead.replied_at || lead.status === 'replied') replied++;
  }

  const raw: Array<{ stage: FunnelStage['stage']; count: number }> = [
    { stage: 'Imported', count: imported },
    { stage: 'Invited', count: invited },
    { stage: 'Accepted', count: accepted },
    { stage: 'Messaged', count: messaged },
    { stage: 'Replied', count: replied },
  ];

  return raw.map((item, idx) => {
    const prevCount = idx === 0 ? item.count : raw[idx - 1].count;
    const conversionFromPrev =
      idx === 0
        ? item.count > 0 ? 100 : 0
        : prevCount > 0 ? Math.round((item.count / prevCount) * 100) : 0;
    const percentOfTotal = imported > 0 ? Math.round((item.count / imported) * 100) : 0;

    return {
      stage: item.stage,
      count: item.count,
      conversionFromPrev,
      percentOfTotal,
    };
  });
}

function toUtcDateKey(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

function formatShortLabel(dateKey: string): string {
  const d = new Date(`${dateKey}T00:00:00Z`);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

/**
 * Builds a contiguous daily time-series of outreach events over the last N days.
 */
export function buildDailyTimeSeries(
  leads: AnalyticsLeadRow[],
  days: number = 30,
  now: Date = new Date()
): DailySeriesPoint[] {
  const clampedDays = Math.max(1, Math.min(90, days));
  const buckets = new Map<string, DailySeriesPoint>();

  // Initialize contiguous date buckets ending today (UTC)
  const endUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  for (let offset = clampedDays - 1; offset >= 0; offset--) {
    const d = new Date(endUtc.getTime() - offset * 86_400_000);
    const key = d.toISOString().slice(0, 10);
    buckets.set(key, {
      date: key,
      label: formatShortLabel(key),
      invited: 0,
      accepted: 0,
      messaged: 0,
      replied: 0,
    });
  }

  for (const lead of leads) {
    const invKey = toUtcDateKey(lead.connection_sent_at);
    if (invKey && buckets.has(invKey)) buckets.get(invKey)!.invited++;

    const accKey = toUtcDateKey(lead.connected_at);
    if (accKey && buckets.has(accKey)) buckets.get(accKey)!.accepted++;

    const msgKey = toUtcDateKey(lead.message_sent_at);
    if (msgKey && buckets.has(msgKey)) buckets.get(msgKey)!.messaged++;

    const repKey = toUtcDateKey(lead.replied_at);
    if (repKey && buckets.has(repKey)) buckets.get(repKey)!.replied++;
  }

  return Array.from(buckets.values());
}
