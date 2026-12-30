import { z } from 'zod';
import { UserRole } from '../../constants/roles.js';

export const registerSchema = z
  .object({
    firstName: z
      .string({ required_error: 'First name is required' })
      .trim()
      .min(2, 'First name must be at least 2 characters')
      .max(50, 'First name cannot exceed 50 characters'),
    lastName: z
      .string({ required_error: 'Last name is required' })
      .trim()
      .min(2, 'Last name must be at least 2 characters')
      .max(50, 'Last name cannot exceed 50 characters'),
    email: z
      .string({ required_error: 'Email address is required' })
      .trim()
      .toLowerCase()
      .email('Please provide a valid university email address'),
    password: z
      .string({ required_error: 'Password is required' })
      .min(8, 'Password must be at least 8 characters long')
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
        'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character (@$!%*?&)'
      ),
    confirmPassword: z.string({ required_error: 'Please confirm your password' }),
    role: z.enum([UserRole.STUDENT, UserRole.TEACHER], {
      errorMap: (_issue, _ctx) => ({
        message:
          'Public registration is only permitted for Student or Teacher roles. Admin accounts cannot be created publicly.',
      }),
    }),
    phone: z
      .string()
      .trim()
      .min(7, 'Phone number must be at least 7 characters')
      .max(30, 'Phone number cannot exceed 30 characters')
      .optional(),
    startingYear: z.coerce
      .number()
      .int('Starting year must be a valid year')
      .min(1980, 'Starting year must be 1980 or later')
      .max(2040, 'Starting year cannot exceed 2040')
      .optional(),
    currentSemester: z
      .union([
        z.coerce.number().int().min(1, 'Semester must be between 1 and 8').max(12),
        z.string().trim().min(1).max(30),
      ])
      .optional(),
    rollNumber: z
      .string()
      .trim()
      .max(50, 'Roll number cannot exceed 50 characters')
      .optional(),
    department: z
      .string()
      .trim()
      .max(120, 'Department cannot exceed 120 characters')
      .optional(),
    universityId: z
      .string()
      .trim()
      .max(80, 'University ID cannot exceed 80 characters')
      .optional(),
    identifier: z
      .string()
      .trim()
      .max(50, 'Identifier cannot exceed 50 characters')
      .optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
  .superRefine((data, ctx) => {
    if (data.role === UserRole.STUDENT) {
      const roll = (data.rollNumber || data.identifier || '').trim();
      if (!/^\d{5}$/.test(roll)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['rollNumber'],
          message: 'Student roll number must be exactly 5 digits (e.g., 27194)',
        });
      }
    }

    if (data.role === UserRole.TEACHER) {
      const empId = (data.universityId || data.identifier || '').trim();
      if (!/^\d{5}$/.test(empId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['universityId'],
          message: 'Employee ID must be exactly 5 digits (e.g., 12345)',
        });
      }
    }
  });

export const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(1, 'Password cannot be empty'),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ required_error: 'Current password is required' })
      .min(1, 'Current password is required'),
    newPassword: z
      .string({ required_error: 'New password is required' })
      .min(8, 'New password must be at least 8 characters long')
      .max(128, 'New password cannot exceed 128 characters'),
    confirmPassword: z.string({ required_error: 'Please confirm your new password' }),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'New password and confirmation do not match',
    path: ['confirmPassword'],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'New password must be different from your current password',
    path: ['newPassword'],
  });

export const forgotPasswordSchema = z.object({
  rollNumberId: z
    .string({ required_error: 'Roll Number ID is required' })
    .trim()
    .regex(/^\d{5}$/, 'Roll Number ID must be your 5-digit roll number suffix (e.g. 27194)'),
  email: z
    .string({ required_error: 'Email address is required' })
    .trim()
    .toLowerCase()
    .email('Please provide a valid university email address'),
});

export const resetPasswordSchema = z
  .object({
    token: z
      .string({ required_error: 'Reset token is required' })
      .trim()
      .min(1, 'Reset token is required'),
    newPassword: z
      .string({ required_error: 'New password is required' })
      .min(8, 'New password must be at least 8 characters long')
      .max(128, 'New password cannot exceed 128 characters'),
    confirmPassword: z.string({ required_error: 'Please confirm your new password' }),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'New password and confirmation do not match',
    path: ['confirmPassword'],
  });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
