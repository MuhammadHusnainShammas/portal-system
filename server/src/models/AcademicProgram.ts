import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export enum AcademicProgramLevel {
  UNDERGRADUATE = 'UNDERGRADUATE',
  POSTGRADUATE = 'POSTGRADUATE',
}

export enum AcademicProgramStatus {
  ACTIVE = 'ACTIVE',
  UPCOMING = 'UPCOMING',
}

export interface IAcademicProgram extends Document {
  _id: Types.ObjectId;
  universityId: Types.ObjectId;
  name: string;
  code?: string;
  level: AcademicProgramLevel;
  faculty: string;
  totalSemesters: number;
  status: AcademicProgramStatus;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

const AcademicProgramSchema = new Schema<IAcademicProgram>(
  {
    universityId: {
      type: Schema.Types.ObjectId,
      ref: 'University',
      required: [true, 'University association is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Program name is required'],
      trim: true,
      minlength: [2, 'Program name must be at least 2 characters'],
      maxlength: [160, 'Program name cannot exceed 160 characters'],
    },
    code: {
      type: String,
      uppercase: true,
      trim: true,
      maxlength: [30, 'Program code cannot exceed 30 characters'],
    },
    level: {
      type: String,
      enum: Object.values(AcademicProgramLevel),
      required: [true, 'Program level is required'],
      index: true,
    },
    faculty: {
      type: String,
      required: [true, 'Faculty name is required'],
      trim: true,
      maxlength: [160, 'Faculty name cannot exceed 160 characters'],
      index: true,
    },
    totalSemesters: {
      type: Number,
      required: [true, 'Total semesters is required'],
      min: [1, 'Must have at least 1 semester'],
      max: [16, 'Total semesters cannot exceed 16'],
    },
    status: {
      type: String,
      enum: Object.values(AcademicProgramStatus),
      default: AcademicProgramStatus.ACTIVE,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        const record = ret as Record<string, any>;
        record.id = record._id.toString();
        record.universityId = record.universityId?.toString();
        delete record.__v;
        return record;
      },
    },
  }
);

AcademicProgramSchema.index({ universityId: 1, level: 1, status: 1 });
AcademicProgramSchema.index({ universityId: 1, faculty: 1 });

export const AcademicProgram: Model<IAcademicProgram> =
  mongoose.models.AcademicProgram ||
  mongoose.model<IAcademicProgram>('AcademicProgram', AcademicProgramSchema);
