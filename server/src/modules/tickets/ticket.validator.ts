import { z } from 'zod';
import { SUPPORT_TICKET_CATEGORIES, TicketStatus } from '../../models/SupportTicket.js';

export const createStudentTicketSchema = z
  .object({
    title: z
      .string({ required_error: 'Title is required' })
      .trim()
      .min(3, 'Title must be at least 3 characters')
      .max(160, 'Title cannot exceed 160 characters'),
    category: z.enum(SUPPORT_TICKET_CATEGORIES),
    body: z
      .string({ required_error: 'Message is required' })
      .trim()
      .min(5, 'Message must be at least 5 characters')
      .max(5000, 'Message cannot exceed 5000 characters'),
    image: z.string().trim().optional().default(''),
  })
  .strict();

export const updateTicketStatusSchema = z
  .object({
    status: z.enum([TicketStatus.OPEN, TicketStatus.IN_PROGRESS, TicketStatus.RESOLVED]),
    adminNote: z.string().trim().max(5000, 'Admin note cannot exceed 5000 characters').optional(),
  })
  .strict();

export type CreateStudentTicketInput = z.infer<typeof createStudentTicketSchema>;
export type UpdateTicketStatusInput = z.infer<typeof updateTicketStatusSchema>;
