export type ProposalStatus =
  | 'DRAFT'
  | 'AWAITING_TEAM_APPROVAL'
  | 'PENDING'
  | 'REVISION_REQUESTED'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'COMPLETED';

export type InviteStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';

export interface ProposalStudentRef {
  id?: string;
  _id?: string;
  firstName: string;
  lastName: string;
  email: string;
  identifier?: string;
}

export interface InvitedStudentEntry {
  studentId: ProposalStudentRef;
  status: InviteStatus;
  invitedAt: string;
  respondedAt?: string;
}

export interface IAIAnalysis {
  summary: string;
  keywords: string[];
  matchingScore: number;
  matchingExplanation: string;
  analyzedAt: string;
  provider: string;
}

export interface IFYPProposal {
  id: string;
  _id?: string;
  proposalCode?: string;
  studentId: ProposalStudentRef;
  targetTeacherId?: ProposalStudentRef;
  universityId: string;
  departmentId?: {
    id?: string;
    _id?: string;
    name: string;
    code: string;
  };
  programId?: {
    id?: string;
    _id?: string;
    name: string;
    code: string;
  };
  academicSemesterId?: string;
  title: string;
  summary?: string;
  abstract?: string;
  objectives?: string;
  methodology?: string;
  category?: string;
  projectType?: string;
  technologies?: string[];
  invitedStudents?: InvitedStudentEntry[];
  status: ProposalStatus;
  rejectionReason?: string;
  revisionFeedback?: string;
  sentAt?: string;
  aiAnalysis?: IAIAnalysis;
  reviewedAt?: string;
  reviewedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SubmitProposalInput {
  status?: 'DRAFT' | 'AWAITING_TEAM_APPROVAL' | 'PENDING';
  targetTeacherId?: string;
  departmentId?: string;
  programId?: string;
  academicSemesterId?: string;
  title: string;
  summary?: string;
  abstract?: string;
  objectives?: string;
  methodology?: string;
  category?: string;
  projectType?: string;
  technologies?: string[];
  invitedStudentIds?: string[];
}

export interface UpdateProposalInput {
  action?: 'SAVE_DRAFT' | 'SEND';
  targetTeacherId?: string | null;
  departmentId?: string;
  programId?: string;
  academicSemesterId?: string;
  title?: string;
  summary?: string;
  abstract?: string;
  objectives?: string;
  methodology?: string;
  category?: string;
  projectType?: string;
  technologies?: string[];
  invitedStudentIds?: string[];
}

export interface ReviewProposalInput {
  decision: 'ACCEPT' | 'REJECT' | 'REQUEST_REVISION';
  rejectionReason?: string;
  feedback?: string;
}

export interface ProposalQueryInput {
  page?: number;
  limit?: number;
  status?: ProposalStatus;
  departmentId?: string;
  programId?: string;
  targetTeacherId?: string;
  search?: string;
}

export interface SupervisorStats {
  currentLoad: number;
  maxCapacity: number;
  isAvailable: boolean;
}
