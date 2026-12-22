import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export interface IForumReply extends Document {
  _id: Types.ObjectId;
  universityId: Types.ObjectId;
  postId: Types.ObjectId;
  parentReplyId: Types.ObjectId | null;
  body: string;
  author: Types.ObjectId;
  upvotes: Types.ObjectId[];
  downvotes: Types.ObjectId[];
  editedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ForumReplySchema = new Schema<IForumReply>(
  {
    universityId: {
      type: Schema.Types.ObjectId,
      ref: 'University',
      required: [true, 'University reference is required'],
      index: true,
    },
    postId: {
      type: Schema.Types.ObjectId,
      ref: 'ForumPost',
      required: [true, 'Post reference is required'],
      index: true,
    },
    parentReplyId: {
      type: Schema.Types.ObjectId,
      ref: 'ForumReply',
      default: null,
      index: true,
    },
    body: {
      type: String,
      required: [true, 'Reply content is required'],
      trim: true,
      minlength: [1, 'Reply cannot be empty'],
      maxlength: [5000, 'Reply cannot exceed 5,000 characters'],
    },
    author: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Author is required'],
      index: true,
    },
    upvotes: {
      type: [Schema.Types.ObjectId],
      ref: 'User',
      default: [],
    },
    downvotes: {
      type: [Schema.Types.ObjectId],
      ref: 'User',
      default: [],
    },
    editedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

ForumReplySchema.index({ postId: 1, parentReplyId: 1, createdAt: 1 });

export const ForumReply: Model<IForumReply> =
  mongoose.models.ForumReply || mongoose.model<IForumReply>('ForumReply', ForumReplySchema);
