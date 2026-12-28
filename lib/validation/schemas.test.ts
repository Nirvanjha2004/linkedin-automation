import { describe, it, expect } from 'vitest';
import {
  createCampaignSchema,
  updateCampaignSchema,
  connectAccountSchema,
  sendMessageSchema,
  updateLeadSchema,
} from '@/lib/validation/schemas';

describe('lib/validation/schemas', () => {
  it('validates createCampaignSchema and rejects invalid limits or long notes', () => {
    expect(
      createCampaignSchema.safeParse({
        name: 'Founders Q1',
        daily_limit: 30,
        priority: 5,
        message_templates: { connection_request: 'Hi {{first_name}}!' },
      }).success
    ).toBe(true);

    expect(createCampaignSchema.safeParse({ name: '' }).success).toBe(false);
    expect(
      createCampaignSchema.safeParse({
        name: 'Too high',
        daily_limit: 500,
      }).success
    ).toBe(false);
    expect(
      createCampaignSchema.safeParse({
        name: 'Note too long',
        message_templates: { connection_request: 'x'.repeat(301) },
      }).success
    ).toBe(false);
  });

  it('validates updateCampaignSchema strips disallowed fields like user_id', () => {
    const parsed = updateCampaignSchema.parse({
      name: 'Updated',
      status: 'active',
      user_id: 'attacker-id',
    } as Record<string, unknown>);
    expect(parsed).toEqual({ name: 'Updated', status: 'active' });
    expect('user_id' in parsed).toBe(false);
  });

  it('validates connectAccountSchema', () => {
    expect(connectAccountSchema.safeParse({ li_at: 'AQEDAUSxi...' }).success).toBe(true);
    expect(connectAccountSchema.safeParse({ li_at: '   ' }).success).toBe(false);
  });

  it('validates sendMessageSchema', () => {
    expect(
      sendMessageSchema.safeParse({
        conversation_id: '550e8400-e29b-41d4-a716-446655440000',
        content_text: 'Hello!',
      }).success
    ).toBe(true);
    expect(
      sendMessageSchema.safeParse({
        conversation_id: 'not-a-uuid',
        content_text: '',
      }).success
    ).toBe(false);
  });

  it('validates updateLeadSchema', () => {
    expect(updateLeadSchema.safeParse({ notes: 'Interested', tags: ['hot'] }).success).toBe(true);
    expect(updateLeadSchema.safeParse({}).success).toBe(false);
  });
});
