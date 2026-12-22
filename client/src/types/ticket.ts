export const SUPPORT_TICKET_CATEGORIES = [
  'Profile Update',
  'Academic',
  'Technical',
  'FYP / Proposal',
  'General',
] as const;

export type SupportTicketCategory = (typeof SUPPORT_TICKET_CATEGORIES)[number];
export type SupportTicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';

export interface SupportTicketStudent {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  rollNo: string;
  avatarUrl: string;
  department: string;
  program: string;
  semester: string;
  email: string;
}

export interface SupportTicketItem {
  id: string;
  _id: string;
  title: string;
  category: SupportTicketCategory | string;
  body: string;
  image?: string;
  status: SupportTicketStatus;
  adminNote?: string;
  resolvedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  student: SupportTicketStudent;
}

export interface AdminStudentListItem {
  id: string;
  firstName: string;
  lastName: string;
  name: string;
  email: string;
  rollNo: string;
  avatarUrl: string;
  department: string;
  program: string;
  semester: string;
  phone?: string;
  status: string;
  openTicketCount: number;
  hasOpenTicket: boolean;
}
