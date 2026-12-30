export type WorkspaceStatus = 'IN_PROGRESS' | 'COMPLETED' | 'ON_HOLD';
export type FypPhase = 'FYP_1' | 'FYP_2';

export type ProjectMilestoneStatus = 'COMPLETED' | 'PENDING' | 'OVERDUE';
export type BoardTaskStatus = 'TODO' | 'IN_PROGRESS' | 'UNDER_REVIEW' | 'COMPLETED';
export type BoardTaskPriority = 'HIGH' | 'MEDIUM' | 'LOW';

export type MilestoneStatus =
  | 'PENDING'
  | 'SUBMITTED'
  | 'APPROVED'
  | 'REVISION_REQUIRED';

export type MeetingStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';

export interface WorkspaceUserRef {
  id?: string;
  _id?: string;
  firstName: string;
  lastName: string;
  email: string;
  identifier?: string;
}

export interface IMilestoneTemplate {
  id: string;
  _id?: string;
  universityId: string;
  phase: FypPhase;
  title: string;
  description?: string;
  submitTo?: string;
  templateRef?: string;
  dueDate: string;
  order: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface IProjectMilestoneItem {
  id: string;
  milestoneId: string;
  _id?: string;
  phase: FypPhase;
  order: number;
  title: string;
  description: string;
  submitTo?: string;
  templateRef?: string;
  dueDate: string;
  isCompleted: boolean;
  completedAt?: string;
  completedBy?: string;
  status: ProjectMilestoneStatus;
}

export interface IBoardTaskItem {
  id: string;
  _id?: string;
  title: string;
  description?: string;
  status: BoardTaskStatus;
  priority: BoardTaskPriority;
  tags: string[];
  dueDate?: string;
  assigneeId?: WorkspaceUserRef | string;
  order?: number;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface IProjectWorkspace {
  id: string;
  proposalId: {
    id: string;
    title: string;
    summary?: string;
    abstract?: string;
    objectives?: string;
    methodology?: string;
    category?: string;
    technologies?: string[];
    status: string;
  };
  studentId: WorkspaceUserRef;
  members?: WorkspaceUserRef[];
  supervisorId: WorkspaceUserRef;
  universityId: string;
  title?: string;
  summary?: string;
  category?: string;
  technologies?: string[];
  projectMilestones?: IProjectMilestoneItem[];
  boardTasks?: IBoardTaskItem[];
  currentPhase?: FypPhase;
  fyp1CompletedByAdmin?: boolean;
  fyp1ApprovedAt?: string;
  status: WorkspaceStatus;
  createdAt: string;
  updatedAt: string;
}

export interface IMilestone {
  id: string;
  workspaceId: string;
  universityId: string;
  title: string;
  description: string;
  dueDate: string;
  submissionUrl?: string;
  submissionNotes?: string;
  submittedAt?: string;
  status: MilestoneStatus;
  teacherFeedback?: string;
  reviewedAt?: string;
  reviewedBy?: string;
  order?: number;
  createdAt: string;
  updatedAt: string;
}

export interface IMeeting {
  id: string;
  workspaceId: string;
  universityId: string;
  supervisorId: WorkspaceUserRef;
  studentId: WorkspaceUserRef;
  title: string;
  agenda: string;
  scheduledAt: string;
  meetingLink?: string;
  notes?: string;
  status: MeetingStatus;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateMilestoneInput {
  title: string;
  description: string;
  dueDate: string;
  order?: number;
}

export interface SubmitMilestoneInput {
  submissionUrl?: string;
  submissionNotes?: string;
}

export interface ReviewMilestoneInput {
  decision: 'APPROVED' | 'REVISION_REQUIRED';
  teacherFeedback: string;
}

export interface CreateMeetingInput {
  title: string;
  agenda: string;
  scheduledAt: string;
  meetingLink?: string;
}

export interface UpdateMeetingInput {
  status?: MeetingStatus;
  notes?: string;
  meetingLink?: string;
}

export interface MilestoneStats {
  total: number;
  approved: number;
  submitted: number;
  pending: number;
  progressPercentage: number;
}
