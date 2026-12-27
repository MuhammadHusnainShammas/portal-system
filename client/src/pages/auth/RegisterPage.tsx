import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  Eye,
  EyeOff,
  GraduationCap,
  Hash,
  Lock,
  Mail,
  Phone,
  User,
  Users,
} from 'lucide-react';
import { authService } from '../../services/authService.js';
import { PublicDepartmentOption } from '../../types/auth.js';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '../../components/ui/card.js';
import { Button } from '../../components/ui/button.js';
import { RiphahLogo } from '../../components/common/RiphahLogo.js';
import { cn } from '../../utils/cn.js';

const FALLBACK_DEPARTMENTS: PublicDepartmentOption[] = [
  { id: 'cs', name: 'Department of Computer Science', code: 'CS' },
  { id: 'se', name: 'Department of Software Engineering', code: 'SE' },
  { id: 'ee', name: 'Department of Electrical Engineering', code: 'EE' },
  { id: 'ms', name: 'Department of Management Sciences', code: 'MS' },
  { id: 'rahs', name: 'Department of Rehabilitation & Allied Health Sciences', code: 'RAHS' },
  { id: 'ssh', name: 'Department of Social Sciences & Humanities', code: 'SSH' },
];

const CURRENT_YEAR = new Date().getFullYear();
const STUDENT_YEARS = Array.from({ length: 8 }, (_, idx) => CURRENT_YEAR + 1 - idx);
const TEACHER_YEARS = Array.from({ length: 20 }, (_, idx) => CURRENT_YEAR + 1 - idx);

const registerWizardSchema = z
  .object({
    firstName: z.string().trim().min(2, 'First name must be at least 2 characters'),
    lastName: z.string().trim().min(2, 'Last name must be at least 2 characters'),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Please enter a valid university email address'),
    phone: z
      .string()
      .trim()
      .min(7, 'Please enter a valid phone number')
      .max(30, 'Phone number is too long'),
    role: z.enum(['STUDENT', 'TEACHER']),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
        'Must contain 1 uppercase, 1 lowercase, 1 number, and 1 special symbol (@$!%*?&)'
      ),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
    startingYear: z.coerce
      .number()
      .int('Please select a valid starting year')
      .min(1980)
      .max(2040),
    department: z.string().trim().min(2, 'Please select your department'),
    currentSemester: z.coerce.number().int().min(1).max(8).optional(),
    rollNumber: z.string().trim().optional(),
    universityId: z.string().trim().optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
  .superRefine((data, ctx) => {
    if (data.role === 'STUDENT') {
      if (!data.rollNumber || data.rollNumber.trim().length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['rollNumber'],
          message: 'Student roll number is required',
        });
      }
      if (!data.currentSemester || data.currentSemester < 1 || data.currentSemester > 8) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['currentSemester'],
          message: 'Please select your current semester',
        });
      }
    }

    if (data.role === 'TEACHER') {
      if (!data.universityId || data.universityId.trim().length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['universityId'],
          message: 'Employee / University ID is required',
        });
      }
    }
  });

