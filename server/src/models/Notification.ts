import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export type NotificationType =
  | 'PROPOSAL_SUBMITTED'
  | 'PROPOSAL_DECISION'
  | 'TEAM_INVITE'
  | 'CHAT_MESSAGE'
  | 'MILESTONE_COMPLETED'
  | 'FYP2_UNLOCKED'
  | 'PROJECT_COMPLETED'
  | 'FORUM_REPLY'
  | 'TICKET_UPDATE'
  | 'ADMIN_APPROVAL'
  | 'PUBLICATION_UPDATE';

export const NOTIFICATION_TYPES: NotificationType[] = [
  'PROPOSAL_SUBMITTED',
  'PROPOSAL_DECISION',
  'TEAM_INVITE',
  'CHAT_MESSAGE',
  'MILESTONE_COMPLETED',
  'FYP2_UNLOCKED',
  'PROJECT_COMPLETED',
  'FORUM_REPLY',
  'TICKET_UPDATE',
  'ADMIN_APPROVAL',
  'PUBLICATION_UPDATE',
];

export interface INotification extends Document {
  _id: Types.ObjectId;
  universityId: Types.ObjectId;
  recipientId: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  entityType?: string;
  entityId?: string;
  isRead: boolean;
  readAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    universityId: {
      type: Schema.Types.ObjectId,
      ref: 'University',
      required: true,
      index: true,
    },
    recipientId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: NOTIFICATION_TYPES,
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 600,
    },
    link: {
      type: String,
      trim: true,
      maxlength: 300,
    },
    entityType: {
      type: String,
      trim: true,
      maxlength: 80,
    },
    entityId: {
      type: String,
      trim: true,
      maxlength: 80,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        const record = ret as Record<string, any>;
        record.id = record._id.toString();
        if (record.universityId && typeof record.universityId === 'object') {
          record.universityId = record.universityId.toString();
        }
        if (record.recipientId && typeof record.recipientId === 'object') {
          record.recipientId = record.recipientId.toString();
        }
        delete record.__v;
        return record;
      },
    },
  }
);

NotificationSchema.index({ recipientId: 1, isRead: 1, createdAt: -1 });
NotificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export const Notification: Model<INotification> =
  mongoose.models.Notification ||
  mongoose.model<INotification>('Notification', NotificationSchema);
