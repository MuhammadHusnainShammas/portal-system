import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export type FypMessageSenderRole = 'STUDENT' | 'TEACHER' | 'SYSTEM';
export type FypMessageType = 'TEXT' | 'FILE' | 'SYSTEM';

export interface IFypMessageAttachment {
  _id: Types.ObjectId;
  originalName: string;
  storedName: string;
  mimeType: string;
  extension: string;
  sizeBytes: number;
}

export interface IFypMessage extends Document {
  _id: Types.ObjectId;
  conversationId: Types.ObjectId;
  universityId: Types.ObjectId;
  senderId?: Types.ObjectId;
  senderRole: FypMessageSenderRole;
  senderName: string;
  messageType: FypMessageType;
  body: string;
  attachments: IFypMessageAttachment[];
  createdAt: Date;
  updatedAt: Date;
}

const FypMessageAttachmentSchema = new Schema<IFypMessageAttachment>(
  {
    originalName: { type: String, required: true, trim: true, maxlength: 260 },
    storedName: { type: String, required: true, trim: true, maxlength: 260 },
    mimeType: { type: String, required: true, trim: true, maxlength: 150 },
    extension: { type: String, required: true, trim: true, maxlength: 20 },
    sizeBytes: { type: Number, required: true, min: 0 },
  },
  { _id: true }
);

const FypMessageSchema = new Schema<IFypMessage>(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: 'FypConversation',
      required: true,
      index: true,
    },
    universityId: {
      type: Schema.Types.ObjectId,
      ref: 'University',
      required: true,
      index: true,
    },
    senderId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    senderRole: {
      type: String,
      enum: ['STUDENT', 'TEACHER', 'SYSTEM'],
      required: true,
    },
    senderName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    messageType: {
      type: String,
      enum: ['TEXT', 'FILE', 'SYSTEM'],
      required: true,
      default: 'TEXT',
    },
    body: {
      type: String,
      trim: true,
      default: '',
      maxlength: 16000, // Accommodates AES-256-GCM encrypted envelope of up to 4000-char plaintext
    },
    attachments: {
      type: [FypMessageAttachmentSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

FypMessageSchema.index({ conversationId: 1, createdAt: -1 });

export const FypMessage: Model<IFypMessage> = mongoose.model<IFypMessage>(
  'FypMessage',
  FypMessageSchema
);
