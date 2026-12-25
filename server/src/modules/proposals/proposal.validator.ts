import { z } from 'zod';
import { Types } from 'mongoose';
import { ProposalStatus } from '../../models/FYPProposal.js';

const objectIdSchema = z.string().refine((val) => Types.ObjectId.isValid(val), {
  message: 'Invalid ObjectId format',
});

export const submitProposalSchema = z
  .object({
    status: z
      .enum([ProposalStatus.DRAFT, ProposalStatus.AWAITING_TEAM_APPROVAL, ProposalStatus.PENDING])
      .optional()
      .default(ProposalStatus.PENDING),
    targetTeacherId: objectIdSchema.optional().or(z.literal('')),
    departmentId: objectIdSchema.optional(),
    programId: objectIdSchema.optional(),
    academicSemesterId: objectIdSchema.optional(),
    title: z
      .string()
      .trim()
      .min(5, 'Proposal title must be at least 5 characters')
      .max(200, 'Proposal title cannot exceed 200 characters'),
    summary: z
      .string()
      .trim()
      .max(500, 'Summary cannot exceed 500 characters')
      .optional(),
    abstract: z
      .string()
      .trim()
      .max(4000, 'Abstract cannot exceed 4000 characters')
      .optional(),
    objectives: z
      .string()
      .trim()
      .max(3000, 'Objectives cannot exceed 3000 characters')
      .optional(),
    methodology: z
      .string()
      .trim()
      .max(3000, 'Methodology cannot exceed 3000 characters')
      .optional(),
    category: z.string().trim().max(100).optional(),
    projectType: z.string().trim().max(100).optional(),
    technologies: z.array(z.string().trim().min(1)).max(25).optional().default([]),
    invitedStudentIds: z.array(objectIdSchema).max(5).optional().default([]),
    currentStep: z.number().int().min(1).max(5).optional(),
  })
  .superRefine((data, ctx) => {
    // Reject short abstract if explicitly provided (backwards compatible validation)
    if (data.abstract !== undefined && data.abstract.length > 0 && data.abstract.length < 20) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Abstract must be at least 20 characters',
        path: ['abstract'],
      });
    }

    if (
      data.status === ProposalStatus.PENDING ||
      data.status === ProposalStatus.AWAITING_TEAM_APPROVAL
    ) {
      if (!data.targetTeacherId || !Types.ObjectId.isValid(data.targetTeacherId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Please select a target faculty supervisor before sending',
          path: ['targetTeacherId'],
        });
      }

      const hasValidSummary = !!data.summary && data.summary.length >= 10;
      const hasValidAbstract = !!data.abstract && data.abstract.length >= 20;
      if (!hasValidSummary && !hasValidAbstract) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Please provide a project summary of at least 10 characters',
          path: ['summary'],
        });
      }
    }
  });

export const updateProposalSchema = z.object({
  action: z.enum(['SAVE_DRAFT', 'SEND']).optional().default('SAVE_DRAFT'),
  targetTeacherId: objectIdSchema.optional().or(z.literal('')).nullable(),
  departmentId: objectIdSchema.optional(),
  programId: objectIdSchema.optional(),
  academicSemesterId: objectIdSchema.optional(),
  title: z
    .string()
    .trim()
    .min(3, 'Proposal title must be at least 3 characters')
    .max(200, 'Proposal title cannot exceed 200 characters')
    .optional(),
  summary: z.string().trim().max(500, 'Summary cannot exceed 500 characters').optional(),
  abstract: z.string().trim().max(4000).optional(),
  objectives: z.string().trim().max(3000).optional(),
  methodology: z.string().trim().max(3000).optional(),
  category: z.string().trim().max(100).optional(),
  projectType: z.string().trim().max(100).optional(),
  technologies: z.array(z.string().trim().min(1)).max(25).optional(),
  invitedStudentIds: z.array(objectIdSchema).max(5).optional(),
  currentStep: z.number().int().min(1).max(5).optional(),
});

export const reviewProposalSchema = z
  .object({
    decision: z.enum(['ACCEPT', 'REJECT', 'REQUEST_REVISION'], {
      errorMap: () => ({ message: "Decision must be 'ACCEPT', 'REJECT', or 'REQUEST_REVISION'" }),
    }),
    rejectionReason: z
      .string()
      .trim()
      .max(1000, 'Feedback cannot exceed 1000 characters')
      .optional(),
    feedback: z
      .string()
      .trim()
      .max(1000, 'Feedback cannot exceed 1000 characters')
      .optional(),
  })
  .refine(
    (data) => {
      if (data.decision === 'REJECT' || data.decision === 'REQUEST_REVISION') {
        const reason = data.feedback || data.rejectionReason || '';
        return reason.trim().length >= 5;
      }
      return true;
    },
    {
      message: 'Constructive feedback of at least 5 characters is required',
      path: ['rejectionReason'],
    }
  );

