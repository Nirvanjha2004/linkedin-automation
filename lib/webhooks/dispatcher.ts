import { createHmac, randomBytes, timingSafeEqual } from 'crypto';
import { loadUserAiContext } from '@/lib/ai/config';
import { enrichWebhookPayloadWithAi, shouldSendWebhookForEvent } from '@/lib/ai/webhooks';

export const WEBHOOK_EVENTS = [
  'lead.connected',
  'lead.replied',
  'lead.message_sent',
  'campaign.completed',
] as const;

export type WebhookEventType = (typeof WEBHOOK_EVENTS)[number];

export interface WebhookRecord {
  id: string;
  url: string;
  secret: string;
  events: string[];
  is_active: boolean;
  ai_enrich?: boolean | null;
  warm_only?: boolean | null;
}

/** Generates a random webhook signing secret prefixed with whsec_ */
export function generateWebhookSecret(): string {
  return `whsec_${randomBytes(24).toString('hex')}`;
}

/** Computes HMAC-SHA256 signature header value: "sha256=<hex>" */
export function signWebhookPayload(payload: string, secret: string): string {
  const digest = createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
  return `sha256=${digest}`;
}

/** Constant-time verification of a webhook signature */
export function verifyWebhookSignature(
  payload: string,
  secret: string,
  signature: string
): boolean {
  const expected = signWebhookPayload(payload, secret);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

const PRIVATE_IP_PATTERNS = [
  /^127\./,
  /^10\./,
  /^169\.254\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^0\./,
  /^\[?::1\]?$/,
];

/**
 * Validates that a webhook destination URL is well-formed and not an SSRF target.
 * Requires HTTPS in production; permits http://localhost in development/test.
 */
export function validateWebhookUrl(rawUrl: string): { valid: boolean; reason?: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, reason: 'Invalid URL format' };
  }

  const isProd = process.env.NODE_ENV === 'production';
  const host = parsed.hostname.toLowerCase();

  if (parsed.protocol !== 'https:') {
    if (isProd || parsed.protocol !== 'http:' || (host !== 'localhost' && host !== '127.0.0.1')) {
      return { valid: false, reason: 'Webhook URL must use HTTPS' };
    }
  }

  if (isProd) {
    if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
      return { valid: false, reason: 'Local/internal hostnames are not allowed' };
    }
    if (PRIVATE_IP_PATTERNS.some((re) => re.test(host))) {
      return { valid: false, reason: 'Private or link-local IP addresses are not allowed' };
    }
  }

  return { valid: true };
}

/**
 * Delivers a signed JSON payload to a single webhook endpoint with a 5s timeout.
 */
export async function deliverWebhook(
  url: string,
  secret: string,
  event: string,
  data: Record<string, unknown>
): Promise<{ ok: boolean; status: number }> {
  const body = JSON.stringify({
    event,
    timestamp: new Date().toISOString(),
    data,
  });

  const signature = signWebhookPayload(body, secret);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'OutreachIQ-Webhooks/1.0',
        'X-OutreachIQ-Event': event,
        'X-OutreachIQ-Signature': signature,
      },
      body,
      signal: AbortSignal.timeout(5000),
    });
    return { ok: res.ok, status: res.status };
  } catch {
    return { ok: false, status: 0 };
  }
}

/**
 * Best-effort fan-out of an outreach event to all active user webhooks subscribed to it.
 * Never throws so callers (worker, message-sync, check-connections) are never disrupted.
 */
export async function dispatchWebhookEvent(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  userId: string,
  event: WebhookEventType,
  data: Record<string, unknown>
): Promise<void> {
  try {
    let { data: hooks, error } = await supabase
      .from('webhooks')
      .select('id, url, secret, events, is_active, ai_enrich, warm_only')
      .eq('user_id', userId)
      .eq('is_active', true);

    if (error && (error as { code?: string }).code === '42703') {
      const fallback = await supabase
        .from('webhooks')
        .select('id, url, secret, events, is_active')
        .eq('user_id', userId)
        .eq('is_active', true);
      hooks = fallback.data;
      error = fallback.error;
    }

    if (error || !hooks?.length) return;

    const subscribed = (hooks as WebhookRecord[]).filter(
      (h) =>
        Array.isArray(h.events) &&
        h.events.includes(event) &&
        shouldSendWebhookForEvent(h, event, data)
    );
    if (!subscribed.length) return;

    const needsEnrich = subscribed.some((h) => h.ai_enrich !== false);
    let enrichedData = data;
    if (needsEnrich) {
      try {
        const aiCtx = await loadUserAiContext(supabase, userId);
        enrichedData = await enrichWebhookPayloadWithAi(event, data, aiCtx.runtimeConfig);
      } catch {
        enrichedData = data;
      }
    }

    await Promise.allSettled(
      subscribed.map(async (hook) => {
        const payload = hook.ai_enrich !== false ? enrichedData : data;
        const result = await deliverWebhook(hook.url, hook.secret, event, payload);
        await supabase
          .from('webhooks')
          .update({
            last_triggered_at: new Date().toISOString(),
            last_status_code: result.status,
          })
          .eq('id', hook.id);
      })
    );
  } catch {
    // Never break background jobs on webhook delivery failure
  }
}
