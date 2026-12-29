import { describe, expect, it } from 'vitest';
import { buildDigestHeuristic } from './analytics';

describe('AI campaign digest & coach helpers', () => {
  it('returns actionable coaching when no leads exist yet', () => {
    const digest = buildDigestHeuristic([], []);
    expect(digest.insights).toHaveLength(3);
    expect(digest.headline.toLowerCase()).toContain('first list');
  });

  it('calls out winning campaigns, low reply rates, and A/B test winners', () => {
    const digest = buildDigestHeuristic(
      [
        {
          id: 'c1',
          name: 'CTO Campaign',
          status: 'active',
          total_leads: 100,
          connected: 45,
          message_sent: 40,
          replied: 3,
          failed: 0,
        },
        {
          id: 'c2',
          name: 'Generic List',
          status: 'active',
          total_leads: 100,
          connected: 20,
          message_sent: 18,
          replied: 1,
          failed: 0,
        },
      ],
      [
        {
          campaign_id: 'c1',
          campaign_name: 'CTO Campaign',
          a_sent: 20,
          a_replied: 2,
          b_sent: 20,
          b_replied: 7,
          winner: 'B',
        },
      ],
      'Thursday'
    );

    expect(digest.insights).toHaveLength(3);
    expect(digest.insights.some((i) => i.title.includes('CTO Campaign'))).toBe(true);
    expect(digest.insights.some((i) => i.title.includes('Variant B'))).toBe(true);
  });
});
