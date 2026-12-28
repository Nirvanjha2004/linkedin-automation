import { describe, it, expect, afterEach } from 'vitest';
import {
  signWebhookPayload,
  verifyWebhookSignature,
  validateWebhookUrl,
  WEBHOOK_EVENTS,
} from '@/lib/webhooks/dispatcher';

describe('lib/webhooks/dispatcher', () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    (process.env as Record<string, string | undefined>).NODE_ENV = originalEnv;
  });

  it('signs and verifies HMAC-SHA256 webhook payloads', () => {
    const payload = JSON.stringify({ event: 'lead.replied', lead_id: '123' });
    const secret = 'whsec_test_secret_123';
    const sig = signWebhookPayload(payload, secret);

    expect(sig.startsWith('sha256=')).toBe(true);
    expect(verifyWebhookSignature(payload, secret, sig)).toBe(true);
    expect(verifyWebhookSignature(payload, 'wrong_secret', sig)).toBe(false);
    expect(verifyWebhookSignature(payload + 'x', secret, sig)).toBe(false);
  });

  it('validates safe HTTPS webhook URLs and blocks SSRF/metadata targets', () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';

    expect(validateWebhookUrl('https://hooks.zapier.com/hooks/catch/123/abc/').valid).toBe(true);
    expect(validateWebhookUrl('https://hook.us1.make.com/abcdef').valid).toBe(true);

    // Block non-HTTPS, localhost, and cloud metadata IPs in production
    expect(validateWebhookUrl('http://hooks.zapier.com/test').valid).toBe(false);
    expect(validateWebhookUrl('http://localhost:3000/hook').valid).toBe(false);
    expect(validateWebhookUrl('http://169.254.169.254/latest/meta-data/').valid).toBe(false);
    expect(validateWebhookUrl('https://127.0.0.1/admin').valid).toBe(false);
    expect(validateWebhookUrl('https://10.0.0.1/internal').valid).toBe(false);
    expect(validateWebhookUrl('not-a-url').valid).toBe(false);
  });

  it('exposes the supported CRM webhook events', () => {
    expect(WEBHOOK_EVENTS).toContain('lead.connected');
    expect(WEBHOOK_EVENTS).toContain('lead.replied');
    expect(WEBHOOK_EVENTS).toContain('lead.message_sent');
  });
});
