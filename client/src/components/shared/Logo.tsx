import React from 'react';
import { cn } from '../../utils/cn.js';

interface LogoProps {
  onlyLogo?: boolean;
  className?: string;
}

export const Logo: React.FC<LogoProps> = ({ onlyLogo = false, className }) => {
  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-white p-0.5 shadow-xs dark:border-white/15 dark:bg-zinc-200/90 dark:brightness-90 dark:contrast-110">
        <img
          src="/images/riphah-logo.png"
          alt="Riphah APMS Logo"
          className="h-full w-full object-contain"
        />
      </div>
      {!onlyLogo && (
        <div className="flex flex-col leading-tight">
          <span className="text-sm font-bold tracking-tight text-heading">
            Riphah <span className="text-[#d97706] dark:text-amber-400">APMS</span>
          </span>
          <span className="text-[10px] font-medium text-text">
            Academic Portal
          </span>
        </div>
      )}
    </div>
  );
};
