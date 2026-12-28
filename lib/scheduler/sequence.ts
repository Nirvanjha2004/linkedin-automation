import type { MessageTemplate, SequenceStep } from '@/types';

export const DEFAULT_SEQUENCE_STEPS: SequenceStep[] = [
  {
    id: 'step-connect',
    type: 'connection_request',
    delay_days: 0,
    message: '',
  },
  {
    id: 'step-initial',
    type: 'message',
    delay_days: 0,
    message: '',
  },
  {
    id: 'step-followup-1',
    type: 'message',
    delay_days: 3,
    message: '',
  },
];

export const SEQUENCE_PRESETS: Array<{
  name: string;
  description: string;
  steps: SequenceStep[];
}> = [
  {
    name: 'Warm Outreach',
    description: 'Profile view → Connect → Welcome DM → 2 Follow-ups',
    steps: [
      { id: 'preset-view', type: 'profile_view', delay_days: 0 },
      {
        id: 'preset-connect',
        type: 'connection_request',
        delay_days: 1,
        message: 'Hi {{first_name}}, saw your work at {{company}} and would love to connect!',
      },
      {
        id: 'preset-dm',
        type: 'message',
        delay_days: 0,
        message: 'Thanks for connecting, {{first_name}}! How are things going at {{company}}?',
      },
      {
        id: 'preset-fu1',
        type: 'message',
        delay_days: 3,
        message: 'Hi {{first_name}}, just floating this back to the top of your inbox.',
      },
      { id: 'preset-withdraw', type: 'withdraw_invite', delay_days: 14 },
    ],
  },
  {
    name: 'Direct Connect',
    description: 'Connection request → Initial DM → Follow-up',
    steps: [
      {
        id: 'direct-connect',
        type: 'connection_request',
        delay_days: 0,
        message: 'Hi {{first_name}}, would love to connect with fellow {{title}} leaders.',
      },
      {
        id: 'direct-dm',
        type: 'message',
        delay_days: 0,
        message: 'Appreciate the connection, {{first_name}}!',
      },
      {
        id: 'direct-fu1',
        type: 'message',
        delay_days: 4,
        message: 'Hey {{first_name}}, quick follow-up on my last note.',
      },
    ],
  },
];

/**
 * Normalizes a campaign's MessageTemplate (either new `steps` array or legacy flat fields)
 * into an ordered SequenceStep[] array.
 */
export function normalizeSequenceSteps(templates?: MessageTemplate | null): SequenceStep[] {
  if (templates?.steps && templates.steps.length > 0) {
    return templates.steps;
  }

  if (!templates) return DEFAULT_SEQUENCE_STEPS;

  const steps: SequenceStep[] = [];
  const delay = templates.follow_up_delay_days ?? 3;

  if (templates.connection_request !== undefined || !templates.initial_message) {
    steps.push({
      id: 'legacy-connect',
      type: 'connection_request',
      delay_days: 0,
      message: templates.connection_request ?? '',
    });
  }

  if (templates.initial_message) {
    steps.push({
      id: 'legacy-initial',
      type: 'message',
      delay_days: 0,
      message: templates.initial_message,
    });
  }

  if (templates.follow_up_1) {
    steps.push({
      id: 'legacy-fu1',
      type: 'message',
      delay_days: delay,
      message: templates.follow_up_1,
    });
  }

  if (templates.follow_up_2) {
    steps.push({
      id: 'legacy-fu2',
      type: 'message',
      delay_days: delay,
      message: templates.follow_up_2,
    });
  }

  return steps.length > 0 ? steps : DEFAULT_SEQUENCE_STEPS;
}

/**
 * Converts a SequenceStep[] array into a backward-compatible MessageTemplate
 * that stores both `steps` and legacy flat fields (`connection_request`, `initial_message`, etc.).
 */
export function stepsToMessageTemplates(steps: SequenceStep[]): MessageTemplate {
  const connectStep = steps.find((s) => s.type === 'connection_request');
  const messageSteps = steps.filter((s) => s.type === 'message');

  const initialMsg = messageSteps[0];
  const followUp1 = messageSteps[1];
  const followUp2 = messageSteps[2];

  return {
    steps,
    connection_request: connectStep?.message ?? '',
    initial_message: initialMsg?.message ?? '',
    follow_up_1: followUp1?.message ?? '',
    follow_up_2: followUp2?.message ?? '',
    follow_up_delay_days: followUp1?.delay_days ?? followUp2?.delay_days ?? 3,
  };
}

/**
 * Returns the configured delay in days for withdrawing unanswered connection requests,
 * or null if no withdraw_invite step is configured.
 */
export function getWithdrawInviteAfterDays(templates?: MessageTemplate | null): number | null {
  const withdrawStep = templates?.steps?.find((s) => s.type === 'withdraw_invite');
  if (!withdrawStep) return null;
  return Math.max(1, withdrawStep.delay_days || 14);
}
