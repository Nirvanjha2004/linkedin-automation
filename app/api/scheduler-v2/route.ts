import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { isValidCronRequest, cronUnauthorized } from '@/lib/cron-auth';
import { isWithinOperationalWindow, sortCampaignsByPriority } from '@/lib/scheduler/schedule';
import { getEffectiveDailyLimit, WEEKLY_CONNECTION_LIMIT } from '@/lib/scheduler/safety';
import { getWithdrawInviteAfterDays } from '@/lib/scheduler/sequence';
import type { CampaignSchedule, MessageTemplate } from '@/types';

const MIN_DELAY_MS = 30 * 1000;
const MAX_DELAY_MS = 90 * 1000;

/**
 * LinkedIn's rolling daily connection-request limit per account.
 * Accounts can be restricted if this is exceeded — keep it conservative.
 */
const DEFAULT_DAILY_CONNECTION_LIMIT = 100;

function randomDelayMs(): number {
  return Math.floor(Math.random() * (MAX_DELAY_MS - MIN_DELAY_MS + 1)) + MIN_DELAY_MS;
}

/** Returns ISO timestamp for N days ago */
function daysAgo(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

/** Returns ISO timestamp for the start of today (midnight UTC) */
function startOfTodayUTC(): string {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  ).toISOString();
}

type Campaign = {
  id: string;
  linkedin_account_id: string;
  schedule?: CampaignSchedule | null;
  priority?: number | null;
  message_templates: MessageTemplate;
  daily_limit: number;
  actions_today: number;
};

type QueueAction = {
  type: string;
  leadId: string;
  campaignId: string;
  payload: Record<string, unknown>;
  fromStatus: string;
};

/**
 * POST /api/scheduler-v2
 *
 * Runs every 3 minutes. Per account, picks ONE action to queue — in priority order:
 *  1. pending lead         → connection_request
 *  2. connected lead       → send_message      (initial message, immediate)
 *  3. message_sent lead    → send_followup_1   (after follow_up_delay_days)
 *  4. followup_1_sent lead → send_followup_2   (after follow_up_delay_days)
 */
