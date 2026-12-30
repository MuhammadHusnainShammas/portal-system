import { z } from 'zod';
import { WorkspaceStatus } from '../../models/ProjectWorkspace.js';
import { MilestoneStatus } from '../../models/Milestone.js';
import { MeetingStatus } from '../../models/Meeting.js';

export const fypPhaseSchema = z.enum(['FYP_1', 'FYP_2']);

export const updateWorkspaceStatusSchema = z.object({
  status: z.nativeEnum(WorkspaceStatus),
});

export const updateWorkspacePhaseSchema = z.object({
  phase: fypPhaseSchema,
});

export const createMilestoneTemplateSchema = z.object({
  phase: fypPhaseSchema.optional().default('FYP_1'),
  title: z.string().trim().min(2, 'Milestone title must be at least 2 characters').max(180),
  description: z.string().trim().max(1000).optional().default(''),
  submitTo: z.string().trim().max(180).optional().default(''),
  templateRef: z.string().trim().max(120).optional().default(''),
  dueDate: z.string().or(z.date()).transform((val) => new Date(val)),
  order: z.number().int().min(1).optional(),
  isActive: z.boolean().optional().default(true),
});

export const updateMilestoneTemplateSchema = createMilestoneTemplateSchema.partial();

export const reorderMilestoneTemplatesSchema = z.object({
  orderedIds: z.array(z.string().trim().min(1)).min(1, 'At least one milestone ID is required'),
  phase: fypPhaseSchema.optional(),
});

export const toggleWorkspaceMilestoneSchema = z.object({
  completed: z.boolean(),
  completedAt: z
    .string()
    .or(z.date())
    .nullable()
    .optional()
    .transform((val) => (val ? new Date(val) : undefined)),
});

export const createBoardTaskSchema = z.object({
  title: z.string().trim().min(2, 'Task title must be at least 2 characters').max(200),
  description: z.string().trim().max(2000).optional().default(''),
  status: z.enum(['TODO', 'IN_PROGRESS', 'UNDER_REVIEW', 'COMPLETED']).optional().default('TODO'),
  priority: z.enum(['HIGH', 'MEDIUM', 'LOW']).optional().default('MEDIUM'),
  tags: z.array(z.string().trim().min(1).max(30)).max(8).optional().default([]),
  dueDate: z
    .string()
    .or(z.date())
    .nullable()
    .optional()
    .transform((val) => (val ? new Date(val) : undefined)),
  assigneeId: z.string().trim().optional().nullable(),
});

export const updateBoardTaskSchema = createBoardTaskSchema.partial().extend({
  order: z.number().int().optional(),
});

export type CreateMilestoneTemplateInput = z.infer<typeof createMilestoneTemplateSchema>;
export type UpdateMilestoneTemplateInput = z.infer<typeof updateMilestoneTemplateSchema>;
export type ReorderMilestoneTemplatesInput = z.infer<typeof reorderMilestoneTemplatesSchema>;
export type ToggleWorkspaceMilestoneInput = z.infer<typeof toggleWorkspaceMilestoneSchema>;
export type CreateBoardTaskInput = z.infer<typeof createBoardTaskSchema>;
export type UpdateBoardTaskInput = z.infer<typeof updateBoardTaskSchema>;

export const createMilestoneSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters')
    .max(200, 'Title cannot exceed 200 characters'),
  description: z
    .string()
    .trim()
    .min(5, 'Description must be at least 5 characters')
    .max(3000, 'Description cannot exceed 3000 characters'),
  dueDate: z.string().or(z.date()).transform((val) => new Date(val)),
  order: z.number().int().optional(),
});

export const submitMilestoneSchema = z.object({
  submissionUrl: z
    .string()
    .trim()
    .refine((val) => !val || val.startsWith('http://') || val.startsWith('https://'), {
      message: 'Submission link must begin with http:// or https://',
    })
    .optional(),
  submissionNotes: z
    .string()
    .trim()
    .min(2, 'Submission notes or description must be at least 2 characters')
    .max(3000, 'Notes cannot exceed 3000 characters')
    .optional(),
});

export const reviewMilestoneSchema = z.object({
  decision: z.enum([MilestoneStatus.APPROVED, MilestoneStatus.REVISION_REQUIRED], {
    errorMap: () => ({ message: "Decision must be either 'APPROVED' or 'REVISION_REQUIRED'" }),
  }),
  teacherFeedback: z
    .string()
    .trim()
    .min(3, 'Feedback must be at least 3 characters long')
    .max(2000, 'Feedback cannot exceed 2000 characters'),
});

export const createMeetingSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters')
    .max(200, 'Title cannot exceed 200 characters'),
  agenda: z
    .string()
    .trim()
    .min(5, 'Agenda must be at least 5 characters')
    .max(3000, 'Agenda cannot exceed 3000 characters'),
  scheduledAt: z.string().or(z.date()).transform((val) => new Date(val)),
  meetingLink: z
    .string()
    .trim()
    .refine((val) => !val || val.startsWith('http://') || val.startsWith('https://'), {
      message: 'Meeting link must begin with http:// or https://',
    })
    .optional(),
});

export const updateMeetingSchema = z.object({
  status: z.nativeEnum(MeetingStatus).optional(),
  notes: z.string().trim().max(3000, 'Notes cannot exceed 3000 characters').optional(),
  meetingLink: z
    .string()
    .trim()
    .refine((val) => !val || val.startsWith('http://') || val.startsWith('https://'), {
      message: 'Meeting link must begin with http:// or https://',
    })
    .optional(),
});

export type CreateMilestoneInput = z.infer<typeof createMilestoneSchema>;
export type SubmitMilestoneInput = z.infer<typeof submitMilestoneSchema>;
export type ReviewMilestoneInput = z.infer<typeof reviewMilestoneSchema>;
export type CreateMeetingInput = z.infer<typeof createMeetingSchema>;
export type UpdateMeetingInput = z.infer<typeof updateMeetingSchema>;
