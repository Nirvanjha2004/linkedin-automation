import { describe, it, expect } from 'vitest';
import {
  normalizeSequenceSteps,
  stepsToMessageTemplates,
  getWithdrawInviteAfterDays,
  DEFAULT_SEQUENCE_STEPS,
} from '@/lib/scheduler/sequence';
import type { SequenceStep } from '@/types';

describe('lib/scheduler/sequence', () => {
  it('converts legacy flat message_templates into ordered SequenceSteps', () => {
    const steps = normalizeSequenceSteps({
      connection_request: 'Hi {{first_name}}!',
      initial_message: 'Thanks for connecting!',
      follow_up_1: 'Following up #1',
      follow_up_2: 'Following up #2',
      follow_up_delay_days: 4,
    });

    expect(steps.map((s) => s.type)).toEqual([
      'connection_request',
      'message',
      'message',
      'message',
    ]);
    expect(steps[0].message).toBe('Hi {{first_name}}!');
    expect(steps[1].message).toBe('Thanks for connecting!');
    expect(steps[2].delay_days).toBe(4);
    expect(steps[3].delay_days).toBe(4);
  });

  it('preserves explicit steps array when present', () => {
    const customSteps: SequenceStep[] = [
      { id: '1', type: 'profile_view', delay_days: 0 },
      { id: '2', type: 'connection_request', delay_days: 1, message: 'Hello!' },
      { id: '3', type: 'withdraw_invite', delay_days: 14 },
    ];
    const normalized = normalizeSequenceSteps({ steps: customSteps });
    expect(normalized).toEqual(customSteps);
  });

  it('serializes SequenceSteps into backward-compatible MessageTemplate', () => {
    const customSteps: SequenceStep[] = [
      { id: '1', type: 'profile_view', delay_days: 0 },
      { id: '2', type: 'connection_request', delay_days: 1, message: 'Connect note' },
      { id: '3', type: 'message', delay_days: 0, message: 'Initial DM' },
      { id: '4', type: 'message', delay_days: 5, message: 'Follow-up 1' },
      { id: '5', type: 'message', delay_days: 5, message: 'Follow-up 2' },
      { id: '6', type: 'withdraw_invite', delay_days: 21 },
    ];

    const templates = stepsToMessageTemplates(customSteps);
    expect(templates.steps).toEqual(customSteps);
    expect(templates.connection_request).toBe('Connect note');
    expect(templates.initial_message).toBe('Initial DM');
    expect(templates.follow_up_1).toBe('Follow-up 1');
    expect(templates.follow_up_2).toBe('Follow-up 2');
    expect(templates.follow_up_delay_days).toBe(5);
  });

  it('extracts withdraw_invite delay_days when configured', () => {
    expect(
      getWithdrawInviteAfterDays({
        steps: [
          { id: '1', type: 'connection_request', delay_days: 0 },
          { id: '2', type: 'withdraw_invite', delay_days: 14 },
        ],
      })
    ).toBe(14);

    expect(getWithdrawInviteAfterDays({ connection_request: 'Hi' })).toBeNull();
  });

  it('provides sensible default sequence steps', () => {
    expect(DEFAULT_SEQUENCE_STEPS.length).toBeGreaterThanOrEqual(2);
    expect(DEFAULT_SEQUENCE_STEPS.some((s) => s.type === 'connection_request')).toBe(true);
  });
});
