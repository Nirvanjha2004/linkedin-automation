import { describe, it, expect } from 'vitest';
import { buildFunnelStages, buildDailyTimeSeries, type AnalyticsLeadRow } from '@/lib/analytics/metrics';

describe('lib/analytics/metrics', () => {
  const leads: AnalyticsLeadRow[] = [
    {
      status: 'pending',
      created_at: '2026-06-01T10:00:00Z',
    },
    {
      status: 'connection_sent',
      created_at: '2026-06-01T10:00:00Z',
      connection_sent_at: '2026-06-01T12:00:00Z',
    },
    {
      status: 'connected',
      created_at: '2026-06-01T10:00:00Z',
      connection_sent_at: '2026-06-01T12:00:00Z',
      connected_at: '2026-06-02T09:00:00Z',
    },
    {
      status: 'message_sent',
      created_at: '2026-06-01T10:00:00Z',
      connection_sent_at: '2026-06-01T12:00:00Z',
      connected_at: '2026-06-02T09:00:00Z',
      message_sent_at: '2026-06-02T11:00:00Z',
    },
    {
      status: 'replied',
      created_at: '2026-06-01T10:00:00Z',
      connection_sent_at: '2026-06-01T12:00:00Z',
      connected_at: '2026-06-02T09:00:00Z',
      message_sent_at: '2026-06-02T11:00:00Z',
      replied_at: '2026-06-03T15:00:00Z',
    },
  ];

  it('builds 5-stage funnel with accurate counts and conversion rates', () => {
    const funnel = buildFunnelStages(leads);

    expect(funnel.map((s) => [s.stage, s.count])).toEqual([
      ['Imported', 5],
      ['Invited', 4],
      ['Accepted', 3],
      ['Messaged', 2],
      ['Replied', 1],
    ]);

    expect(funnel[0].conversionFromPrev).toBe(100);
    expect(funnel[1].conversionFromPrev).toBe(80); // 4/5
    expect(funnel[2].conversionFromPrev).toBe(75); // 3/4
    expect(funnel[3].conversionFromPrev).toBe(67); // 2/3
    expect(funnel[4].conversionFromPrev).toBe(50); // 1/2
  });

  it('handles empty leads safely without NaN', () => {
    const funnel = buildFunnelStages([]);
    expect(funnel.every((s) => s.count === 0 && s.conversionFromPrev === 0)).toBe(true);
  });

  it('builds a contiguous daily time-series bucketed by UTC date', () => {
    const now = new Date('2026-06-03T20:00:00Z');
    const series = buildDailyTimeSeries(leads, 3, now);

    expect(series).toHaveLength(3);
    expect(series.map((d) => d.date)).toEqual(['2026-06-01', '2026-06-02', '2026-06-03']);

    expect(series[0]).toMatchObject({ date: '2026-06-01', invited: 4, accepted: 0, messaged: 0, replied: 0 });
    expect(series[1]).toMatchObject({ date: '2026-06-02', invited: 0, accepted: 3, messaged: 2, replied: 0 });
    expect(series[2]).toMatchObject({ date: '2026-06-03', invited: 0, accepted: 0, messaged: 0, replied: 1 });
  });
});
