import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export enum ProposalStatus {
  DRAFT = 'DRAFT',
  AWAITING_TEAM_APPROVAL = 'AWAITING_TEAM_APPROVAL',
  PENDING = 'PENDING',
  REVISION_REQUESTED = 'REVISION_REQUESTED',
  ACCEPTED = 'ACCEPTED',
  REJECTED = 'REJECTED',
  WITHDRAWN = 'WITHDRAWN',
  COMPLETED = 'COMPLETED',
}

export type InviteStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';

export interface IInvitedStudent {
  studentId: Types.ObjectId;
  status: InviteStatus;
  invitedAt: Date;
  respondedAt?: Date;
}

export interface IAIAnalysis {
  summary: string;
  keywords: string[];
  matchingScore: number;
  matchingExplanation: string;
  analyzedAt: Date;
  provider: string;
}

export interface IFYPProposal extends Document {
  _id: Types.ObjectId;
  proposalCode: string;
  studentId: Types.ObjectId;
  targetTeacherId?: Types.ObjectId;
  universityId: Types.ObjectId;
  departmentId?: Types.ObjectId;
  programId?: Types.ObjectId;
  academicSemesterId?: Types.ObjectId;
  title: string;
  summary?: string;
  abstract?: string;
  objectives?: string;
  methodology?: string;
  category?: string;
  projectType?: string;
  technologies: string[];
  invitedStudents: IInvitedStudent[];
  status: ProposalStatus;
  submissionGroupId?: string;
  batchSize?: number;
  batchOrder?: number;
  currentStep?: number;
  rejectionReason?: string;
  revisionFeedback?: string;
  revisionNotes?: string;
  sentAt?: Date;
  aiAnalysis?: IAIAnalysis;
  reviewedAt?: Date;
  reviewedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const InvitedStudentSchema = new Schema<IInvitedStudent>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'REJECTED'],
      default: 'PENDING',
    },
    invitedAt: {
      type: Date,
      default: Date.now,
    },
    respondedAt: {
      type: Date,
    },
  },
  { _id: false }
);

const AIAnalysisSchema = new Schema<IAIAnalysis>(
  {
    summary: { type: String, required: true },
    keywords: { type: [String], default: [] },
    matchingScore: { type: Number, required: true, min: 0, max: 100 },
    matchingExplanation: { type: String, required: true },
    analyzedAt: { type: Date, default: Date.now },
    provider: { type: String, required: true, default: 'deterministic-fallback' },
  },
  { _id: false }
);

const FYPProposalSchema = new Schema<IFYPProposal>(
  {
    proposalCode: {
      type: String,
      trim: true,
      index: true,
    },
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student reference is required'],
    },
    targetTeacherId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    universityId: {
      type: Schema.Types.ObjectId,
      ref: 'University',
      required: [true, 'University reference is required'],
      index: true,
    },
    departmentId: {
      type: Schema.Types.ObjectId,
      ref: 'Department',
      index: true,
    },
    programId: {
      type: Schema.Types.ObjectId,
      ref: 'Program',
      index: true,
    },
    academicSemesterId: {
      type: Schema.Types.ObjectId,
      ref: 'AcademicSemester',
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Proposal title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    summary: {
      type: String,
      trim: true,
      maxlength: [1000, 'Summary cannot exceed 1000 characters'],
    },
    abstract: {
      type: String,
      trim: true,
      maxlength: [4000, 'Abstract cannot exceed 4000 characters'],
    },
    objectives: {
      type: String,
      trim: true,
      maxlength: [3000, 'Objectives cannot exceed 3000 characters'],
    },
    methodology: {
      type: String,
      trim: true,
      maxlength: [3000, 'Methodology cannot exceed 3000 characters'],
    },
    category: {
      type: String,
      trim: true,
      default: 'Software Engineering',
    },
    projectType: {
      type: String,
      trim: true,
      default: 'Individual FYP',
    },
    technologies: {
      type: [String],
      default: [],
    },
    invitedStudents: {
      type: [InvitedStudentSchema],
      default: [],
    },
    status: {
      type: String,
      enum: Object.values(ProposalStatus),
      default: ProposalStatus.PENDING,
      index: true,
    },
    submissionGroupId: {
      type: String,
      trim: true,
      index: true,
    },
    batchSize: {
      type: Number,
      min: 1,
      max: 3,
    },
    batchOrder: {
      type: Number,
      min: 1,
      max: 3,
    },
    currentStep: {
      type: Number,
      min: 1,
      max: 5,
      default: 1,
    },
    rejectionReason: {
      type: String,
      trim: true,
    },
    revisionFeedback: {
      type: String,
      trim: true,
    },
    revisionNotes: {
      type: String,
      trim: true,
    },
    sentAt: {
      type: Date,
    },
    aiAnalysis: {
      type: AIAnalysisSchema,
    },
    reviewedAt: {
      type: Date,
    },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        const record = ret as Record<string, any>;
        record.id = record._id.toString();
        if (record.studentId && !record.studentId.firstName) {
          record.studentId = record.studentId.toString();
        }
        if (record.targetTeacherId && !record.targetTeacherId.firstName) {
          record.targetTeacherId = record.targetTeacherId.toString();
        }
        record.universityId = record.universityId?.toString();
        if (record.departmentId && !record.departmentId.name) {
          record.departmentId = record.departmentId.toString();
        }
        if (record.programId && !record.programId.name) {
          record.programId = record.programId.toString();
        }
        if (record.academicSemesterId) record.academicSemesterId = record.academicSemesterId.toString();
        if (record.reviewedBy) record.reviewedBy = record.reviewedBy.toString();
        delete record.__v;
        return record;
      },
    },
  }
);

// Auto-generate readable proposalCode if missing
FYPProposalSchema.pre('save', function (next) {
  if (!this.proposalCode) {
    const year = new Date().getFullYear();
    const suffix = this._id.toString().slice(-4).toUpperCase();
    this.proposalCode = `PROP-${year}-${suffix}`;
  }
  next();
});

// Non-unique indexes supporting grouped proposal batches per student/team
FYPProposalSchema.index({ studentId: 1, status: 1 });
FYPProposalSchema.index({ submissionGroupId: 1, batchOrder: 1 });
FYPProposalSchema.index({ universityId: 1, status: 1 });
FYPProposalSchema.index({ targetTeacherId: 1, status: 1 });
FYPProposalSchema.index({ universityId: 1, departmentId: 1 });
FYPProposalSchema.index({ studentId: 1, createdAt: -1 });
FYPProposalSchema.index({ 'invitedStudents.studentId': 1 });

export const FYPProposal: Model<IFYPProposal> =
  mongoose.models.FYPProposal || mongoose.model<IFYPProposal>('FYPProposal', FYPProposalSchema);