export const batchProposalItemSchema = z.object({
  id: objectIdSchema.optional(),
  title: z.string().trim().max(200, 'Proposal title cannot exceed 200 characters').optional().default(''),
  summary: z.string().trim().max(500, 'Summary cannot exceed 500 characters').optional().default(''),
  abstract: z.string().trim().max(4000, 'Abstract cannot exceed 4000 characters').optional(),
  objectives: z.string().trim().max(3000).optional(),
  methodology: z.string().trim().max(3000).optional(),
  category: z.string().trim().max(100).optional(),
  technologies: z.array(z.string().trim().min(1)).max(25).optional().default([]),
});

export const saveOrSubmitBatchSchema = z
  .object({
    action: z.enum(['SAVE_DRAFT', 'SEND']).optional().default('SAVE_DRAFT'),
    targetTeacherId: objectIdSchema.optional().or(z.literal('')).nullable(),
    departmentId: objectIdSchema.optional(),
    programId: objectIdSchema.optional(),
    academicSemesterId: objectIdSchema.optional(),
    invitedStudentIds: z.array(objectIdSchema).max(5).optional().default([]),
    plannedCount: z.number().int().min(1).max(3).optional(),
    currentStep: z.number().int().min(1).max(5).optional().default(1),
    proposals: z.array(batchProposalItemSchema).max(5).optional().default([]),
  })
  .superRefine((data, ctx) => {
    if (data.action === 'SEND') {
      if (!data.targetTeacherId || !Types.ObjectId.isValid(data.targetTeacherId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Please select a target faculty supervisor before submitting',
          path: ['targetTeacherId'],
        });
      }

      if (data.proposals.length < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Please include at least 1 proposal before submitting',
          path: ['proposals'],
        });
      }

      if (data.proposals.length > 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'A group submission can contain at most 3 proposals',
          path: ['proposals'],
        });
      }

      data.proposals.forEach((p, idx) => {
        if ((p.title || '').trim().length < 5) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Proposal ${idx + 1} title must be at least 5 characters`,
            path: ['proposals', idx, 'title'],
          });
        }
        const sumLen = (p.summary || '').trim().length;
        const absLen = (p.abstract || '').trim().length;
        if (sumLen < 10 && absLen < 20) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Proposal ${idx + 1} summary must be at least 10 characters`,
            path: ['proposals', idx, 'summary'],
          });
        }
      });
    }
  });

export const requestRevisionSchema = z.object({
  revisionNotes: z
    .string()
    .trim()
    .min(1, 'Revision notes are required')
    .max(1000, 'Revision notes cannot exceed 1000 characters'),
});

export const rejectProposalOrBatchSchema = z.object({
  rejectionReason: z.string().trim().max(1000).optional(),
  feedback: z.string().trim().max(1000).optional(),
});

export const respondInviteSchema = z.object({
  decision: z.enum(['ACCEPT', 'REJECT'], {
    errorMap: () => ({ message: "Decision must be 'ACCEPT' or 'REJECT'" }),
  }),
});

export const proposalQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z.nativeEnum(ProposalStatus).optional(),
  departmentId: objectIdSchema.optional(),
  programId: objectIdSchema.optional(),
  targetTeacherId: objectIdSchema.optional(),
  search: z.string().trim().optional(),
});

export type SubmitProposalInput = z.infer<typeof submitProposalSchema>;
export type UpdateProposalInput = z.infer<typeof updateProposalSchema>;
export type ReviewProposalInput = z.infer<typeof reviewProposalSchema>;
export type RespondInviteInput = z.infer<typeof respondInviteSchema>;
export type ProposalQueryInput = z.infer<typeof proposalQuerySchema>;
export type SaveOrSubmitBatchInput = z.infer<typeof saveOrSubmitBatchSchema>;
export type RequestRevisionInput = z.infer<typeof requestRevisionSchema>;
export type RejectProposalOrBatchInput = z.infer<typeof rejectProposalOrBatchSchema>;