type RegisterWizardData = z.infer<typeof registerWizardSchema>;

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [departments, setDepartments] = useState<PublicDepartmentOption[]>(FALLBACK_DEPARTMENTS);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    clearErrors,
    trigger,
    formState: { errors },
  } = useForm<RegisterWizardData>({
    resolver: zodResolver(registerWizardSchema),
    shouldUnregister: false,
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      role: 'STUDENT',
      password: '',
      confirmPassword: '',
      startingYear: CURRENT_YEAR,
      department: FALLBACK_DEPARTMENTS[0].name,
      currentSemester: 1,
      rollNumber: '',
      universityId: '',
    },
  });

  const selectedRole = watch('role');
  const passwordValue = watch('password');
  const confirmPasswordValue = watch('confirmPassword');

  useEffect(() => {
    authService
      .getPublicDepartments()
      .then((list) => {
        if (list && list.length > 0) {
          setDepartments(list);
          setValue('department', list[0].name);
        }
      })
      .catch(() => {
        // Keep fallback Riphah departments cleanly
      });
  }, [setValue]);

  const handleRoleChange = (role: 'STUDENT' | 'TEACHER') => {
    setValue('role', role, { shouldValidate: false });
    clearErrors(['rollNumber', 'currentSemester', 'universityId']);
  };

  const handleNextStep = async () => {
    setErrorMessage(null);
    const step1Valid = await trigger([
      'firstName',
      'lastName',
      'email',
      'phone',
      'role',
      'password',
      'confirmPassword',
    ]);

    if (!step1Valid) return;

    if (passwordValue !== confirmPasswordValue) {
      setError('confirmPassword', {
        type: 'manual',
        message: 'Passwords do not match',
      });
      return;
    }

    setStep(2);
  };

  const onSubmit = async (data: RegisterWizardData) => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const result = await authService.register({
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone,
        password: data.password,
        confirmPassword: data.confirmPassword,
        role: data.role,
        startingYear: Number(data.startingYear),
        department: data.department,
        ...(data.role === 'STUDENT'
          ? {
              currentSemester: Number(data.currentSemester),
              rollNumber: data.rollNumber?.trim(),
              identifier: data.rollNumber?.trim(),
            }
          : {
              universityId: data.universityId?.trim(),
              identifier: data.universityId?.trim(),
            }),
      });

      navigate('/login', {
        replace: true,
        state: {
          registeredMessage:
            result.message ||
            'Registration successful. Your account is pending admin approval. You can log in once an administrator approves your account.',
        },
      });
    } catch (err: any) {
      setErrorMessage(
        err.response?.data?.message || err.message || 'Registration failed'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass =
    'h-10 w-full rounded-lg border border-border bg-card text-sm text-heading placeholder:text-text focus:border-main focus:outline-none dark:bg-[#1a1a1a] dark:border-[#262626] dark:text-[#ededed] dark:placeholder:text-[#71717a] dark:focus:border-[#3b82f6]';

  return (
    <div className="flex min-h-[85vh] items-center justify-center px-4 py-10 riphah-watermark-overlay">
      <div className="relative z-10 w-full max-w-lg space-y-6 animate-fade-in">
        <div className="space-y-2 text-center">
          <RiphahLogo variant="full" size="lg" />
          <p className="mt-1 text-xs text-text">
            Riphah International University Portal — Student &amp; Faculty Onboarding
          </p>
        </div>

        <Card className="border-border shadow-xl dark:border-border riphah-glass">
          <CardHeader className="space-y-4 border-b border-border pb-4">
            <div>
              <CardTitle className="text-lg font-bold text-heading">
                Academic Registration
              </CardTitle>
              <CardDescription className="mt-0.5 text-xs text-text">
                {step === 1
                  ? 'Step 1 of 2: Account Details'
                  : `Step 2 of 2: ${selectedRole === 'STUDENT' ? 'Student' : 'Faculty'} Academic Details`}
              </CardDescription>
            </div>

            {/* 2-Step Progress Indicator */}
            <div className="grid grid-cols-2 gap-2.5">
              <div
                className={cn(
                  'flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors',
                  step === 1
                    ? 'border-main bg-main/10 text-main'
                    : 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-400'
                )}
              >
                <span
                  className={cn(
                    'flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold',
                    step === 1
                      ? 'bg-main text-white'
                      : 'bg-emerald-600 text-white'
                  )}
                >
                  {step > 1 ? <Check className="h-3 w-3" /> : '1'}
                </span>
                <span className="truncate">Account Details</span>
              </div>

              <div
                className={cn(
                  'flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors',
                  step === 2
                    ? 'border-main bg-main/10 text-main'
                    : 'border-border bg-bg text-text'
                )}
              >
                <span
                  className={cn(
                    'flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold',
                    step === 2
                      ? 'bg-main text-white'
                      : 'bg-card text-text border border-border'
                  )}
                >
                  2
                </span>
                <span className="truncate">Academic Details</span>
              </div>
            </div>
          </CardHeader>

          <CardContent className="pt-5">
            {errorMessage && (
              <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-500/25 dark:bg-red-500/15 dark:text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {step === 1 ? (
                <>
                  {/* Role Segmented Control (Student / Teacher only) */}
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-heading">
                      Register As *
                    </label>
                    <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-border bg-bg p-1">
                      <button
                        type="button"
                        onClick={() => handleRoleChange('STUDENT')}
                        className={cn(
                          'flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-all cursor-pointer',
                          selectedRole === 'STUDENT'
                            ? 'bg-card text-main shadow-xs'
                            : 'text-text hover:text-heading'
                        )}
                      >
                        <GraduationCap className="h-3.5 w-3.5" />
                        <span>Student</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRoleChange('TEACHER')}
                        className={cn(
                          'flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-all cursor-pointer',
                          selectedRole === 'TEACHER'
                            ? 'bg-card text-main shadow-xs'
                            : 'text-text hover:text-heading'
                        )}
                      >
                        <Users className="h-3.5 w-3.5" />
                        <span>Teacher</span>
                      </button>
                    </div>
                  </div>

                  {/* First & Last Name */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-heading">
                        First Name *
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-text" />
                        <input
                          type="text"
                          {...register('firstName')}
                          placeholder="e.g. Ali"
                          className={cn(inputClass, 'pl-9 pr-3')}
                        />
                      </div>
                      {errors.firstName && (
                        <p className="mt-1 text-[11px] text-danger">{errors.firstName.message}</p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-heading">
                        Last Name *
                      </label>
                      <input
                        type="text"
                        {...register('lastName')}
                        placeholder="e.g. Khan"
                        className={cn(inputClass, 'px-3')}
                      />
                      {errors.lastName && (
                        <p className="mt-1 text-[11px] text-danger">{errors.lastName.message}</p>
                      )}
                    </div>
                  </div>

                  {/* Email & Phone */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-heading">
                        Email *
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-text" />
                        <input
                          type="email"
                          {...register('email')}
                          placeholder="user@riphah.edu.pk"
                          className={cn(inputClass, 'pl-9 pr-3')}
                        />
                      </div>
                      {errors.email && (
                        <p className="mt-1 text-[11px] text-danger">{errors.email.message}</p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-heading">
                        Phone Number *
                      </label>
                      <div className="relative">
                        <Phone className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-text" />
                        <input
                          type="tel"
                          {...register('phone')}
                          placeholder="+92 300 1234567"
                          className={cn(inputClass, 'pl-9 pr-3')}
                        />
                      </div>
                      {errors.phone && (
                        <p className="mt-1 text-[11px] text-danger">{errors.phone.message}</p>
                      )}
                    </div>
                  </div>

                  {/* Password & Confirm Password */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-heading">
                        Password *
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-text" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          {...register('password')}
                          placeholder="••••••••••••"
                          className={cn(inputClass, 'pl-9 pr-9')}
                        />
                        <button
                          type="button"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          onClick={() => setShowPassword((prev) => !prev)}
                          className="absolute right-2.5 top-3 text-text hover:text-heading cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      {errors.password && (
                        <p className="mt-1 text-[11px] text-danger">{errors.password.message}</p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-heading">
                        Confirm Password *
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-text" />
                        <input
                          type={showConfirmPassword ? 'text' : 'password'}
                          {...register('confirmPassword')}
                          placeholder="••••••••••••"
                          className={cn(inputClass, 'pl-9 pr-9')}
                        />
                        <button
                          type="button"
                          aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                          onClick={() => setShowConfirmPassword((prev) => !prev)}
                          className="absolute right-2.5 top-3 text-text hover:text-heading cursor-pointer"
                        >
                          {showConfirmPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                      {errors.confirmPassword && (
                        <p className="mt-1 text-[11px] text-danger">
                          {errors.confirmPassword.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <Button
                    type="button"
                    onClick={handleNextStep}
                    className="mt-2 flex w-full items-center justify-center gap-2 font-semibold"
                  >
                    <span>Next</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </>
              ) : (
                <>
                  {selectedRole === 'STUDENT' ? (
                    <>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-heading">
                            Starting Year *
                          </label>
                          <div className="relative">
                            <Calendar className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-text" />
                            <select
                              {...register('startingYear', { valueAsNumber: true })}
                              className={cn(inputClass, 'pl-9 pr-3')}
                            >
                              {STUDENT_YEARS.map((yr) => (
                                <option key={yr} value={yr}>
                                  {yr}
                                </option>
                              ))}
                            </select>
                          </div>
                          {errors.startingYear && (
                            <p className="mt-1 text-[11px] text-danger">
                              {errors.startingYear.message}
                            </p>
                          )}
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-semibold text-heading">
                            Current Semester *
                          </label>
                          <select
                            {...register('currentSemester', { valueAsNumber: true })}
                            className={cn(inputClass, 'px-3')}
                          >
                            {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                              <option key={sem} value={sem}>
                                Semester {sem}
                              </option>
                            ))}
                          </select>
                          {errors.currentSemester && (
                            <p className="mt-1 text-[11px] text-danger">
                              {errors.currentSemester.message}
                            </p>
                          )}
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-heading">
                          Roll Number *
                        </label>
                        <div className="relative">
                          <Hash className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-text" />
                          <input
                            type="text"
                            {...register('rollNumber')}
                            placeholder="e.g. 2023-CS-102 or 27194"
                            className={cn(inputClass, 'pl-9 pr-3')}
                          />
                        </div>
                        {errors.rollNumber && (
                          <p className="mt-1 text-[11px] text-danger">
                            {errors.rollNumber.message}
                          </p>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-heading">
                          Joining / Starting Year *
                        </label>
                        <div className="relative">
                          <Calendar className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-text" />
                          <select
                            {...register('startingYear', { valueAsNumber: true })}
                            className={cn(inputClass, 'pl-9 pr-3')}
                          >
                            {TEACHER_YEARS.map((yr) => (
                              <option key={yr} value={yr}>
                                {yr}
                              </option>
                            ))}
                          </select>
                        </div>
                        {errors.startingYear && (
                          <p className="mt-1 text-[11px] text-danger">
                            {errors.startingYear.message}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-heading">
                          University ID *
                        </label>
                        <div className="relative">
                          <Hash className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-text" />
                          <input
                            type="text"
                            {...register('universityId')}
                            placeholder="e.g. FAC-CS-022"
                            className={cn(inputClass, 'pl-9 pr-3')}
                          />
                        </div>
                        {errors.universityId && (
                          <p className="mt-1 text-[11px] text-danger">
                            {errors.universityId.message}
                          </p>
                        )}
                      </div>
                    </>
                  )}

                  {/* Department Dropdown */}
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-heading">
                      Department *
                    </label>
                    <div className="relative">
                      <Building2 className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-text" />
                      <select
                        {...register('department')}
                        className={cn(inputClass, 'pl-9 pr-3')}
                      >
                        {departments.map((dept) => (
                          <option key={dept.id || dept.name} value={dept.name}>
                            {dept.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    {errors.department && (
                      <p className="mt-1 text-[11px] text-danger">{errors.department.message}</p>
                    )}
                  </div>

                  {/* Step 2 Navigation Buttons */}
                  <div className="flex items-center gap-3 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setErrorMessage(null);
                        setStep(1);
                      }}
                      disabled={isSubmitting}
                      className="flex items-center gap-1.5"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span>Back</span>
                    </Button>

                    <Button
                      type="submit"
                      disabled={isSubmitting}
                      className="flex-1 font-semibold"
                    >
                      {isSubmitting ? 'Creating Account...' : 'Create Account'}
                    </Button>
                  </div>
                </>
              )}
            </form>
          </CardContent>

          <CardFooter className="flex flex-col border-t border-border pt-4 text-center text-xs text-text">
            <p>
              Already registered?{' '}
              <Link to="/login" className="font-semibold text-main hover:underline">
                Sign in to your account
              </Link>
            </p>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
};
