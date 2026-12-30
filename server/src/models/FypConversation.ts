import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export type FypConversationType = 'PROPOSAL' | 'PROJECT';

export type FypConversationStatus =
  | 'PROPOSAL_SENT'
  | 'REVISION_REQUESTED'
  | 'ACTIVE_PROJECT'
  | 'COMPLETED';

export type FypLastMessageType = 'TEXT' | 'FILE' | 'SYSTEM';

export interface IFypConversation extends Document {
  _id: Types.ObjectId;
  universityId: Types.ObjectId;
  conversationType: FypConversationType;
  submissionGroupId?: string;
  proposalIds: Types.ObjectId[];
  projectId?: Types.ObjectId;
  title: string;
  supervisorId: Types.ObjectId;
  teamLeaderId: Types.ObjectId;
  studentIds: Types.ObjectId[];
  participantIds: Types.ObjectId[];
  status: FypConversationStatus;
  lastMessageText?: string;
  lastMessageSenderId?: Types.ObjectId;
  lastMessageSenderName?: string;
  lastMessageType?: FypLastMessageType;
  lastMessageAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const FypConversationSchema = new Schema<IFypConversation>(
  {
    universityId: {
      type: Schema.Types.ObjectId,
      ref: 'University',
      required: true,
      index: true,
    },
    conversationType: {
      type: String,
      enum: ['PROPOSAL', 'PROJECT'],
      required: true,
      default: 'PROPOSAL',
      index: true,
    },
    submissionGroupId: {
      type: String,
      trim: true,
      index: true,
    },
    proposalIds: {
      type: [Schema.Types.ObjectId],
      ref: 'FYPProposal',
      default: [],
    },
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'ProjectWorkspace',
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 250,
    },
    supervisorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    teamLeaderId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    studentIds: {
      type: [Schema.Types.ObjectId],
      ref: 'User',
      default: [],
      index: true,
    },
    participantIds: {
      type: [Schema.Types.ObjectId],
      ref: 'User',
      default: [],
      index: true,
    },
    status: {
      type: String,
      enum: ['PROPOSAL_SENT', 'REVISION_REQUESTED', 'ACTIVE_PROJECT', 'COMPLETED'],
      required: true,
      default: 'PROPOSAL_SENT',
      index: true,
    },
    lastMessageText: {
      type: String,
      trim: true,
      maxlength: 2000, // Accommodates AES-256-GCM encrypted preview envelope
    },
    lastMessageSenderId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    lastMessageSenderName: {
      type: String,
      trim: true,
      maxlength: 120,
    },
    lastMessageType: {
      type: String,
      enum: ['TEXT', 'FILE', 'SYSTEM'],
    },
    lastMessageAt: {
      type: Date,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

FypConversationSchema.index({ universityId: 1, participantIds: 1, lastMessageAt: -1, updatedAt: -1 });
FypConversationSchema.index(
  { universityId: 1, submissionGroupId: 1 },
  {
    unique: true,
    partialFilterExpression: { submissionGroupId: { $exists: true, $type: 'string' } },
  }
);
FypConversationSchema.index(
  { universityId: 1, projectId: 1 },
  {
    unique: true,
    partialFilterExpression: { projectId: { $exists: true } },
  }
);

export const FypConversation: Model<IFypConversation> = mongoose.model<IFypConversation>(
  'FypConversation',
  FypConversationSchema
);
