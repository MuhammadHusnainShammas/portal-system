import React from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../utils/cn.js';

interface AuthShellProps {
  children: React.ReactNode;
  maxWidthClass?: string;
}

export const AuthShell: React.FC<AuthShellProps> = ({
  children,
  maxWidthClass = 'max-w-[440px]',
}) => {
  return (
    <div className="min-h-screen bg-[#fdfaf6] text-[#16283f] flex flex-col items-center justify-center px-4 py-10 sm:py-14">
      <div className={cn('w-full space-y-6', maxWidthClass)}>
        {/* Centered Riphah APMS Logo */}
        <div className="flex justify-center">
          <Link
            to="/"
            className="inline-flex items-center gap-3 rounded-2xl px-2 py-1 transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d97706]"
            aria-label="Riphah APMS Home"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#e7dfd3] bg-white p-1 shadow-xs">
              <img
                src="/images/riphah-logo.png"
                alt="Riphah International University Crest"
                className="h-full w-full object-contain"
              />
            </span>
            <span className="flex flex-col text-left leading-none">
              <span className="font-serif text-[26px] font-bold tracking-tight text-[#0c2340]">
                Riphah <span className="italic text-[#d97706]">APMS</span>
              </span>
              <span className="mt-1 font-mono text-[9.5px] font-medium uppercase tracking-[0.26em] text-[#5a6b7d]">
                Academic Portal
              </span>
            </span>
          </Link>
        </div>

        {/* Clean White Auth Card */}
        <div className="w-full rounded-[18px] border border-[#eae3d5] bg-white p-6 sm:p-8 shadow-[0_14px_40px_-16px_rgba(12,35,64,0.12)]">
          {children}
        </div>

        {/* Institutional Footer Line */}
        <p className="text-center text-xs text-[#6b7280]">
          © 2026 Riphah APMS • Riphah International University
        </p>
      </div>
    </div>
  );
};
