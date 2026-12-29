import { describe, it, expect } from 'vitest';
import { enrichWebhookPayloadWithAi, shouldSendWebhookForEvent } from './webhooks';

describe('shouldSendWebhookForEvent', () => {
  it('allows all replies when warm_only is false', () => {
    expect(shouldSendWebhookForEvent({ warm_only: false }, 'lead.replied', { ai_sentiment: 'Not interested' })).toBe(true);
  });

  it('filters out Not interested and Wrong person when warm_only is true', () => {
    expect(shouldSendWebhookForEvent({ warm_only: true }, 'lead.replied', { ai_sentiment: 'Not interested' })).toBe(false);
    expect(shouldSendWebhookForEvent({ warm_only: true }, 'lead.replied', { ai_sentiment: 'Wrong person' })).toBe(false);
    expect(shouldSendWebhookForEvent({ warm_only: true }, 'lead.replied', { ai_sentiment: 'Hot lead' })).toBe(true);
    expect(shouldSendWebhookForEvent({ warm_only: true }, 'lead.replied', { ai_sentiment: 'Follow up' })).toBe(true);
  });

  it('does not filter non-reply events even when warm_only is true', () => {
    expect(shouldSendWebhookForEvent({ warm_only: true }, 'lead.connected', { ai_sentiment: 'Not interested' })).toBe(true);
  });
});

describe('enrichWebhookPayloadWithAi', () => {
  it('adds heuristic ai_summary and suggested_next_step when no LLM key is configured', async () => {
    const result = await enrichWebhookPayloadWithAi(
      'lead.replied',
      {
        full_name: 'Riya Sharma',
        company: 'FinStack',
        ai_sentiment: 'Hot lead',
        message_preview: 'Sounds interesting, can we talk Tuesday?',
      },
      { provider: 'auto', apiKey: null }
    );

    expect(result.ai_summary).toContain('Riya Sharma');
    expect(result.ai_summary).toContain('Hot lead');
    expect(result.suggested_next_step).toBe('Send calendar link immediately');
  });

  it('enriches lead.connected events cleanly', async () => {
    const result = await enrichWebhookPayloadWithAi(
      'lead.connected',
      { full_name: 'Arjun Mehta', company: 'ScaleOps' },
      { provider: 'auto', apiKey: null }
    );

    expect(result.ai_summary).toContain('Arjun Mehta');
    expect(typeof result.suggested_next_step).toBe('string');
  });
});
