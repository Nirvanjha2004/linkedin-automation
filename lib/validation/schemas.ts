import { z } from 'zod';

const timeStringSchema = z.string().regex(/^\d{2}:\d{2}$/, 'Time must be in HH:MM format');

const scheduleSchema = z.object({
  time_windows: z.array(
    z.object({
      start_time: timeStringSchema,
      end_time: timeStringSchema,
    })
  ).min(1),
  days_of_week: z.array(z.number().int().min(0).max(6)).min(1),
  timezone: z.string().min(1).max(100),
});

const sequenceStepSchema = z.object({
  id: z.string().min(1).max(64),
  type: z.enum(['profile_view', 'connection_request', 'message', 'withdraw_invite']),
  delay_days: z.number().int().min(0).max(90),
  message: z.string().max(4000).optional(),
  ab_enabled: z.boolean().optional(),
  variant_b_message: z.string().max(4000).optional(),
}).refine(
  (s) => s.type !== 'connection_request' || !s.message || s.message.length <= 300,
  { message: 'Connection request note cannot exceed 300 characters' }
).refine(
  (s) => s.type !== 'connection_request' || !s.variant_b_message || s.variant_b_message.length <= 300,
  { message: 'Variant B connection request note cannot exceed 300 characters' }
);

const messageTemplatesSchema = z.object({
  connection_request: z.string().max(300, 'Connection note cannot exceed 300 characters').optional(),
  initial_message: z.string().max(4000).optional(),
  follow_up_1: z.string().max(4000).optional(),
  follow_up_2: z.string().max(4000).optional(),
  follow_up_delay_days: z.number().int().min(1).max(60).optional(),
  steps: z.array(sequenceStepSchema).max(12).optional(),
});

export const createCampaignSchema = z.object({
  name: z.string().trim().min(1, 'Campaign name is required').max(120),
  description: z.string().max(1000).optional().nullable(),
  linkedin_account_id: z.string().uuid().optional().nullable(),
  schedule: scheduleSchema.optional(),
  message_templates: messageTemplatesSchema.optional(),
  priority: z.number().int().min(1).max(10).optional(),
  daily_limit: z.number().int().min(1).max(100).optional(),
  total_limit: z.number().int().min(1).max(100000).optional().nullable(),
});

export const updateCampaignSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(1000).optional().nullable(),
  linkedin_account_id: z.string().uuid().optional().nullable(),
  schedule: scheduleSchema.optional(),
  message_templates: messageTemplatesSchema.optional(),
  priority: z.number().int().min(1).max(10).optional(),
  daily_limit: z.number().int().min(1).max(100).optional(),
  total_limit: z.number().int().min(1).max(100000).optional().nullable(),
  status: z.enum(['draft', 'active', 'paused', 'completed', 'archived']).optional(),
});

export const connectAccountSchema = z.object({
  li_at: z.string().trim().min(10, 'A valid li_at session cookie is required'),
});

export const sendMessageSchema = z.object({
  conversation_id: z.string().uuid('Valid conversation_id is required'),
  content_text: z.string().trim().max(8000).optional(),
  content_html: z.string().trim().max(16000).optional(),
}).refine(
  (d) => Boolean(d.content_text?.trim() || d.content_html?.trim()),
  { message: 'Message content is required' }
);

export const updateLeadSchema = z.object({
  notes: z.string().max(5000).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(50)).max(25).optional(),
}).refine(
  (d) => d.notes !== undefined || d.tags !== undefined,
  { message: 'At least one of notes or tags must be provided' }
);
