import mongoose, { Document, Model, Schema, Types } from 'mongoose';

export const SYSTEM_LOG_ACTIONS = [
  'PASSWORD_RESET_REQUESTED',
  'PASSWORD_RESET_COMPLETED',
  'PASSWORD_CHANGED',
  'PROFILE_UPDATED',
  'SUPPORT_TICKET_CREATED',
  'SUPPORT_TICKET_RESOLVED',
  'USER_BLOCKED',
  'USER_UNBLOCKED',
  'FORUM_AUTO_APPROVED',
  'FORUM_AUTO_REMOVED',
  'FORUM_PENDING_REVIEW',
  'FORUM_ADMIN_APPROVED',
  'FORUM_ADMIN_REMOVED',
] as const;

export const SYSTEM_LOG_CATEGORIES = [
  'SECURITY',
  'AUTH',
  'SUPPORT',
  'PROFILE',
  'SYSTEM',
  'FORUM_MODERATION',
] as const;

export const SYSTEM_LOG_STATUSES = ['SUCCESS', 'FAILED', 'WARNING', 'INFO'] as const;

export type SystemLogAction = (typeof SYSTEM_LOG_ACTIONS)[number];
export type SystemLogCategory = (typeof SYSTEM_LOG_CATEGORIES)[number];
export type SystemLogStatus = (typeof SYSTEM_LOG_STATUSES)[number];
export type SystemLogSource = 'AI' | 'ADMIN' | null;

export interface ISystemLog extends Document {
  _id: Types.ObjectId;
  universityId?: Types.ObjectId | null;
  action: SystemLogAction;
  category: SystemLogCategory;
  actor?: Types.ObjectId | null;
  targetUser?: Types.ObjectId | null;
  postId?: Types.ObjectId | null;
  source?: SystemLogSource;
  reason?: string;
  email?: string;
  rollNo?: string;
  status: SystemLogStatus;
  message: string;
  ipAddress?: string;
  createdAt: Date;
  updatedAt: Date;
}

const SystemLogSchema = new Schema<ISystemLog>(
  {
    universityId: {
      type: Schema.Types.ObjectId,
      ref: 'University',
      default: null,
      index: true,
    },
    action: {
      type: String,
      enum: SYSTEM_LOG_ACTIONS,
      required: true,
      index: true,
    },
    category: {
      type: String,
      enum: SYSTEM_LOG_CATEGORIES,
      required: true,
      index: true,
    },
    actor: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    targetUser: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    postId: {
      type: Schema.Types.ObjectId,
      ref: 'ForumPost',
      default: null,
      index: true,
    },
    source: {
      type: String,
      enum: ['AI', 'ADMIN', null],
      default: null,
      index: true,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 300,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      index: true,
    },
    rollNo: {
      type: String,
      trim: true,
      index: true,
    },
    status: {
      type: String,
      enum: SYSTEM_LOG_STATUSES,
      required: true,
      index: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    ipAddress: {
      type: String,
      trim: true,
      maxlength: 100,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id.toString();
        delete ret.__v;
        return ret;
      },
    },
  }
);

SystemLogSchema.index({ universityId: 1, createdAt: -1 });
SystemLogSchema.index({ category: 1, status: 1, createdAt: -1 });

export const SystemLog: Model<ISystemLog> =
  mongoose.models.SystemLog || mongoose.model<ISystemLog>('SystemLog', SystemLogSchema);
