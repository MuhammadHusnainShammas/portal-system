import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export interface IMilestoneTemplate extends Document {
  _id: Types.ObjectId;
  universityId: Types.ObjectId;
  title: string;
  description?: string;
  dueDate: Date;
  order: number;
  isActive: boolean;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const MilestoneTemplateSchema = new Schema<IMilestoneTemplate>(
  {
    universityId: {
      type: Schema.Types.ObjectId,
      ref: 'University',
      required: [true, 'University reference is required'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Milestone title is required'],
      trim: true,
      minlength: [2, 'Milestone title must be at least 2 characters'],
      maxlength: [180, 'Milestone title cannot exceed 180 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
      default: '',
    },
    dueDate: {
      type: Date,
      required: [true, 'Milestone due date is required'],
      index: true,
    },
    order: {
      type: Number,
      required: [true, 'Milestone order is required'],
      default: 1,
      min: [1, 'Milestone order must be at least 1'],
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        const record = ret as Record<string, any>;
        record.id = record._id.toString();
        if (record.universityId && typeof record.universityId === 'object' && record.universityId._bsontype === 'ObjectId') {
          record.universityId = record.universityId.toString();
        }
        if (record.createdBy && typeof record.createdBy === 'object' && record.createdBy._bsontype === 'ObjectId') {
          record.createdBy = record.createdBy.toString();
        }
        delete record.__v;
        return record;
      },
    },
  }
);

MilestoneTemplateSchema.index({ universityId: 1, isActive: 1, order: 1, dueDate: 1 });

export const MilestoneTemplate: Model<IMilestoneTemplate> =
  mongoose.models.MilestoneTemplate ||
  mongoose.model<IMilestoneTemplate>('MilestoneTemplate', MilestoneTemplateSchema);
