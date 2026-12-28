import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, LucideIcon } from 'lucide-react';
import { cn } from '../../utils/cn.js';

export type DashboardTone = 'blue' | 'emerald' | 'amber' | 'purple' | 'rose' | 'neutral';

export const DASHBOARD_TONE_CLASSES: Record<DashboardTone, string> = {
  blue: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400 dark:border dark:border-blue-500/20',
  emerald:
    'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border dark:border-emerald-500/20',
  amber:
    'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400 dark:border dark:border-amber-500/20',
  purple:
    'bg-purple-50 text-purple-600 dark:bg-purple-500/15 dark:text-purple-400 dark:border dark:border-purple-500/20',
  rose: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400 dark:border dark:border-rose-500/20',
  neutral:
    'bg-bg text-heading border border-border dark:bg-white/5 dark:text-zinc-300 dark:border-white/10',
};

export interface DashboardStatCardProps {
  label: string;
  value: React.ReactNode;
  icon: LucideIcon;
  tone?: DashboardTone;
  meta?: string;
  to?: string;
  linkState?: unknown;
  linkLabel?: string;
  isLoading?: boolean;
}

export const DashboardStatCard: React.FC<DashboardStatCardProps> = ({
  label,
  value,
  icon: Icon,
  tone = 'blue',
  meta,
  to,
  linkState,
  linkLabel = 'View',
  isLoading = false,
}) => {
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-[0_2px_10px_-4px_rgba(12,35,64,0.06)] transition-colors hover:border-[#d8cfc2] dark:shadow-none dark:hover:border-white/20">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-text">
          {label}
        </span>
        <span
          className={cn(
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
            DASHBOARD_TONE_CLASSES[tone]
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>

      <div className="mt-2 truncate text-xl font-bold tracking-tight text-heading">
        {isLoading ? '...' : value}
      </div>

      {(meta || to) && (
        <div className="mt-2 flex items-center justify-between gap-2 text-xs">
          <span className="truncate text-text">{meta || ''}</span>
          {to && (
            <Link
              to={to}
              state={linkState}
              className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-main hover:text-main-hover hover:underline"
            >
              <span>{linkLabel}</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
};
