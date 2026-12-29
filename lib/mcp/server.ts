import { createHash, randomBytes } from 'crypto';
import { z } from 'zod';
import { loadUserAiContext } from '@/lib/ai/config';
import { generateDraftRepliesWithAi } from '@/lib/ai/inbox';
import { researchLeadWithAi } from '@/lib/ai/leads';

export const MCP_TOOLS = [
  {
    name: 'list_campaigns',
    description: 'List all LinkedIn outreach campaigns with status, daily pacing, and totals.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'get_campaign_stats',
    description: 'Get lead funnel statistics for a specific campaign by ID.',
    inputSchema: {
      type: 'object',
      properties: { campaign_id: { type: 'string', description: 'UUID of the campaign' } },
      required: ['campaign_id'],
    },
  },
  {
    name: 'search_leads',
    description: 'Search LinkedIn leads by keyword, status, or minimum ICP score.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        status: { type: 'string' },
        min_icp_score: { type: 'number' },
        limit: { type: 'number' },
      },
    },
  },
  {
    name: 'list_unread_replies',
    description: 'List unread LinkedIn conversation replies with AI sentiment and snooze info.',
    inputSchema: {
      type: 'object',
      properties: { limit: { type: 'number' } },
    },
  },
  {
    name: 'draft_reply',
    description: 'Draft 2 reply options for a given conversation ID.',
    inputSchema: {
      type: 'object',
      properties: { conversation_id: { type: 'string' } },
      required: ['conversation_id'],
    },
  },
  {
    name: 'score_lead',
    description: 'Score a lead against your ICP and generate a personalized opening icebreaker.',
    inputSchema: {
      type: 'object',
      properties: { lead_id: { type: 'string' } },
      required: ['lead_id'],
    },
  },
] as const;

export function generateMcpApiKey(): { plaintext: string; prefix: string; hash: string } {
  const secret = randomBytes(24).toString('hex');
  const plaintext = `oiq_${secret}`;
  const prefix = `${plaintext.slice(0, 10)}…${plaintext.slice(-4)}`;
  return { plaintext, prefix, hash: hashMcpApiKey(plaintext) };
}

export function hashMcpApiKey(plaintext: string): string {
  return createHash('sha256').update(plaintext.trim(), 'utf8').digest('hex');
}

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

const jsonRpcSchema = z.object({
  jsonrpc: z.literal('2.0'),
  id: z.union([z.string(), z.number(), z.null()]).optional(),
  method: z.string().min(1),
  params: z.record(z.string(), z.unknown()).optional(),
});

export function parseJsonRpcRequest(body: unknown): JsonRpcRequest | null {
  const parsed = jsonRpcSchema.safeParse(body);
  return parsed.success ? (parsed.data as JsonRpcRequest) : null;
}

/**
 * Executes an authenticated MCP JSON-RPC 2.0 request against the user's OutreachIQ workspace.
 */
export async function handleMcpRpc(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  userId: string,
  req: JsonRpcRequest
) {
  const id = req.id ?? null;

  if (req.method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'outreachiq-mcp', version: '1.0.0' },
      },
    };
  }

  if (req.method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: { tools: MCP_TOOLS },
    };
  }

  if (req.method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} };
  }

  if (req.method !== 'tools/call') {
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${req.method}` },
    };
  }

  const toolName = String(req.params?.name ?? '');
  const args = (req.params?.arguments ?? {}) as Record<string, unknown>;

  try {
    let payload: unknown;

    if (toolName === 'list_campaigns') {
      const { data } = await supabase
        .from('campaigns')
        .select('id, name, status, daily_limit, actions_today, actions_total, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      payload = { campaigns: data ?? [] };
    } else if (toolName === 'get_campaign_stats') {
      const campaignId = String(args.campaign_id ?? '');
      const { data: camp } = await supabase
        .from('campaigns')
        .select('id, name, status, actions_today, daily_limit')
        .eq('id', campaignId)
        .eq('user_id', userId)
        .single();
      if (!camp) throw new Error('Campaign not found');

      const { data: leads } = await supabase
        .from('leads')
        .select('status')
        .eq('campaign_id', campaignId);
      const counts: Record<string, number> = { total_leads: (leads ?? []).length };
      for (const l of leads ?? []) {
        counts[l.status] = (counts[l.status] ?? 0) + 1;
      }
      payload = { campaign: camp, stats: counts };
    } else if (toolName === 'search_leads') {
      const limit = Math.min(50, Math.max(1, Number(args.limit ?? 15)));
      let q = supabase
        .from('leads')
        .select('id, full_name, company, title, location, status, icp_score, ai_icebreaker, campaigns!inner(user_id)')
        .eq('campaigns.user_id', userId)
        .limit(limit);
      if (typeof args.status === 'string' && args.status) q = q.eq('status', args.status);
      if (typeof args.min_icp_score === 'number') q = q.gte('icp_score', args.min_icp_score);
      if (typeof args.query === 'string' && args.query.trim()) {
        const safe = args.query.replace(/[%_,()]/g, ' ').trim();
        q = q.or(`full_name.ilike.%${safe}%,company.ilike.%${safe}%,title.ilike.%${safe}%`);
      }
      const { data } = await q;
      payload = { leads: data ?? [] };
    } else if (toolName === 'list_unread_replies') {
      const limit = Math.min(30, Math.max(1, Number(args.limit ?? 10)));
      const { data } = await supabase
        .from('conversations')
        .select('id, unread_count, last_message_at, ai_sentiment, ai_next_step, snoozed_until, leads(full_name, company, title)')
        .eq('user_id', userId)
        .gt('unread_count', 0)
        .order('last_message_at', { ascending: false })
        .limit(limit);
      payload = { unread_replies: data ?? [] };
    } else if (toolName === 'draft_reply') {
      const convId = String(args.conversation_id ?? '');
      const { data: conv } = await supabase
        .from('conversations')
        .select('id, leads(full_name, first_name)')
        .eq('id', convId)
        .eq('user_id', userId)
        .single();
      if (!conv) throw new Error('Conversation not found');
      const { data: msgs } = await supabase
        .from('messages')
        .select('direction, content_text')
        .eq('conversation_id', convId)
        .order('sent_at', { ascending: true })
        .limit(10);
      const leadRel = Array.isArray(conv.leads) ? conv.leads[0] : conv.leads;
      const aiCtx = await loadUserAiContext(supabase, userId);
      payload = await generateDraftRepliesWithAi(
        msgs ?? [],
        {
          leadName: leadRel?.full_name || leadRel?.first_name || 'there',
          offerContext: aiCtx.offerContext,
          tone: aiCtx.defaultTone,
        },
        aiCtx.runtimeConfig
      );
    } else if (toolName === 'score_lead') {
      const leadId = String(args.lead_id ?? '');
      const { data: lead } = await supabase
        .from('leads')
        .select('id, first_name, full_name, company, title, headline, location, campaigns!inner(user_id)')
        .eq('id', leadId)
        .eq('campaigns.user_id', userId)
        .single();
      if (!lead) throw new Error('Lead not found');
      const aiCtx = await loadUserAiContext(supabase, userId);
      payload = await researchLeadWithAi(
        lead,
        { icpDescription: aiCtx.icpDescription, offerContext: aiCtx.offerContext },
        aiCtx.runtimeConfig
      );
    } else {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32602, message: `Unknown tool: ${toolName}` },
      };
    }

    return {
      jsonrpc: '2.0',
      id,
      result: {
        content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
      },
    };
  } catch (err: unknown) {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        isError: true,
        content: [{ type: 'text', text: (err as Error).message }],
      },
    };
  }
}
