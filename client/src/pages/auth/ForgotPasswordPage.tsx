import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Hash,
  Loader2,
  Mail,
  Send,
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

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ForgotPasswordPage: React.FC = () => {
  const [rollNumberId, setRollNumberId] = useState('');
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanRoll = rollNumberId.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!/^\d{5}$/.test(cleanRoll)) {
      setErrorMsg('Please enter your 5-digit Roll Number ID (e.g. 27194).');
      return;
    }

    if (!EMAIL_REGEX.test(cleanEmail)) {
      setErrorMsg('Please enter a valid university email address.');
      return;
    }

    setIsSubmitting(true);
    try {
      const msg = await authService.forgotPassword({
        rollNumberId: cleanRoll,
        email: cleanEmail,
      });
      setSuccessMsg(msg);
    } catch (err: any) {
      setErrorMsg(
        err?.response?.data?.message ||
          err?.message ||
          'Unable to process your request right now. Please try again.'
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
            Account Verification &amp; Password Recovery
          </p>
        </div>

        <Card className="border-2 border-border bg-card shadow-sm">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="text-lg font-bold text-heading">Forgot Password</CardTitle>
            <CardDescription className="text-xs text-text">
              Enter your 5-digit Roll Number ID and registered email to receive a reset link.
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-5">
            {successMsg ? (
              <div className="space-y-4">
                <div className="flex items-start gap-2.5 rounded-xl border border-success/30 bg-success/10 p-4 text-xs text-success">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <div className="space-y-1">
                    <p className="font-bold">Reset Link Dispatched</p>
                    <p className="leading-relaxed text-heading">{successMsg}</p>
                    <p className="text-[11px] text-text">
                      The link expires in 30 minutes and can only be used once. Please check your
                      inbox and spam folder.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSuccessMsg(null);
                    setErrorMsg(null);
                  }}
                  className="h-9 w-full rounded-lg border border-border bg-card text-xs font-semibold text-heading transition-colors hover:bg-bg cursor-pointer"
                >
                  Send Another Request
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {errorMsg && (
                  <div className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/10 p-3 text-xs font-medium text-danger">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-heading">
                    Roll Number ID
                  </label>
                  <div className="relative">
                    <Hash className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text" />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={5}
                      value={rollNumberId}
                      onChange={(e) =>
                        setRollNumberId(e.target.value.replace(/\D/g, '').slice(0, 5))
                      }
                      placeholder="e.g. 27194"
                      className="h-10 w-full rounded-lg border border-border bg-card pl-9 pr-3 font-mono text-sm text-heading dark:bg-[#1a1a1a] dark:border-[#262626] dark:text-[#ededed] dark:placeholder:text-[#71717a] dark:focus:border-[#3b82f6]"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-text">
                    Enter the 5-digit roll number suffix (for example, 27194 from 2022-CS-27194).
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-heading">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@riphah.edu.pk"
                      className="h-10 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm text-heading dark:bg-[#1a1a1a] dark:border-[#262626] dark:text-[#ededed] dark:placeholder:text-[#71717a] dark:focus:border-[#3b82f6]"
                    />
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
                      <span>Sending Reset Link...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      <span>Send Reset Link</span>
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
