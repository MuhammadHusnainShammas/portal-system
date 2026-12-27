import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export const FORUM_CATEGORIES = [
  'General',
  'FYP Help',
  'Academics',
  'Coding & Tech',
  'Announcements',
] as const;

export const FORUM_FLAIRS = [
  'Discussion',
  'Help',
  'Question',
  'Resource',
  'Bug/Issue',
  'Announcement',
] as const;

export const FORUM_POST_STATUSES = ['PENDING', 'APPROVED', 'REMOVED'] as const;
export type ForumPostStatus = (typeof FORUM_POST_STATUSES)[number];
export type ForumModerationSource = 'AI' | 'ADMIN' | null;

export type ForumCategory = (typeof FORUM_CATEGORIES)[number];
export type ForumFlair = (typeof FORUM_FLAIRS)[number];

export interface IForumPost extends Document {
  _id: Types.ObjectId;
  universityId: Types.ObjectId;
  title: string;
  body: string;
  category?: ForumCategory;
  flair: ForumFlair;
  author: Types.ObjectId;
  upvotes: Types.ObjectId[];
  downvotes: Types.ObjectId[];
  replyCount: number;
  status: ForumPostStatus;
  moderationSource: ForumModerationSource;
  moderationReason?: string;
  moderatedAt?: Date;
  aiFlagReason?: string;
  editedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ForumPostSchema = new Schema<IForumPost>(
  {
    universityId: {
      type: Schema.Types.ObjectId,
      ref: 'University',
      required: [true, 'University reference is required'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Post title is required'],
      trim: true,
      minlength: [3, 'Post title must be at least 3 characters'],
      maxlength: [180, 'Post title cannot exceed 180 characters'],
    },
    body: {
      type: String,
      required: [true, 'Post content is required'],
      trim: true,
      minlength: [5, 'Post content must be at least 5 characters'],
      maxlength: [10000, 'Post content cannot exceed 10,000 characters'],
    },
    category: {
      type: String,
      enum: FORUM_CATEGORIES,
      required: false,
      default: 'General',
      index: true,
    },
    flair: {
      type: String,
      enum: FORUM_FLAIRS,
      required: [true, 'Flair is required'],
      default: 'Discussion',
      index: true,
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
    replyCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: FORUM_POST_STATUSES,
      default: 'APPROVED',
      index: true,
    },
    moderationSource: {
      type: String,
      enum: ['AI', 'ADMIN', null],
      default: null,
    },
    moderationReason: {
      type: String,
      trim: true,
      maxlength: 300,
    },
    moderatedAt: {
      type: Date,
    },
    aiFlagReason: {
      type: String,
      trim: true,
      maxlength: 300,
    },
    editedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

ForumPostSchema.index({ universityId: 1, status: 1, createdAt: -1 });

ForumPostSchema.index({ universityId: 1, category: 1, flair: 1, createdAt: -1 });
ForumPostSchema.index({ universityId: 1, replyCount: -1, createdAt: -1 });

export const ForumPost: Model<IForumPost> =
  mongoose.models.ForumPost || mongoose.model<IForumPost>('ForumPost', ForumPostSchema);
