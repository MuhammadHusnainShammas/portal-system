import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, LucideIcon } from 'lucide-react';
import { cn } from '../../utils/cn.js';
import { DASHBOARD_TONE_CLASSES, DashboardTone } from './DashboardStatCard.js';

export interface DashboardActionCardProps {
  title: string;
  description: string;
  icon: LucideIcon;
  tone?: DashboardTone;
  to: string;
  linkState?: unknown;
  stat?: React.ReactNode;
  actionLabel?: string;
  variant?: 'quick' | 'management';
}

export const DashboardActionCard: React.FC<DashboardActionCardProps> = ({
  title,
  description,
  icon: Icon,
  tone = 'blue',
  to,
  linkState,
  stat,
  actionLabel = 'Manage',
  variant = 'management',
}) => {
  if (variant === 'quick') {
    return (
      <Link
        to={to}
        state={linkState}
        className="group flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-[0_2px_10px_-4px_rgba(12,35,64,0.06)] transition-all hover:border-main/40 hover:bg-bg/40 dark:shadow-none dark:hover:border-white/20 dark:hover:bg-[#171717]"
      >
        <div className="flex min-w-0 items-center gap-3.5">
          <span
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg',
              DASHBOARD_TONE_CLASSES[tone]
            )}
          >
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-heading group-hover:text-main transition-colors">
              {title}
            </h3>
            <p className="mt-0.5 truncate text-xs text-text">{description}</p>
          </div>
        </div>
        <ArrowRight className="h-4 w-4 shrink-0 text-text transition-transform group-hover:translate-x-0.5 group-hover:text-main" />
      </Link>
    );
  }

  return (
    <Link
      to={to}
      state={linkState}
      className="group flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-[0_2px_10px_-4px_rgba(12,35,64,0.06)] transition-all hover:border-main/40 hover:bg-bg/40 dark:shadow-none dark:hover:border-white/20 dark:hover:bg-[#171717]"
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <span
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
              DASHBOARD_TONE_CLASSES[tone]
            )}
          >
            <Icon className="h-4.5 w-4.5" />
          </span>
          {stat !== undefined && stat !== null && (
            <span className="truncate rounded-md border border-border bg-bg px-2 py-0.5 text-[11px] font-medium text-text">
              {stat}
            </span>
          )}
        </div>

        <div>
          <h3 className="text-sm font-semibold text-heading group-hover:text-main transition-colors">
            {title}
          </h3>
          <p className="mt-1 line-clamp-1 text-xs text-text">{description}</p>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-border pt-3 text-xs font-semibold text-main">
        <span>{actionLabel}</span>
        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </div>
    </Link>
  );
};
