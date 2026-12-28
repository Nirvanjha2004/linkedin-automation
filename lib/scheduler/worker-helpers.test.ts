import { describe, it, expect } from 'vitest';
import { getRetryRollbackStatus } from '@/lib/scheduler/worker-helpers';

describe('lib/scheduler/worker-helpers', () => {
  it('maps each action type back to its pre-processing lead status on retry', () => {
    expect(getRetryRollbackStatus('connection_request')).toBe('pending');
    expect(getRetryRollbackStatus('send_message')).toBe('connected');
    expect(getRetryRollbackStatus('send_followup_1')).toBe('message_sent');
    expect(getRetryRollbackStatus('send_followup_2')).toBe('followup_1_sent');
  });

  it('falls back to pending for unknown action types', () => {
    expect(getRetryRollbackStatus('unknown_action')).toBe('pending');
  });
});
