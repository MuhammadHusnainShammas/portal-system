import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export enum WorkspaceStatus {
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  ON_HOLD = 'ON_HOLD',
}

export type FypWorkspacePhase = 'FYP_1' | 'FYP_2';
export type ProjectMilestoneStatus = 'COMPLETED' | 'PENDING' | 'OVERDUE';
export type BoardTaskStatus = 'TODO' | 'IN_PROGRESS' | 'UNDER_REVIEW' | 'COMPLETED';
export type BoardTaskPriority = 'HIGH' | 'MEDIUM' | 'LOW';

export interface ICompletedMilestoneEntry {
  _id?: Types.ObjectId;
  milestoneId: Types.ObjectId;
  completedAt: Date;
  completedBy?: Types.ObjectId;
}

export interface IBoardTaskItem {
  _id: Types.ObjectId;
  title: string;
  description?: string;
  status: BoardTaskStatus;
  priority: BoardTaskPriority;
  tags: string[];
  dueDate?: Date;
  assigneeId?: Types.ObjectId;
  order: number;
  createdBy?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IProjectWorkspace extends Document {
  _id: Types.ObjectId;
  proposalId: Types.ObjectId;
  studentId: Types.ObjectId;
  members: Types.ObjectId[];
  supervisorId: Types.ObjectId;
  universityId: Types.ObjectId;
  title?: string;
  summary?: string;
  category?: string;
  technologies: string[];
  completedMilestones: ICompletedMilestoneEntry[];
  boardTasks: IBoardTaskItem[];
  currentPhase: FypWorkspacePhase;
  fyp1CompletedByAdmin: boolean;
  fyp1ApprovedAt?: Date;
  fyp1ApprovedBy?: Types.ObjectId;
  status: WorkspaceStatus;
  createdAt: Date;
  updatedAt: Date;
}

const normalizeSubdocId = (item: any) => {
  if (!item || typeof item !== 'object') return item;
  const copy = { ...item };
  if (copy._id) copy.id = copy._id.toString();
  if (copy.milestoneId && typeof copy.milestoneId === 'object' && copy.milestoneId._bsontype === 'ObjectId') {
    copy.milestoneId = copy.milestoneId.toString();
  }
  if (copy.completedBy && typeof copy.completedBy === 'object' && copy.completedBy._bsontype === 'ObjectId') {
    copy.completedBy = copy.completedBy.toString();
  }
  if (copy.createdBy) copy.createdBy = copy.createdBy.toString();
  if (copy.assigneeId && typeof copy.assigneeId === 'object' && !copy.assigneeId.firstName) {
    copy.assigneeId = copy.assigneeId.toString();
  }
  return copy;
};

const normalizeRef = (val: any) => {
  if (!val) return val;
  if (val instanceof mongoose.Types.ObjectId || val._bsontype === 'ObjectId') {
    return val.toString();
  }
  if (typeof val === 'object' && val._id && !val.id) {
    val.id = val._id.toString();
  }
  return val;
};

const CompletedMilestoneSubSchema = new Schema<ICompletedMilestoneEntry>(
  {
    milestoneId: {
      type: Schema.Types.ObjectId,
      ref: 'MilestoneTemplate',
      required: true,
    },
    completedAt: { type: Date, default: Date.now },
    completedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { _id: false }
);

const BoardTaskSubSchema = new Schema<IBoardTaskItem>(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    status: {
      type: String,
      enum: ['TODO', 'IN_PROGRESS', 'UNDER_REVIEW', 'COMPLETED'],
      default: 'TODO',
    },
    priority: {
      type: String,
      enum: ['HIGH', 'MEDIUM', 'LOW'],
      default: 'MEDIUM',
    },
    tags: { type: [String], default: [] },
    dueDate: { type: Date },
    assigneeId: { type: Schema.Types.ObjectId, ref: 'User' },
    order: { type: Number, default: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { _id: true, timestamps: true }
);

const ProjectWorkspaceSchema = new Schema<IProjectWorkspace>(
  {
    proposalId: {
      type: Schema.Types.ObjectId,
      ref: 'FYPProposal',
      required: [true, 'Proposal reference is required'],
      unique: true,
      index: true,
    },
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student reference is required'],
      index: true,
    },
    members: {
      type: [Schema.Types.ObjectId],
      ref: 'User',
      default: [],
      index: true,
    },
    supervisorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Supervisor reference is required'],
      index: true,
    },
    universityId: {
      type: Schema.Types.ObjectId,
      ref: 'University',
      required: [true, 'University reference is required'],
      index: true,
    },
    title: {
      type: String,
      trim: true,
      maxlength: 250,
    },
    summary: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
    category: {
      type: String,
      trim: true,
      default: 'Software Engineering',
    },
    technologies: {
      type: [String],
      default: [],
    },
    completedMilestones: {
      type: [CompletedMilestoneSubSchema],
      default: [],
    },
    boardTasks: {
      type: [BoardTaskSubSchema],
      default: [],
    },
    currentPhase: {
      type: String,
      enum: ['FYP_1', 'FYP_2'],
      default: 'FYP_1',
      index: true,
    },
    fyp1CompletedByAdmin: {
      type: Boolean,
      default: false,
    },
    fyp1ApprovedAt: {
      type: Date,
    },
    fyp1ApprovedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    status: {
      type: String,
      enum: Object.values(WorkspaceStatus),
      default: WorkspaceStatus.IN_PROGRESS,
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        const record = ret as Record<string, any>;
        record.id = record._id.toString();
        record.proposalId = normalizeRef(record.proposalId);
        record.studentId = normalizeRef(record.studentId);
        record.supervisorId = normalizeRef(record.supervisorId);
        record.universityId = normalizeRef(record.universityId);
        if (Array.isArray(record.members)) {
          record.members = record.members.map(normalizeRef);
        }
        if (Array.isArray(record.completedMilestones)) {
          record.completedMilestones = record.completedMilestones.map(normalizeSubdocId);
        }
        if (Array.isArray(record.boardTasks)) {
          record.boardTasks = record.boardTasks.map(normalizeSubdocId);
        }
        delete record.projectMilestones;
        delete record.checklistItems;
        delete record.__v;
        return record;
      },
    },
  }
);

