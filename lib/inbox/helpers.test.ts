import { describe, it, expect } from 'vitest';
import {
  filterConversations,
  toggleLeadStageTag,
  getLeadStage,
  formatReplySnippet,
  type InboxFilterableConversation,
} from '@/lib/inbox/helpers';

describe('lib/inbox/helpers', () => {
  const sample: InboxFilterableConversation[] = [
    {
      id: '1',
      unread_count: 2,
      last_message_preview: 'Sounds great, let us chat Tuesday!',
      lead: { id: 'l1', name: 'Alice Chen', tags: ['Interested', 'enterprise'] },
      account: { id: 'a1', name: 'Nirvan Jha' },
    },
    {
      id: '2',
      unread_count: 0,
      last_message_preview: 'Not looking right now, thanks.',
      lead: { id: 'l2', name: 'Bob Smith', tags: ['Not Interested'] },
      account: { id: 'a1', name: 'Nirvan Jha' },
    },
    {
      id: '3',
      unread_count: 1,
      last_message_preview: 'Can you share pricing?',
      lead: { id: 'l3', name: 'Carol Diaz', tags: [] },
      account: { id: 'a2', name: 'Alex Roe' },
    },
  ];

  it('filters conversations by search query across name, preview, and account', () => {
    expect(filterConversations(sample, { search: 'alice' }).map((c) => c.id)).toEqual(['1']);
    expect(filterConversations(sample, { search: 'pricing' }).map((c) => c.id)).toEqual(['3']);
    expect(filterConversations(sample, { search: 'alex roe' }).map((c) => c.id)).toEqual(['3']);
  });

  it('filters unread-only conversations', () => {
    expect(filterConversations(sample, { unreadOnly: true }).map((c) => c.id)).toEqual(['1', '3']);
  });

  it('filters by pipeline stage', () => {
    expect(filterConversations(sample, { stage: 'Interested' }).map((c) => c.id)).toEqual(['1']);
    expect(filterConversations(sample, { stage: 'Not Interested' }).map((c) => c.id)).toEqual(['2']);
  });

  it('switches pipeline stage tag while preserving custom non-stage tags', () => {
    const switched = toggleLeadStageTag(['Interested', 'enterprise'], 'Booked');
    expect(switched).toEqual(['enterprise', 'Booked']);

    // Clicking the active stage toggles it off
    const cleared = toggleLeadStageTag(switched, 'Booked');
    expect(cleared).toEqual(['enterprise']);
  });

  it('extracts current pipeline stage from lead tags', () => {
    expect(getLeadStage(['enterprise', 'Interested'])).toBe('Interested');
    expect(getLeadStage(['enterprise'])).toBeNull();
  });

  it('formats reply snippet with lead first name', () => {
    expect(formatReplySnippet('Hi {{first_name}}, here is my calendar!', 'Alice Chen')).toBe(
      'Hi Alice, here is my calendar!'
    );
    expect(formatReplySnippet('Hi {{first_name}}!', '')).toBe('Hi there!');
  });
});
