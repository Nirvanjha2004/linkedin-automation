import { describe, expect, it } from 'vitest';
import {
  classifyReplyHeuristic,
  detectSnoozeReminder,
  generateDraftRepliesWithAi,
  summarizeConversationWithAi,
} from './inbox';

const noKeyConfig = { provider: null, apiKey: null, model: null };

describe('Inbox AI Co-Pilot helpers', () => {
  const fixedNow = new Date('2026-12-29T10:00:00.000Z');

  it('classifies warm, booked, referred, and not-interested replies accurately', () => {
    expect(classifyReplyHeuristic('Sounds good, Thursday works for a quick walkthrough!', fixedNow).sentiment).toBe('Interested');
    expect(classifyReplyHeuristic('Just booked a slot on your calendar.', fixedNow).sentiment).toBe('Booked');
    expect(classifyReplyHeuristic('Looping in our VP of Eng to discuss.', fixedNow).sentiment).toBe('Referred');
    expect(classifyReplyHeuristic('No thanks, please remove me.', fixedNow).sentiment).toBe('Not Interested');
  });

  it('detects auto-snooze reminders from future timing cues', () => {
    const q2 = detectSnoozeReminder('Busy with launch, reach back out in Q2!', fixedNow);
    expect(q2?.snoozed_until).toContain('2027-04');
    expect(q2?.snooze_reason).toContain('Q2');

    const nm = detectSnoozeReminder('Ping me next month please.', fixedNow);
    expect(nm?.snooze_reason).toContain('next month');
  });

  it('generates 2 human-reviewable draft replies and a 2-bullet thread recap', async () => {
    const thread = [
      { direction: 'outbound' as const, content_text: 'Hey Marcus, open to a quick chat?' },
      { direction: 'inbound' as const, content_text: 'Yes, send over more info and times.' },
    ];
    const drafts = await generateDraftRepliesWithAi(thread, { leadName: 'Marcus Chen' }, noKeyConfig);
    expect(drafts.drafts).toHaveLength(2);
    expect(drafts.drafts[0].body).toContain('Marcus');

    const recap = await summarizeConversationWithAi(thread, 'Marcus Chen', noKeyConfig);
    expect(recap.bullets).toHaveLength(2);
    expect(recap.next_step.length).toBeGreaterThan(5);
  });
});