export async function POST(request: NextRequest) {
  if (!isValidCronRequest(request)) return cronUnauthorized();
  const supabase = createAdminClient();

  try {
    // 1. Get all active LinkedIn accounts
    const { data: accounts, error: accountsError } = await supabase
      .from('linkedin_accounts')
      .select('id, is_active, created_at')
      .eq('is_active', true);

    if (accountsError) throw accountsError;
    if (!accounts?.length) {
      return NextResponse.json({ message: 'No active accounts', queued: 0 });
    }

    // 2. Fetch all active campaigns for those accounts
    const accountIds = accounts.map((a) => a.id);
    const { data: campaigns, error: campaignsError } = await supabase
      .from('campaigns')
      .select('id, linkedin_account_id, schedule, priority, message_templates, daily_limit, actions_today')
      .eq('status', 'active')
      .in('linkedin_account_id', accountIds);

    if (campaignsError) throw campaignsError;
    if (!campaigns?.length) {
      return NextResponse.json({ message: 'No active campaigns', queued: 0 });
    }

    // Group campaigns by account
    const campaignsByAccount = new Map<string, Campaign[]>();
    for (const c of campaigns) {
      if (!c.linkedin_account_id) continue;
      if (!campaignsByAccount.has(c.linkedin_account_id)) {
        campaignsByAccount.set(c.linkedin_account_id, []);
      }
      campaignsByAccount.get(c.linkedin_account_id)!.push(c as Campaign);
    }

    const currentTime = new Date();
    let totalQueued = 0;
    const results: { accountId: string; status: string; action?: string; reason?: string }[] = [];

    for (const account of accounts) {
      const allAccountCampaigns = campaignsByAccount.get(account.id);
      if (!allAccountCampaigns?.length) continue;

      // Enforce configured operational schedule windows & sort by priority (highest first)
      const accountCampaigns = sortCampaignsByPriority(
        allAccountCampaigns.filter((c) => isWithinOperationalWindow(c.schedule, currentTime))
      );
      if (!accountCampaigns.length) {
        results.push({ accountId: account.id, status: 'skipped', reason: 'outside_schedule_window' });
        continue;
      }

      try {
        // 3. Enforce per-account cooldown (30–90s between actions)
        const { data: lastAction } = await supabase
          .from('action_queue')
          .select('executed_at')
          .eq('account_id', account.id)
          .eq('status', 'completed')
          .order('executed_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        const lastSentTime = lastAction?.executed_at ? new Date(lastAction.executed_at) : new Date(0);
        const nextAllowedTime = new Date(lastSentTime.getTime() + randomDelayMs());

        if (currentTime < nextAllowedTime) {
          results.push({ accountId: account.id, status: 'skipped', reason: 'cooldown' });
          continue;
        }

        // 4. Skip if already something queued/processing for this account
        const { count: pendingCount } = await supabase
          .from('action_queue')
          .select('id', { count: 'exact', head: true })
          .eq('account_id', account.id)
          .in('status', ['queued', 'processing']);

        if ((pendingCount ?? 0) > 0) {
          results.push({ accountId: account.id, status: 'skipped', reason: 'already_queued' });
          continue;
        }

        const campaignIds = accountCampaigns.map((c) => c.id);

        // 5. Count connection_request actions completed today AND over the rolling 7 days
        const todayStart = startOfTodayUTC();
        const weekStart = daysAgo(7);
        const [{ count: connectionsSentToday }, { count: connectionsSentThisWeek }] = await Promise.all([
          supabase
            .from('action_queue')
            .select('id', { count: 'exact', head: true })
            .eq('account_id', account.id)
            .eq('type', 'connection_request')
            .eq('status', 'completed')
            .gte('executed_at', todayStart),
          supabase
            .from('action_queue')
            .select('id', { count: 'exact', head: true })
            .eq('account_id', account.id)
            .eq('type', 'connection_request')
            .eq('status', 'completed')
            .gte('executed_at', weekStart),
        ]);

        // Daily limit = highest valid daily_limit across the account's active campaigns,
        // further bounded by account warm-up safety ramp.
        const maxCampaignLimit = accountCampaigns.reduce((max, c) => {
          const campaignLimit =
            typeof c.daily_limit === 'number' && c.daily_limit > 0
              ? c.daily_limit
              : 0;
          return Math.max(max, campaignLimit);
        }, 0);
        const configuredLimit = maxCampaignLimit > 0 ? maxCampaignLimit : DEFAULT_DAILY_CONNECTION_LIMIT;
        const dailyLimit = getEffectiveDailyLimit(account.created_at, configuredLimit, currentTime);

        const dailyLimitReached =
          (connectionsSentToday ?? 0) >= dailyLimit ||
          (connectionsSentThisWeek ?? 0) >= WEEKLY_CONNECTION_LIMIT;

        // 6. Find the highest-priority action to queue
        const action = await findNextAction(
          supabase,
          account,
          accountCampaigns,
          campaignIds,
          dailyLimitReached,
        );

        if (!action) {
          const reason = dailyLimitReached ? `daily_limit_reached (${connectionsSentToday ?? 0}/${dailyLimit})` : 'nothing_to_do';
          results.push({ accountId: account.id, status: 'skipped', reason });
          continue;
        }

        // 7. Atomically claim the lead (prevents double-queuing on concurrent runs)
        const { error: claimError } = await supabase
          .from('leads')
          .update({ status: 'processing' })
          .eq('id', action.leadId)
          .eq('status', action.fromStatus);

        if (claimError) {
          results.push({ accountId: account.id, status: 'error', reason: claimError.message });
          continue;
        }

        // 8. Insert into action_queue
        const { error: queueError } = await supabase
          .from('action_queue')
          .insert({
            account_id: account.id,
            lead_id: action.leadId,
            campaign_id: action.campaignId,
            type: action.type,
            execute_at: currentTime.toISOString(),
            status: 'queued',
            payload: action.payload,
          });

        if (queueError) {
          // Rollback lead claim on queue insert failure
          await supabase.from('leads').update({ status: action.fromStatus }).eq('id', action.leadId);
          results.push({ accountId: account.id, status: 'error', reason: queueError.message });
          continue;
        }

        totalQueued++;
        results.push({ accountId: account.id, status: 'queued', action: action.type });

      } catch (err: unknown) {
        results.push({ accountId: account.id, status: 'error', reason: (err as Error).message });
      }
    }

    return NextResponse.json({
      success: true,
      accounts_checked: accounts.length,
      actions_queued: totalQueued,
      results,
      timestamp: currentTime.toISOString(),
    });
  } catch (err: unknown) {
    const error = err as Error;
    console.error('Scheduler-v2 error:', error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

/**
 * Finds the highest-priority action for an account.
 * Priority: connection_request > send_message > send_followup_1 > send_followup_2
 *
 * @param dailyLimitReached - When true, Priority 1 (connection_request) is
 *   skipped entirely so the scheduler can still process messages/followups
 *   even after the daily connection cap is hit.
 */
async function findNextAction(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  account: { id: string },
  campaigns: Campaign[],
  campaignIds: string[],
  dailyLimitReached: boolean,
): Promise<QueueAction | null> {

  // ── Priority 1: pending → connection_request ──────────────────────────────
  // Skipped when the account has already hit its daily connection-request cap.
  // Iterates campaigns in priority order so higher-priority campaigns run first.
  if (!dailyLimitReached) {
    for (const campaign of campaigns) {
      const { data: pendingLead } = await supabase
        .from('leads')
        .select('id, linkedin_url, campaign_id, first_name, last_name, full_name, company, title, email, custom_fields')
        .eq('campaign_id', campaign.id)
        .eq('status', 'pending')
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (pendingLead) {
        const connectStep = campaign.message_templates?.steps?.find((s) => s.type === 'connection_request');
        return {
          type: 'connection_request',
          leadId: pendingLead.id,
          campaignId: pendingLead.campaign_id,
          fromStatus: 'pending',
          payload: {
            linkedin_url: pendingLead.linkedin_url,
            message: campaign.message_templates?.connection_request ?? null,
            variant_b_message: connectStep?.ab_enabled && connectStep?.variant_b_message ? connectStep.variant_b_message : null,
            lead: {
              first_name: pendingLead.first_name,
              last_name: pendingLead.last_name,
              full_name: pendingLead.full_name,
              company: pendingLead.company,
              title: pendingLead.title,
              email: pendingLead.email,
              custom_fields: pendingLead.custom_fields,
            },
          },
        };
      }
    }
  }

  // ── Priority 2: connected → send_message (initial message, immediate) ─────
  for (const campaign of campaigns) {
    if (!campaign.message_templates?.initial_message) continue;

    const { data: lead } = await supabase
      .from('leads')
      .select('id, linkedin_url, campaign_id, provider_id, first_name, last_name, full_name, company, title, email, custom_fields')
      .eq('campaign_id', campaign.id)
      .eq('status', 'connected')
      .order('connected_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (lead) {
      const msgSteps = campaign.message_templates?.steps?.filter((s) => s.type === 'message') ?? [];
      const firstMsgStep = msgSteps[0];
      return {
        type: 'send_message',
        leadId: lead.id,
        campaignId: lead.campaign_id,
        fromStatus: 'connected',
        payload: {
          linkedin_url: lead.linkedin_url,
          provider_id: lead.provider_id ?? undefined,
          template: campaign.message_templates.initial_message,
          variant_b_message: firstMsgStep?.ab_enabled && firstMsgStep?.variant_b_message ? firstMsgStep.variant_b_message : null,
          lead: { first_name: lead.first_name, last_name: lead.last_name, full_name: lead.full_name, company: lead.company, title: lead.title, email: lead.email, custom_fields: lead.custom_fields },
        },
      };
    }
  }

  // ── Priority 3: message_sent → send_followup_1 (after delay) ─────────────
  for (const campaign of campaigns) {
    if (!campaign.message_templates?.follow_up_1) continue;
    const cutoff = daysAgo(campaign.message_templates?.follow_up_delay_days ?? 3);

    const { data: lead } = await supabase
      .from('leads')
      .select('id, linkedin_url, campaign_id, provider_id, first_name, last_name, full_name, company, title, email, custom_fields')
      .eq('campaign_id', campaign.id)
      .eq('status', 'message_sent')
      .lt('message_sent_at', cutoff)
      .order('message_sent_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (lead) {
      return {
        type: 'send_followup_1',
        leadId: lead.id,
        campaignId: lead.campaign_id,
        fromStatus: 'message_sent',
        payload: {
          linkedin_url: lead.linkedin_url,
          provider_id: lead.provider_id ?? undefined,
          template: campaign.message_templates.follow_up_1,
          lead: { first_name: lead.first_name, last_name: lead.last_name, full_name: lead.full_name, company: lead.company, title: lead.title, email: lead.email, custom_fields: lead.custom_fields },
        },
      };
    }
  }

  // ── Priority 4: followup_1_sent → send_followup_2 (after delay) ──────────
  for (const campaign of campaigns) {
    if (!campaign.message_templates?.follow_up_2) continue;
    const cutoff = daysAgo(campaign.message_templates?.follow_up_delay_days ?? 3);

    const { data: lead } = await supabase
      .from('leads')
      .select('id, linkedin_url, campaign_id, provider_id, first_name, last_name, full_name, company, title, email, custom_fields')
      .eq('campaign_id', campaign.id)
      .eq('status', 'followup_1_sent')
      .lt('follow_up_1_sent_at', cutoff)
      .order('follow_up_1_sent_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (lead) {
      return {
        type: 'send_followup_2',
        leadId: lead.id,
        campaignId: lead.campaign_id,
        fromStatus: 'followup_1_sent',
        payload: {
          linkedin_url: lead.linkedin_url,
          provider_id: lead.provider_id ?? undefined,
          template: campaign.message_templates.follow_up_2,
          lead: { first_name: lead.first_name, last_name: lead.last_name, full_name: lead.full_name, company: lead.company, title: lead.title, email: lead.email, custom_fields: lead.custom_fields },
        },
      };
    }
  }

  // ── Priority 5: stale connection_sent → withdraw_invite ──────────────────
  for (const campaign of campaigns) {
    const withdrawDays = getWithdrawInviteAfterDays(campaign.message_templates);
    if (!withdrawDays) continue;
    const cutoff = daysAgo(withdrawDays);

    const { data: lead } = await supabase
      .from('leads')
      .select('id, linkedin_url, campaign_id, provider_id')
      .eq('campaign_id', campaign.id)
      .eq('status', 'connection_sent')
      .not('provider_id', 'is', null)
      .lt('connection_sent_at', cutoff)
      .order('connection_sent_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (lead) {
      return {
        type: 'withdraw_invite',
        leadId: lead.id,
        campaignId: lead.campaign_id,
        fromStatus: 'connection_sent',
        payload: {
          linkedin_url: lead.linkedin_url,
          provider_id: lead.provider_id,
        },
      };
    }
  }

  return null;
}

// Vercel Cron Jobs send GET requests — delegate to the POST handler
export async function GET(request: NextRequest) {
  return POST(request);
}