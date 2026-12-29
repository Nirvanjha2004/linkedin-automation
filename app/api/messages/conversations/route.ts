import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// GET /api/messages/conversations - list conversations with account/date filters
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const accountId = searchParams.get('account_id');
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.max(1, Math.min(50, parseInt(searchParams.get('limit') || '25', 10)));
    const offset = (page - 1) * limit;

    const baseSelect = `
      id,
      linkedin_account_id,
      lead_id,
      unread_count,
      last_message_at,
      updated_at,
      leads!inner(id, full_name, first_name, last_name, profile_pic_url, status, tags),
      linkedin_accounts!inner(id, name)
    `;

    const aiSelect = `
      id,
      linkedin_account_id,
      lead_id,
      unread_count,
      last_message_at,
      updated_at,
      ai_sentiment,
      ai_summary,
      ai_next_step,
      snoozed_until,
      snooze_reason,
      leads!inner(id, full_name, first_name, last_name, profile_pic_url, status, tags),
      linkedin_accounts!inner(id, name)
    `;

    const runListQuery = (selectCols: string) => {
      let q = supabase
        .from('conversations')
        .select(selectCols, { count: 'exact' })
        .eq('user_id', user.id)
        .order('last_message_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (accountId) q = q.eq('linkedin_account_id', accountId);
      if (from) {
        const fromDate = new Date(from);
        if (!Number.isNaN(fromDate.getTime())) q = q.gte('last_message_at', fromDate.toISOString());
      }
      if (to) {
        const toDate = new Date(`${to}T23:59:59.999Z`);
        if (!Number.isNaN(toDate.getTime())) q = q.lte('last_message_at', toDate.toISOString());
      }
      return q;
    };

    let { data: conversations, error, count } = await runListQuery(aiSelect);
    if (error && (error.code === '42703' || /ai_sentiment|snoozed_until/i.test(error.message))) {
      ({ data: conversations, error, count } = await runListQuery(baseSelect));
    }
    if (error) throw error;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const conversationRows = (conversations ?? []) as any[];
    const conversationIds = conversationRows.map((c: { id: string }) => c.id);

    const lastMessageMap = new Map<string, { content_text: string; sent_at: string }>();
    if (conversationIds.length) {
      const { data: messageRows } = await supabase
        .from('messages')
        .select('conversation_id, content_text, sent_at')
        .in('conversation_id', conversationIds)
        .order('sent_at', { ascending: false });

      for (const row of messageRows ?? []) {
        if (!lastMessageMap.has(row.conversation_id)) {
          lastMessageMap.set(row.conversation_id, {
            content_text: row.content_text,
            sent_at: row.sent_at,
          });
        }
      }
    }

    const result = conversationRows.map((conversation: any) => {
      const lead = Array.isArray(conversation.leads) ? conversation.leads[0] : conversation.leads;
      const account = Array.isArray(conversation.linkedin_accounts)
        ? conversation.linkedin_accounts[0]
        : conversation.linkedin_accounts;
      const lastMessage = lastMessageMap.get(conversation.id);
      const leadName = lead?.full_name || [lead?.first_name, lead?.last_name].filter(Boolean).join(' ') || 'Unknown lead';

      return {
        id: conversation.id,
        linkedin_account_id: conversation.linkedin_account_id,
        lead_id: conversation.lead_id,
        unread_count: conversation.unread_count,
        last_message_at: conversation.last_message_at,
        last_message_preview: lastMessage?.content_text ?? '',
        ai_sentiment: conversation.ai_sentiment ?? null,
        ai_summary: conversation.ai_summary ?? null,
        ai_next_step: conversation.ai_next_step ?? null,
        snoozed_until: conversation.snoozed_until ?? null,
        snooze_reason: conversation.snooze_reason ?? null,
        lead: {
          id: lead?.id,
          name: leadName,
          profile_pic_url: lead?.profile_pic_url,
          status: lead?.status,
          tags: Array.isArray(lead?.tags) ? lead.tags : [],
        },
        account: {
          id: account?.id,
          name: account?.name,
        },
      };
    });

    const total = count || 0;
    return NextResponse.json({
      conversations: result,
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    });
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
