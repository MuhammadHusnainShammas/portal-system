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
  submissionGroupId?: string;
  batchSize?: number;
  batchOrder?: number;
  currentStep?: number;
  rejectionReason?: string;
  revisionFeedback?: string;
  revisionNotes?: string;
  sentAt?: string;
  aiAnalysis?: IAIAnalysis;
  reviewedAt?: string;
  reviewedBy?: string;
  isStudentBlocked?: boolean;
  workspaceId?: string;
  workspacePhase?: 'FYP_1' | 'FYP_2';
  workspaceStatus?: string;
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
  currentStep?: number;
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
  currentStep?: number;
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

export interface BatchProposalItemInput {
  id?: string;
  title: string;
  summary?: string;
  abstract?: string;
  objectives?: string;
  methodology?: string;
  category?: string;
  technologies?: string[];
}

export interface SaveOrSubmitBatchInput {
  action: 'SAVE_DRAFT' | 'SEND';
  targetTeacherId?: string | null;
  departmentId?: string;
  programId?: string;
  academicSemesterId?: string;
  invitedStudentIds?: string[];
  plannedCount?: 1 | 2 | 3;
  currentStep?: number;
  proposals: BatchProposalItemInput[];
}

export interface TeacherProposalGroup {
  submissionGroupId: string;
  isGroupedBatch: boolean;
  leader: ProposalStudentRef;
  isStudentBlocked?: boolean;
  teamMembers: ProposalStudentRef[];
  submittedAt: string;
  proposalCount: number;
  batchStatus: ProposalStatus;
  proposals: IFYPProposal[];
}
