import bcrypt from 'bcryptjs';
import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import { UserRole, AccountStatus } from '../constants/roles.js';

export interface IUser extends Document {
  _id: Types.ObjectId;
  universityId: Types.ObjectId;
  email: string;
  passwordHash: string;
  role: UserRole;
  firstName: string;
  lastName: string;
  identifier?: string; // Roll number for student or Employee ID for teacher
  avatarUrl?: string;
  phone?: string;
  bio?: string;
  departmentName?: string;
  programName?: string;
  semesterLabel?: string;
  startingYear?: number;
  skills?: string[];
  isProfilePublic: boolean;
  socialLinks?: {
    github?: string;
    linkedin?: string;
    portfolio?: string;
  };
  status: AccountStatus;
  isEmailVerified: boolean;
  isApproved: boolean;
  hideNameInForum: boolean;
  resetPasswordToken?: string;
  resetPasswordExpires?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    universityId: {
      type: Schema.Types.ObjectId,
      ref: 'University',
      required: [true, 'University association is required'],
      index: true,
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false,
    },
    role: {
      type: String,
      enum: Object.values(UserRole),
      required: [true, 'User role is required'],
      index: true,
    },
    firstName: {
      type: String,
      required: [true, 'First name is required'],
      trim: true,
    },
    lastName: {
      type: String,
      required: [true, 'Last name is required'],
      trim: true,
    },
    identifier: {
      type: String,
      trim: true,
      index: true,
    },
    avatarUrl: {
      type: String,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 30,
    },
    bio: {
      type: String,
      trim: true,
      maxlength: 600,
    },
    departmentName: {
      type: String,
      trim: true,
      maxlength: 120,
    },
    programName: {
      type: String,
      trim: true,
      maxlength: 120,
    },
    semesterLabel: {
      type: String,
      trim: true,
      maxlength: 60,
    },
    startingYear: {
      type: Number,
      min: 1980,
      max: 2040,
    },
    skills: {
      type: [String],
      default: [],
    },
    isProfilePublic: {
      type: Boolean,
      default: true,
    },
    socialLinks: {
      github: { type: String, trim: true, maxlength: 300 },
      linkedin: { type: String, trim: true, maxlength: 300 },
      portfolio: { type: String, trim: true, maxlength: 300 },
    },
    status: {
      type: String,
      enum: Object.values(AccountStatus),
      default: AccountStatus.ACTIVE,
      index: true,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    isApproved: {
      type: Boolean,
      default: false,
      index: true,
    },
    hideNameInForum: {
      type: Boolean,
      default: false,
    },
    resetPasswordToken: {
      type: String,
      select: false,
    },
    resetPasswordExpires: {
      type: Date,
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        const record = ret as Record<string, any>;
        record.id = record._id.toString();
        record.universityId = record.universityId?.toString();
        delete record.passwordHash;
        delete record.resetPasswordToken;
        delete record.resetPasswordExpires;
        delete record.__v;
        return record;
      },
    },
  }
);

// Compound index: email must be unique within a university
UserSchema.index({ universityId: 1, email: 1 }, { unique: true });
// Fast filtering by university and approval status
UserSchema.index({ universityId: 1, isApproved: 1 });
// Global email index for fast lookup
UserSchema.index({ email: 1 });

UserSchema.pre('save', async function (next) {
  if (!this.isModified('passwordHash') || !this.passwordHash) {
    return next();
  }
  // Avoid double-hashing when pre-hashed by registration or seeders
  if (/^\$2[aby]\$\d{2}\$.{53}$/.test(this.passwordHash)) {
    return next();
  }
  const salt = await bcrypt.genSalt(12);
  this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
  next();
});

export const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
