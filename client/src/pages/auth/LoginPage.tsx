import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore, getRoleDashboardPath } from '../../store/useAuthStore.js';
import { authService } from '../../services/authService.js';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Lock,
  Mail,
} from 'lucide-react';
import { AuthShell } from '../../components/auth/AuthShell.js';

const loginFormSchema = z.object({
  email: z.string().email('Please enter a valid university email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormData = z.infer<typeof loginFormSchema>;

export const LoginPage: React.FC = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { setAuth } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  const registeredMessage =
    location.state?.registeredMessage || location.state?.message;

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (data: LoginFormData) => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const result = await authService.login(data);
      setAuth(result.user, result.accessToken);

      const targetPath = getRoleDashboardPath(result.user.role);
      navigate(targetPath, { replace: true });
    } catch (err: any) {
      setErrorMessage(
        err.response?.data?.message || err.message || 'Invalid email or password'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFillDemo = (email: string, pass: string) => {
    setValue('email', email, { shouldValidate: true });
    setValue('password', pass, { shouldValidate: true });
  };

  return (
    <AuthShell maxWidthClass="max-w-[440px]">
      <div className="mb-6 text-center">
        <h1 className="font-serif text-[28px] font-semibold tracking-tight text-[#0c2340]">
          Welcome Back
        </h1>
        <p className="mt-1.5 text-sm text-[#6b7280]">
          Sign in to your Riphah APMS Academic Portal account to continue.
        </p>
      </div>

      {registeredMessage && !errorMessage && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <div className="space-y-0.5">
            <p className="font-semibold">Registration Complete</p>
            <p>{registeredMessage}</p>
          </div>
        </div>
      )}

      {errorMessage && (
        <div
          className={`mb-5 flex items-start gap-2.5 rounded-xl border p-3 text-xs ${
            errorMessage.toLowerCase().includes('pending admin approval') ||
            errorMessage.toLowerCase().includes('pending approval')
              ? 'border-amber-200 bg-amber-50 text-amber-900'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {errorMessage.toLowerCase().includes('pending admin approval') ||
          errorMessage.toLowerCase().includes('pending approval') ? (
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          )}
          <div className="space-y-0.5">
            <p className="font-semibold">
              {errorMessage.toLowerCase().includes('pending admin approval') ||
              errorMessage.toLowerCase().includes('pending approval')
                ? 'Account Pending Admin Approval'
                : 'Authentication Failed'}
            </p>
            <p>{errorMessage}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block text-xs font-semibold text-[#16283f]"
          >
            University Email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8a94a6]" />
            <input
              id="login-email"
              type="email"
              {...register('email')}
              placeholder="student@riphah.edu.pk"
              className="h-10.5 w-full rounded-xl border border-[#e2dcd0] bg-[#fcfbfa] pl-10 pr-3.5 text-sm text-[#0c2340] placeholder:text-[#9ca3af] transition-colors focus:border-[#0c2340] focus:bg-white focus:outline-none"
            />
          </div>
          {errors.email && (
            <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
          )}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold text-[#16283f]"
            >
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-semibold text-[#d97706] hover:text-[#b45309] hover:underline"
            >
              Forgot Password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8a94a6]" />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              {...register('password')}
              placeholder="••••••••••••"
              className="h-10.5 w-full rounded-xl border border-[#e2dcd0] bg-[#fcfbfa] pl-10 pr-10 text-sm text-[#0c2340] placeholder:text-[#9ca3af] transition-colors focus:border-[#0c2340] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword(!showPassword)}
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

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0c2340] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#14345c] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
        >
          <span>{isSubmitting ? 'Signing In...' : 'Sign In'}</span>
          {!isSubmitting && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-[#6b7280]">
        Don&apos;t have an account?{' '}
        <Link
          to="/register"
          className="font-semibold text-[#d97706] hover:text-[#b45309] hover:underline"
        >
          Create an Account
        </Link>
      </p>

      {/* Quick Demo Access */}
      <div className="mt-6 border-t border-[#efe9dd] pt-5">
        <p className="mb-3 text-center text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8a94a6]">
          Quick Demo Access
        </p>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => handleFillDemo('student@nust.edu.pk', 'Student@2026!')}
            className="h-9 rounded-lg border border-[#e2dcd0] bg-white text-xs font-semibold text-[#0c2340] transition-colors hover:border-[#0c2340] hover:bg-[#fdfaf6] cursor-pointer"
          >
            Student
          </button>
          <button
            type="button"
            onClick={() => handleFillDemo('teacher@nust.edu.pk', 'Teacher@2026!')}
            className="h-9 rounded-lg border border-[#e2dcd0] bg-white text-xs font-semibold text-[#0c2340] transition-colors hover:border-[#0c2340] hover:bg-[#fdfaf6] cursor-pointer"
          >
            Faculty
          </button>
          <button
            type="button"
            onClick={() => handleFillDemo('admin@nust.edu.pk', 'Admin@Secure2026!')}
            className="h-9 rounded-lg border border-[#e2dcd0] bg-white text-xs font-semibold text-[#0c2340] transition-colors hover:border-[#0c2340] hover:bg-[#fdfaf6] cursor-pointer"
          >
            Admin
          </button>
        </div>
      </div>
    </AuthShell>
  );
};
