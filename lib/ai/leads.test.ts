import { describe, expect, it } from 'vitest';
import { parseNaturalQueryHeuristic, researchLeadWithAi } from './leads';

const noKeyConfig = { provider: null, apiKey: null, model: null };

describe('AI lead research & natural language search', () => {
  it('scores senior ICP-matching leads higher and builds a personalized icebreaker', async () => {
    const res = await researchLeadWithAi(
      {
        first_name: 'Maya',
        company: 'LinearPay',
        title: 'CTO',
        headline: 'Building fintech payment rails for Series A startups',
      },
      { icpDescription: 'Series A fintech CTOs' },
      noKeyConfig
    );

    expect(res.icp_score).toBeGreaterThanOrEqual(80);
    expect(res.ai_icebreaker).toContain('LinearPay');
    expect(res.source).toBe('heuristic');
  });

  it('parses plain-English search queries into structured filters', () => {
    const parsed = parseNaturalQueryHeuristic("founders in London who haven't replied yet");
    expect(parsed.location).toBe('London');
    expect(parsed.excludeReplied).toBe(true);
    expect(parsed.search).toContain('founders');
  });

  it('extracts minimum ICP score thresholds', () => {
    const parsed = parseNaturalQueryHeuristic('connected leads score >= 80');
    expect(parsed.status).toBe('connected');
    expect(parsed.minIcpScore).toBe(80);
  });
});
