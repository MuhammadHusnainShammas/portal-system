import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
} from 'lucide-react';
import { authService } from '../../services/authService.js';
import { RiphahLogo } from '../../components/common/RiphahLogo.js';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '../../components/ui/card.js';

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = (searchParams.get('token') || '').trim();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!successMsg) return;
    const timer = window.setTimeout(() => {
      navigate('/login', { replace: true });
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [successMsg, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (newPassword.length < 8) {
      setErrorMsg('New password must be at least 8 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('New password and confirmation do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const msg = await authService.resetPassword({
        token,
        newPassword,
        confirmPassword,
      });
      setSuccessMsg(msg);
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setErrorMsg(
        err?.response?.data?.message ||
          err?.message ||
          'Reset link is invalid or has expired. Please request a new one.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-[85vh] items-center justify-center px-4 py-10 riphah-watermark-overlay">
      <div className="relative z-10 w-full max-w-md space-y-6 animate-fade-in">
        <div className="space-y-2 text-center">
          <RiphahLogo variant="full" size="lg" />
          <p className="mt-1 text-xs text-text">
            Set a New Account Password
          </p>
        </div>

        <Card className="border-2 border-border bg-card shadow-sm">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="text-lg font-bold text-heading">Reset Password</CardTitle>
            <CardDescription className="text-xs text-text">
              Choose a strong password with at least 8 characters.
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-5">
            {!token ? (
              <div className="space-y-4 text-center py-2">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-danger/10 text-danger">
                  <AlertCircle className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-sm font-bold text-heading">Invalid Password Reset Link</h2>
                  <p className="text-xs text-text">
                    No reset token was found in this URL. Please request a new password reset link.
                  </p>
                </div>
                <Link
                  to="/forgot-password"
                  className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-main px-4 text-xs font-semibold text-white transition-colors hover:bg-main-hover"
                >
                  Request New Reset Link
                </Link>
              </div>
            ) : successMsg ? (
              <div className="space-y-4">
                <div className="flex items-start gap-2.5 rounded-xl border border-success/30 bg-success/10 p-4 text-xs text-success">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <div className="space-y-1">
                    <p className="font-bold">Password Updated</p>
                    <p className="leading-relaxed text-heading">{successMsg}</p>
                    <p className="text-[11px] text-text">Redirecting to Sign In shortly...</p>
                  </div>
                </div>

                <Link
                  to="/login"
                  className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-main px-4 text-xs font-semibold text-white transition-colors hover:bg-main-hover"
                >
                  Go to Login
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {errorMsg && (
                  <div className="space-y-2 rounded-lg border border-danger/30 bg-danger/10 p-3 text-xs font-medium text-danger">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                    <div>
                      <Link
                        to="/forgot-password"
                        className="inline-block text-[11px] font-semibold text-main hover:underline"
                      >
                        Request a fresh reset link &rarr;
                      </Link>
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-heading">
                    New Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text" />
                    <input
                      type={showNew ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="h-10 w-full rounded-lg border border-border bg-card pl-9 pr-10 text-sm text-heading dark:bg-[#1a1a1a] dark:border-[#262626] dark:text-[#ededed] dark:placeholder:text-[#71717a] dark:focus:border-[#3b82f6]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNew((prev) => !prev)}
                      aria-label={showNew ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-text hover:text-heading cursor-pointer"
                    >
                      {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-heading">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text" />
                    <input
                      type={showConfirm ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your new password"
                      className="h-10 w-full rounded-lg border border-border bg-card pl-9 pr-10 text-sm text-heading dark:bg-[#1a1a1a] dark:border-[#262626] dark:text-[#ededed] dark:placeholder:text-[#71717a] dark:focus:border-[#3b82f6]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((prev) => !prev)}
                      aria-label={showConfirm ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-text hover:text-heading cursor-pointer"
                    >
                      {showConfirm ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-main px-4 text-xs font-semibold text-white transition-colors hover:bg-main-hover cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Resetting Password...</span>
                    </>
                  ) : (
                    <>
                      <KeyRound className="h-4 w-4" />
                      <span>Reset Password</span>
                    </>
                  )}
                </button>
              </form>
            )}
          </CardContent>

          <CardFooter className="flex justify-center border-t border-border pt-4">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-text transition-colors hover:text-main"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Login</span>
            </Link>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
};
