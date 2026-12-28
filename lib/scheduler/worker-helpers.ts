import type { LeadStatus } from '@/types';

const RETRY_ROLLBACK_STATUS_MAP: Record<string, LeadStatus> = {
  profile_view: 'pending',
  connection_request: 'pending',
  send_message: 'connected',
  send_followup_1: 'message_sent',
  send_followup_2: 'followup_1_sent',
  withdraw_invite: 'connection_sent',
};

/**
 * Returns the lead status to restore when a queued action fails and will be retried.
 * Prevents non-connection actions (messages/follow-ups) from rolling back to 'pending'.
 */
export function getRetryRollbackStatus(actionType: string): LeadStatus {
  return RETRY_ROLLBACK_STATUS_MAP[actionType] ?? 'pending';
}
