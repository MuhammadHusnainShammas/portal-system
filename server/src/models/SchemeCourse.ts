import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export interface ISchemeCourse extends Document {
  _id: Types.ObjectId;
  universityId: Types.ObjectId;
  programId: Types.ObjectId;
  semesterNumber: number;
  courseCode: string;
  courseTitle: string;
  creditHours: number;
  isCore?: boolean;
  isThesisAlt?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const SchemeCourseSchema = new Schema<ISchemeCourse>(
  {
    universityId: {
      type: Schema.Types.ObjectId,
      ref: 'University',
      required: [true, 'University association is required'],
      index: true,
    },
    programId: {
      type: Schema.Types.ObjectId,
      ref: 'AcademicProgram',
      required: [true, 'Academic program association is required'],
      index: true,
    },
    semesterNumber: {
      type: Number,
      required: [true, 'Semester number is required'],
      min: [1, 'Semester number must be at least 1'],
      max: [16, 'Semester number cannot exceed 16'],
    },
    courseCode: {
      type: String,
      required: [true, 'Course code is required'],
      uppercase: true,
      trim: true,
      minlength: [2, 'Course code must be at least 2 characters'],
      maxlength: [30, 'Course code cannot exceed 30 characters'],
    },
    courseTitle: {
      type: String,
      required: [true, 'Course title is required'],
      trim: true,
      minlength: [2, 'Course title must be at least 2 characters'],
      maxlength: [200, 'Course title cannot exceed 200 characters'],
    },
    creditHours: {
      type: Number,
      required: [true, 'Credit hours are required'],
      min: [0, 'Credit hours cannot be negative'],
      max: [12, 'Credit hours cannot exceed 12'],
    },
    isCore: {
      type: Boolean,
      default: false,
    },
    isThesisAlt: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        const record = ret as Record<string, any>;
        record.id = record._id.toString();
        record.universityId = record.universityId?.toString();
        record.programId = record.programId?.toString();
        delete record.__v;
        return record;
      },
    },
  }
);

SchemeCourseSchema.index({ programId: 1, semesterNumber: 1 });
SchemeCourseSchema.index({ universityId: 1, programId: 1 });

export const SchemeCourse: Model<ISchemeCourse> =
  mongoose.models.SchemeCourse ||
  mongoose.model<ISchemeCourse>('SchemeCourse', SchemeCourseSchema);
