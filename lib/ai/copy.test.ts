import { describe, expect, it } from 'vitest';
import {
  evaluateCopyRiskHeuristic,
  generateAutoSpintaxWithAi,
  pickAbVariant,
  rewriteCopyWithAi,
} from './copy';

const noKeyConfig = { provider: null, apiKey: null, model: null };

describe('AI copywriting & A/B winner helpers', () => {
  it('flags salesy cliches, URLs, and 300-char overflows in connection notes', () => {
    const res = evaluateCopyRiskHeuristic(
      'I hope this finds you well! Check out https://example.com for synergy! ' + 'x'.repeat(260),
      'connection_request'
    );
    expect(res.level).toBe('high');
    expect(res.flags.some((f) => f.includes('300-character'))).toBe(true);
    expect(res.flags.some((f) => f.includes('URL'))).toBe(true);
  });

  it('rewrites drafts and keeps connection notes within 300 chars', async () => {
    const res = await rewriteCopyWithAi(
      'I hope this finds you well! Synergy opportunity at {{company}}!!!',
      { tone: 'direct', stepType: 'connection_request' },
      noKeyConfig
    );
    expect(res.rewritten.length).toBeLessThanOrEqual(300);
    expect(res.rewritten.toLowerCase()).not.toContain('synergy');
  });

  it('generates spintax without breaking {{variables}}', async () => {
    const res = await generateAutoSpintaxWithAi(
      'Hi {{first_name}}, would love to connect!',
      'connection_request',
      noKeyConfig
    );
    expect(res.spintax).toContain('{{first_name}}');
    expect(res.spintax).toContain('{Hi|Hey|Hello}');
    expect(res.variations_count).toBeGreaterThanOrEqual(3);
  });

  it('shifts 80% traffic to the winning A/B variant once sample threshold is reached', () => {
    const winnerPicked = pickAbVariant(
      { aSent: 20, aReplied: 2, bSent: 20, bReplied: 8, minSamplesPerVariant: 15 },
      () => 0.5
    );
    expect(winnerPicked).toBe('B');

    const explorePicked = pickAbVariant(
      { aSent: 20, aReplied: 2, bSent: 20, bReplied: 8, minSamplesPerVariant: 15 },
      () => 0.9
    );
    expect(explorePicked).toBe('A');
  });
});
