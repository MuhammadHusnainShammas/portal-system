import { z } from 'zod';
import { Types } from 'mongoose';

export const objectIdSchema = z.string().refine((val) => Types.ObjectId.isValid(val), {
  message: 'Invalid ObjectId format',
});

export const listConversationsQuerySchema = z.object({
  filter: z.enum(['ALL', 'PROJECTS', 'PROPOSALS']).optional().default('ALL'),
  search: z.string().trim().max(120).optional().default(''),
});

export const listMessagesQuerySchema = z.object({
  before: z.string().trim().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
});

export const sendMessageBodySchema = z.object({
  body: z.string().trim().max(4000, 'Message cannot exceed 4000 characters').optional().default(''),
});

export const markConversationReadSchema = z.object({
  lastReadMessageId: objectIdSchema.optional(),
});