ProjectWorkspaceSchema.index({ studentId: 1, status: 1 });
ProjectWorkspaceSchema.index({ members: 1, status: 1 });
ProjectWorkspaceSchema.index({ supervisorId: 1, status: 1 });
ProjectWorkspaceSchema.index({ universityId: 1, status: 1 });

export const buildStarterProjectData = (
  leaderId: Types.ObjectId,
  options?: { title?: string; technologies?: string[] }
) => {
  const now = new Date();
  const addDays = (days: number) => new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  const techTag = options?.technologies?.[0] || 'Architecture';

  const boardTasks = [
    {
      _id: new Types.ObjectId(),
      title: 'Draft SRS & System Architecture Diagrams',
      description: 'Outline system modules, database schema, and API contracts for initial review.',
      status: 'TODO' as const,
      priority: 'HIGH' as const,
      tags: ['Documentation', techTag],
      dueDate: addDays(14),
      assigneeId: leaderId,
      order: 1,
      createdBy: leaderId,
    },
    {
      _id: new Types.ObjectId(),
      title: 'Initialize Repository & Core Module Setup',
      description: 'Configure development environment, version control branching, and starter scaffolding.',
      status: 'IN_PROGRESS' as const,
      priority: 'MEDIUM' as const,
      tags: ['Setup', techTag],
      dueDate: addDays(10),
      assigneeId: leaderId,
      order: 1,
      createdBy: leaderId,
    },
    {
      _id: new Types.ObjectId(),
      title: 'Proposal Registration & Supervisor Sign-Off',
      description: `Project "${options?.title || 'FYP Project'}" approved and shared workspace activated.`,
      status: 'COMPLETED' as const,
      priority: 'LOW' as const,
      tags: ['Onboarding'],
      dueDate: now,
      assigneeId: leaderId,
      order: 1,
      createdBy: leaderId,
    },
  ];

  return { boardTasks };
};

export const ProjectWorkspace: Model<IProjectWorkspace> =
  mongoose.models.ProjectWorkspace ||
  mongoose.model<IProjectWorkspace>('ProjectWorkspace', ProjectWorkspaceSchema);
