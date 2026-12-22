import { z } from 'zod';
import { FORUM_CATEGORIES, FORUM_FLAIRS } from '../../models/ForumPost.js';

export const createForumPostSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, 'Post title must be at least 3 characters')
      .max(180, 'Post title cannot exceed 180 characters'),
    body: z
      .string()
      .trim()
      .min(5, 'Post content must be at least 5 characters')
      .max(10000, 'Post content cannot exceed 10,000 characters'),
    category: z.enum(FORUM_CATEGORIES).optional().default('General'),
    flair: z.enum(FORUM_FLAIRS),
  })
  .strict();

export const updateForumPostSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, 'Post title must be at least 3 characters')
      .max(180, 'Post title cannot exceed 180 characters')
      .optional(),
    body: z
      .string()
      .trim()
      .min(5, 'Post content must be at least 5 characters')
      .max(10000, 'Post content cannot exceed 10,000 characters')
      .optional(),
    category: z.enum(FORUM_CATEGORIES).optional(),
    flair: z.enum(FORUM_FLAIRS).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const createForumReplySchema = z
  .object({
    body: z
      .string()
      .trim()
      .min(1, 'Reply cannot be empty')
      .max(5000, 'Reply cannot exceed 5,000 characters'),
    parentReplyId: z.string().trim().nullable().optional().default(null),
  })
  .strict();

export const updateForumReplySchema = z
  .object({
    body: z
      .string()
      .trim()
      .min(1, 'Reply cannot be empty')
      .max(5000, 'Reply cannot exceed 5,000 characters'),
  })
  .strict();

export const voteForumItemSchema = z
  .object({
    vote: z.enum(['up', 'down']),
  })
  .strict();

export type CreateForumPostInput = z.infer<typeof createForumPostSchema>;
export type UpdateForumPostInput = z.infer<typeof updateForumPostSchema>;
export type CreateForumReplyInput = z.infer<typeof createForumReplySchema>;
export type UpdateForumReplyInput = z.infer<typeof updateForumReplySchema>;
export type VoteForumItemInput = z.infer<typeof voteForumItemSchema>;
