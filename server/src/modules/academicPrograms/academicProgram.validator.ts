import { z } from 'zod';
import {
  AcademicProgramLevel,
  AcademicProgramStatus,
} from '../../models/AcademicProgram.js';

export const createAcademicProgramSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Program name must be at least 2 characters')
    .max(160, 'Program name cannot exceed 160 characters'),
  code: z
    .string()
    .trim()
    .max(30, 'Program code cannot exceed 30 characters')
    .optional()
    .or(z.literal('')),
  level: z.nativeEnum(AcademicProgramLevel),
  faculty: z
    .string()
    .trim()
    .min(2, 'Faculty name is required')
    .max(160, 'Faculty name cannot exceed 160 characters'),
  totalSemesters: z.coerce
    .number()
    .int('Total semesters must be a whole number')
    .min(1, 'Total semesters must be at least 1')
    .max(16, 'Total semesters cannot exceed 16'),
  status: z
    .nativeEnum(AcademicProgramStatus)
    .default(AcademicProgramStatus.ACTIVE),
});

export const updateAcademicProgramSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Program name must be at least 2 characters')
    .max(160, 'Program name cannot exceed 160 characters')
    .optional(),
  code: z
    .string()
    .trim()
    .max(30, 'Program code cannot exceed 30 characters')
    .optional()
    .or(z.literal('')),
  level: z.nativeEnum(AcademicProgramLevel).optional(),
  faculty: z
    .string()
    .trim()
    .min(2, 'Faculty name is required')
    .max(160, 'Faculty name cannot exceed 160 characters')
    .optional(),
  totalSemesters: z.coerce
    .number()
    .int('Total semesters must be a whole number')
    .min(1, 'Total semesters must be at least 1')
    .max(16, 'Total semesters cannot exceed 16')
    .optional(),
  status: z.nativeEnum(AcademicProgramStatus).optional(),
});

export const createSchemeCourseSchema = z.object({
  semesterNumber: z.coerce
    .number()
    .int('Semester number must be a whole number')
    .min(1, 'Semester number must be at least 1')
    .max(16, 'Semester number cannot exceed 16'),
  courseCode: z
    .string()
    .trim()
    .min(2, 'Course code must be at least 2 characters')
    .max(30, 'Course code cannot exceed 30 characters'),
  courseTitle: z
    .string()
    .trim()
    .min(2, 'Course title must be at least 2 characters')
    .max(200, 'Course title cannot exceed 200 characters'),
  creditHours: z.coerce
    .number()
    .min(0, 'Credit hours cannot be negative')
    .max(12, 'Credit hours cannot exceed 12'),
});

export const updateSchemeCourseSchema = z.object({
  semesterNumber: z.coerce
    .number()
    .int('Semester number must be a whole number')
    .min(1, 'Semester number must be at least 1')
    .max(16, 'Semester number cannot exceed 16')
    .optional(),
  courseCode: z
    .string()
    .trim()
    .min(2, 'Course code must be at least 2 characters')
    .max(30, 'Course code cannot exceed 30 characters')
    .optional(),
  courseTitle: z
    .string()
    .trim()
    .min(2, 'Course title must be at least 2 characters')
    .max(200, 'Course title cannot exceed 200 characters')
    .optional(),
  creditHours: z.coerce
    .number()
    .min(0, 'Credit hours cannot be negative')
    .max(12, 'Credit hours cannot exceed 12')
    .optional(),
});
