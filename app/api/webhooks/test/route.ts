import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { deliverWebhook } from '@/lib/webhooks/dispatcher';

const testSchema = z.object({ id: z.string().uuid() });

// POST /api/webhooks/test — sends a live test event to a configured webhook
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = testSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid webhook id is required' }, { status: 400 });
    }

    const { data: hook, error } = await supabase
      .from('webhooks')
      .select('id, url, secret')
      .eq('id', parsed.data.id)
      .eq('user_id', user.id)
      .single();

    if (error || !hook) {
      return NextResponse.json({ error: 'Webhook not found' }, { status: 404 });
    }

    const result = await deliverWebhook(hook.url, hook.secret, 'webhook.test', {
      message: 'Test event from OutreachIQ',
      user_id: user.id,
    });

    await supabase
      .from('webhooks')
      .update({
        last_triggered_at: new Date().toISOString(),
        last_status_code: result.status,
      })
      .eq('id', hook.id);

    return NextResponse.json({ delivered: result.ok, status: result.status });
  } catch (err: unknown) {
    console.error('[webhooks/test] Error:', err);
    return NextResponse.json({ error: 'Failed to send test webhook' }, { status: 500 });
  }
}
