import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export interface IFypChatReadState extends Document {
  _id: Types.ObjectId;
  conversationId: Types.ObjectId;
  userId: Types.ObjectId;
  universityId: Types.ObjectId;
  lastReadAt: Date;
  lastReadMessageId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const FypChatReadStateSchema = new Schema<IFypChatReadState>(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: 'FypConversation',
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    universityId: {
      type: Schema.Types.ObjectId,
      ref: 'University',
      required: true,
      index: true,
    },
    lastReadAt: {
      type: Date,
      required: true,
      default: () => new Date(0),
    },
    lastReadMessageId: {
      type: Schema.Types.ObjectId,
      ref: 'FypMessage',
    },
  },
  {
    timestamps: true,
  }
);

FypChatReadStateSchema.index({ conversationId: 1, userId: 1 }, { unique: true });

export const FypChatReadState: Model<IFypChatReadState> = mongoose.model<IFypChatReadState>(
  'FypChatReadState',
  FypChatReadStateSchema
);
