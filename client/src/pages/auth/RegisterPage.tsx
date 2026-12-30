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
import { AuthShell } from '../../components/auth/AuthShell.js';
import { cn } from '../../utils/cn.js';

const FALLBACK_DEPARTMENTS: PublicDepartmentOption[] = [
  { id: 'cs', name: 'Department of Computer Science', code: 'CS' },
  { id: 'se', name: 'Department of Software Engineering', code: 'SE' },
  { id: 'ee', name: 'Department of Electrical Engineering', code: 'EE' },
  { id: 'ms', name: 'Department of Management Sciences', code: 'MS' },
  {
    id: 'rahs',
    name: 'Department of Rehabilitation & Allied Health Sciences',
    code: 'RAHS',
  },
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
      if (!/^\d{5}$/.test((data.rollNumber || '').trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['rollNumber'],
          message: 'Student roll number must be exactly 5 digits (e.g., 27194)',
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
      if (!/^\d{5}$/.test((data.universityId || '').trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['universityId'],
          message: 'Employee ID must be exactly 5 digits (e.g., 12345)',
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
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [termsError, setTermsError] = useState<string | null>(null);
  const [showPolicyNote, setShowPolicyNote] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [departments, setDepartments] = useState<PublicDepartmentOption[]>(
    FALLBACK_DEPARTMENTS
  );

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
    setTermsError(null);
    const step1Valid = await trigger([
      'firstName',
      'lastName',
      'email',
      'phone',
      'role',
      'password',
      'confirmPassword',
    ]);

    if (!step1Valid) {
      if (!acceptedTerms) {
        setTermsError('Please agree to the Terms & Conditions and Privacy Policy');
      }
      return;
    }

    if (passwordValue !== confirmPasswordValue) {
      setError('confirmPassword', {
        type: 'manual',
        message: 'Passwords do not match',
      });
      return;
    }

    if (!acceptedTerms) {
      setTermsError('Please agree to the Terms & Conditions and Privacy Policy');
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
    'h-10.5 w-full rounded-xl border border-[#e2dcd0] bg-[#fcfbfa] text-sm text-[#0c2340] placeholder:text-[#9ca3af] transition-colors focus:border-[#0c2340] focus:bg-white focus:outline-none';

  return (
    <AuthShell maxWidthClass="max-w-[560px]">
      <div className="mb-5 text-center">
        <h1 className="font-serif text-[28px] font-semibold tracking-tight text-[#0c2340]">
          Academic Registration
        </h1>
        <p className="mt-1.5 text-sm text-[#6b7280]">
          Create your account to access the Riphah Academic Portal.
        </p>
      </div>

      {/* Stepper Header + Warm Orange Progress Bar */}
      <div className="mb-6 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#0c2340]">
            <span
              className={cn(
                'flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white',
                'bg-[#0c2340]'
              )}
            >
              {step > 1 ? <Check className="h-3 w-3" /> : '1'}
            </span>
            <span>
              {step === 1
                ? 'Step 1 of 2 — Account Details'
                : 'Step 1 — Account Details'}
            </span>
          </div>

          <div
            className={cn(
              'flex items-center gap-1.5 font-semibold',
              step === 2 ? 'text-[#0c2340]' : 'text-[#8a94a6]'
            )}
          >
            <span
              className={cn(
                'flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold',
                step === 2
                  ? 'bg-[#0c2340] text-white'
                  : 'border border-[#d8d0c3] bg-[#fdfaf6] text-[#8a94a6]'
              )}
            >
              2
            </span>
            <span>Step 2 — Academic Details</span>
          </div>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#efe9dd]">
          <div
            className={cn(
              'h-full rounded-full bg-[#d97706] transition-all duration-300',
              step === 1 ? 'w-1/2' : 'w-full'
            )}
          />
        </div>
      </div>

      {errorMessage && (
        <div className="mb-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {step === 1 ? (
          <>
            {/* Role Segmented Pill Toggle */}
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-[#16283f]">
                Register As *
              </span>
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#e7dfd3] bg-[#f7f3eb] p-1">
                <button
                  type="button"
                  onClick={() => handleRoleChange('STUDENT')}
                  className={cn(
                    'flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                    selectedRole === 'STUDENT'
                      ? 'bg-[#0c2340] text-white shadow-xs'
                      : 'text-[#5a6b7d] hover:text-[#0c2340]'
                  )}
                >
                  <GraduationCap className="h-3.5 w-3.5" />
                  <span>Student</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleChange('TEACHER')}
                  className={cn(
                    'flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                    selectedRole === 'TEACHER'
                      ? 'bg-[#0c2340] text-white shadow-xs'
                      : 'text-[#5a6b7d] hover:text-[#0c2340]'
                  )}
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>Teacher</span>
                </button>
              </div>
            </div>

            {/* First & Last Name */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-first-name"
                  className="mb-1.5 block text-xs font-semibold text-[#16283f]"
                >
                  First Name *
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8a94a6]" />
                  <input
                    id="reg-first-name"
                    type="text"
                    {...register('firstName')}
                    placeholder="e.g. Ali"
                    className={cn(inputClass, 'pl-10 pr-3')}
                  />
                </div>
                {errors.firstName && (
                  <p className="mt-1 text-xs text-red-600">{errors.firstName.message}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reg-last-name"
                  className="mb-1.5 block text-xs font-semibold text-[#16283f]"
                >
                  Last Name *
                </label>
                <input
                  id="reg-last-name"
                  type="text"
                  {...register('lastName')}
                  placeholder="e.g. Khan"
                  className={cn(inputClass, 'px-3.5')}
                />
                {errors.lastName && (
                  <p className="mt-1 text-xs text-red-600">{errors.lastName.message}</p>
                )}
              </div>
            </div>

            {/* Email & Phone */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-email"
                  className="mb-1.5 block text-xs font-semibold text-[#16283f]"
                >
                  Email *
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8a94a6]" />
                  <input
                    id="reg-email"
                    type="email"
                    {...register('email')}
                    placeholder="user@riphah.edu.pk"
                    className={cn(inputClass, 'pl-10 pr-3')}
                  />
                </div>
                {errors.email && (
                  <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reg-phone"
                  className="mb-1.5 block text-xs font-semibold text-[#16283f]"
                >
                  Phone *
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8a94a6]" />
                  <input
                    id="reg-phone"
                    type="tel"
                    {...register('phone')}
                    placeholder="+92 300 1234567"
                    className={cn(inputClass, 'pl-10 pr-3')}
                  />
                </div>
                {errors.phone && (
                  <p className="mt-1 text-xs text-red-600">{errors.phone.message}</p>
                )}
              </div>
            </div>

            {/* Password & Confirm Password */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-password"
                  className="mb-1.5 block text-xs font-semibold text-[#16283f]"
                >
                  Password *
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8a94a6]" />
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    {...register('password')}
                    placeholder="••••••••••••"
                    className={cn(inputClass, 'pl-10 pr-10')}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-3 text-[#8a94a6] hover:text-[#0c2340] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reg-confirm-password"
                  className="mb-1.5 block text-xs font-semibold text-[#16283f]"
                >
                  Confirm Password *
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8a94a6]" />
                  <input
                    id="reg-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    {...register('confirmPassword')}
                    placeholder="••••••••••••"
                    className={cn(inputClass, 'pl-10 pr-10')}
                  />
                  <button
                    type="button"
                    aria-label={
                      showConfirmPassword
                        ? 'Hide confirm password'
                        : 'Show confirm password'
                    }
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute right-3 top-3 text-[#8a94a6] hover:text-[#0c2340] cursor-pointer"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {errors.confirmPassword && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.confirmPassword.message}
                  </p>
                )}
              </div>
            </div>

            {/* Terms & Conditions / Privacy Policy Checkbox */}
            <div>
              <label className="flex items-start gap-2.5 text-xs text-[#4b5a6b] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => {
                    setAcceptedTerms(e.target.checked);
                    if (e.target.checked) setTermsError(null);
                  }}
                  className="mt-0.5 h-4 w-4 rounded border-[#d8d0c3] text-[#0c2340] accent-[#0c2340] cursor-pointer"
                />
                <span>
                  I agree to the{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setShowPolicyNote((prev) => !prev);
                    }}
                    className="font-semibold text-[#d97706] hover:underline cursor-pointer"
                  >
                    Terms &amp; Conditions
                  </button>{' '}
                  and{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setShowPolicyNote((prev) => !prev);
                    }}
                    className="font-semibold text-[#d97706] hover:underline cursor-pointer"
                  >
                    Privacy Policy
                  </button>
                  .
                </span>
              </label>
              {showPolicyNote && (
                <p className="mt-2 rounded-lg border border-[#efe9dd] bg-[#fdfaf6] px-3 py-2 text-[11px] leading-relaxed text-[#5a6b7d]">
                  Registration is restricted to Riphah International University students and faculty. Submitted academic details are used solely for portal verification and FYP coordination.
                </p>
              )}
              {termsError && (
                <p className="mt-1 text-xs text-red-600">{termsError}</p>
              )}
            </div>

            <button
              type="button"
              onClick={handleNextStep}
              className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0c2340] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#14345c] cursor-pointer"
            >
              <span>Next</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </>
        ) : (
          <>
            {selectedRole === 'STUDENT' ? (
              <>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="reg-student-year"
                      className="mb-1.5 block text-xs font-semibold text-[#16283f]"
                    >
                      Starting Year *
                    </label>
                    <div className="relative">
                      <Calendar className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8a94a6]" />
                      <select
                        id="reg-student-year"
                        {...register('startingYear', { valueAsNumber: true })}
                        className={cn(inputClass, 'pl-10 pr-3')}
                      >
                        {STUDENT_YEARS.map((yr) => (
                          <option key={yr} value={yr}>
                            {yr}
                          </option>
                        ))}
                      </select>
                    </div>
                    {errors.startingYear && (
                      <p className="mt-1 text-xs text-red-600">
                        {errors.startingYear.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="reg-semester"
                      className="mb-1.5 block text-xs font-semibold text-[#16283f]"
                    >
                      Current Semester *
                    </label>
                    <select
                      id="reg-semester"
                      {...register('currentSemester', { valueAsNumber: true })}
                      className={cn(inputClass, 'px-3.5')}
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                        <option key={sem} value={sem}>
                          Semester {sem}
                        </option>
                      ))}
                    </select>
                    {errors.currentSemester && (
                      <p className="mt-1 text-xs text-red-600">
                        {errors.currentSemester.message}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-roll"
                    className="mb-1.5 block text-xs font-semibold text-[#16283f]"
                  >
                    Roll Number (5-Digit ID) *
                  </label>
                  <div className="relative">
                    <Hash className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8a94a6]" />
                    <input
                      id="reg-roll"
                      type="text"
                      inputMode="numeric"
                      maxLength={5}
                      {...register('rollNumber', {
                        onChange: (e) => {
                          e.target.value = e.target.value.replace(/\D/g, '').slice(0, 5);
                        },
                      })}
                      placeholder="e.g. 27194"
                      className={cn(inputClass, 'pl-10 pr-3')}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-[#8a94a6]">
                    Enter only your 5-digit numeric Roll Number (e.g., 27194).
                  </p>
                  {errors.rollNumber && (
                    <p className="mt-1 text-xs text-red-600">
                      {errors.rollNumber.message}
                    </p>
                  )}
                </div>
              </>
            ) : (
              <>
                <div>
                  <label
                    htmlFor="reg-teacher-year"
                    className="mb-1.5 block text-xs font-semibold text-[#16283f]"
                  >
                    Joining / Starting Year *
                  </label>
                  <div className="relative">
                    <Calendar className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8a94a6]" />
                    <select
                      id="reg-teacher-year"
                      {...register('startingYear', { valueAsNumber: true })}
                      className={cn(inputClass, 'pl-10 pr-3')}
                    >
                      {TEACHER_YEARS.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>
                  {errors.startingYear && (
                    <p className="mt-1 text-xs text-red-600">
                      {errors.startingYear.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="reg-uni-id"
                    className="mb-1.5 block text-xs font-semibold text-[#16283f]"
                  >
                    Employee ID (5-Digit ID) *
                  </label>
                  <div className="relative">
                    <Hash className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8a94a6]" />
                    <input
                      id="reg-uni-id"
                      type="text"
                      inputMode="numeric"
                      maxLength={5}
                      {...register('universityId', {
                        onChange: (e) => {
                          e.target.value = e.target.value.replace(/\D/g, '').slice(0, 5);
                        },
                      })}
                      placeholder="e.g. 12345"
                      className={cn(inputClass, 'pl-10 pr-3')}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-[#8a94a6]">
                    Enter only your 5-digit numeric Employee ID (e.g., 12345).
                  </p>
                  {errors.universityId && (
                    <p className="mt-1 text-xs text-red-600">
                      {errors.universityId.message}
                    </p>
                  )}
                </div>
              </>
            )}

            {/* Department Dropdown */}
            <div>
              <label
                htmlFor="reg-dept"
                className="mb-1.5 block text-xs font-semibold text-[#16283f]"
              >
                Department *
              </label>
              <div className="relative">
                <Building2 className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8a94a6]" />
                <select
                  id="reg-dept"
                  {...register('department')}
                  className={cn(inputClass, 'pl-10 pr-3')}
                >
                  {departments.map((dept) => (
                    <option key={dept.id || dept.name} value={dept.name}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              </div>
              {errors.department && (
                <p className="mt-1 text-xs text-red-600">{errors.department.message}</p>
              )}
            </div>

            {/* Step 2 Navigation Buttons */}
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null);
                  setStep(1);
                }}
                disabled={isSubmitting}
                className="flex h-11 items-center gap-1.5 rounded-xl border border-[#e2dcd0] bg-white px-4 text-sm font-semibold text-[#0c2340] transition-colors hover:bg-[#fdfaf6] disabled:opacity-60 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#0c2340] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#14345c] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                <span>
                  {isSubmitting ? 'Creating Account...' : 'Create Account'}
                </span>
                {!isSubmitting && <ArrowRight className="h-4 w-4" />}
              </button>
            </div>
          </>
        )}
      </form>

      <p className="mt-5 text-center text-xs text-[#6b7280]">
        Already have an account?{' '}
        <Link
          to="/login"
          className="font-semibold text-[#d97706] hover:text-[#b45309] hover:underline"
        >
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
};
