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
import { AuthShell } from '../../components/auth/AuthShell.js';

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
    <AuthShell maxWidthClass="max-w-[440px]">
      <div className="mb-6 text-center">
        <h1 className="font-serif text-[28px] font-semibold tracking-tight text-[#0c2340]">
          Forgot Password
        </h1>
        <p className="mt-1.5 text-sm text-[#6b7280]">
          Enter your 5-digit Roll Number ID and registered email to receive a reset link.
        </p>
      </div>

      {successMsg ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <div className="space-y-1">
              <p className="font-bold">Reset Link Dispatched</p>
              <p className="leading-relaxed text-[#0c2340]">{successMsg}</p>
              <p className="text-[11px] text-[#5a6b7d]">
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
            className="h-10.5 w-full rounded-xl border border-[#e2dcd0] bg-white text-xs font-semibold text-[#0c2340] transition-colors hover:bg-[#fdfaf6] cursor-pointer"
          >
            Send Another Request
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="fp-roll"
              className="mb-1.5 block text-xs font-semibold text-[#16283f]"
            >
              Roll Number ID
            </label>
            <div className="relative">
              <Hash className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8a94a6]" />
              <input
                id="fp-roll"
                type="text"
                inputMode="numeric"
                maxLength={5}
                value={rollNumberId}
                onChange={(e) =>
                  setRollNumberId(e.target.value.replace(/\D/g, '').slice(0, 5))
                }
                placeholder="e.g. 27194"
                className="h-10.5 w-full rounded-xl border border-[#e2dcd0] bg-[#fcfbfa] pl-10 pr-3.5 font-mono text-sm text-[#0c2340] placeholder:text-[#9ca3af] transition-colors focus:border-[#0c2340] focus:bg-white focus:outline-none"
              />
            </div>
            <p className="mt-1.5 text-[11px] text-[#6b7280]">
              Enter the 5-digit roll number suffix (for example, 27194 from 2022-CS-27194).
            </p>
          </div>

          <div>
            <label
              htmlFor="fp-email"
              className="mb-1.5 block text-xs font-semibold text-[#16283f]"
            >
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8a94a6]" />
              <input
                id="fp-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@riphah.edu.pk"
                className="h-10.5 w-full rounded-xl border border-[#e2dcd0] bg-[#fcfbfa] pl-10 pr-3.5 text-sm text-[#0c2340] placeholder:text-[#9ca3af] transition-colors focus:border-[#0c2340] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0c2340] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#16325c] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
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

      <div className="mt-5 flex justify-center border-t border-[#efe9dd] pt-5">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#d97706] transition-colors hover:text-[#b45309] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Login</span>
        </Link>
      </div>
    </AuthShell>
  );
};
