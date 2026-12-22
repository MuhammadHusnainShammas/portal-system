import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export interface IBlockedUser extends Document {
  _id: Types.ObjectId;
  universityId: Types.ObjectId;
  blockerId: Types.ObjectId;
  blockedId: Types.ObjectId;
  reason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const BlockedUserSchema = new Schema<IBlockedUser>(
  {
    universityId: {
      type: Schema.Types.ObjectId,
      ref: 'University',
      required: [true, 'University reference is required'],
      index: true,
    },
    blockerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Blocker user reference is required'],
      index: true,
    },
    blockedId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Blocked user reference is required'],
      index: true,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 500,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        const record = ret as Record<string, any>;
        record.id = record._id.toString();
        record.universityId = record.universityId?.toString();
        record.blockerId = record.blockerId?.toString();
        record.blockedId = record.blockedId?.toString();
        delete record.__v;
        return record;
      },
    },
  }
);

BlockedUserSchema.index({ blockerId: 1, blockedId: 1 }, { unique: true });

export const BlockedUser: Model<IBlockedUser> =
  mongoose.models.BlockedUser || mongoose.model<IBlockedUser>('BlockedUser', BlockedUserSchema);
