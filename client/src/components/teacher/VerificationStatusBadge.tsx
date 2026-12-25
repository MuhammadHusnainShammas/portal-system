import React from 'react';
import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { Badge } from '../ui/badge.js';
import { cn } from '../../utils/cn.js';

export type TeacherVerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';

export interface VerificationStatusBadgeProps {
  status?: TeacherVerificationStatus | string;
  verifiedLabel?: string;
  rejectedLabel?: string;
  pendingLabel?: string;
  variant?: 'solid' | 'translucent';
  className?: string;
}

export const VerificationStatusBadge: React.FC<VerificationStatusBadgeProps> = ({
  status = 'PENDING',
  verifiedLabel = 'Verified',
  rejectedLabel = 'Rejected',
  pendingLabel = 'Pending Review',
  variant = 'solid',
  className,
}) => {
  if (status === 'VERIFIED') {
    return (
      <Badge
        className={cn(
          'flex items-center gap-1',
          variant === 'translucent'
            ? 'border border-emerald-500/30 bg-emerald-500/20 text-[10px] text-emerald-300'
            : 'border-emerald-200 bg-emerald-100 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300',
          className
        )}
      >
        <CheckCircle2
          className={cn(
            'h-3 w-3',
            variant === 'translucent' ? 'text-emerald-300' : 'text-emerald-600 dark:text-emerald-400'
          )}
        />
        <span>{verifiedLabel}</span>
      </Badge>
    );
  }

  if (status === 'REJECTED') {
    return (
      <Badge
        className={cn(
          'flex items-center gap-1',
          variant === 'translucent'
            ? 'border border-rose-500/30 bg-rose-500/20 text-[10px] text-rose-300'
            : 'border-rose-200 bg-rose-100 text-rose-800 dark:border-rose-500/25 dark:bg-rose-500/15 dark:text-rose-300',
          className
        )}
      >
        <AlertCircle
          className={cn(
            'h-3 w-3',
            variant === 'translucent' ? 'text-rose-300' : 'text-rose-600 dark:text-rose-400'
          )}
        />
        <span>{rejectedLabel}</span>
      </Badge>
    );
  }

  return (
    <Badge
      variant="outline"
      className={cn(
        'flex items-center gap-1',
        variant === 'translucent'
          ? 'border border-amber-500/30 bg-amber-500/20 text-[10px] text-amber-300'
          : 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-300',
        className
      )}
    >
      <Clock
        className={cn(
          'h-3 w-3',
          variant === 'translucent' ? 'text-amber-300' : 'text-amber-600 dark:text-amber-400'
        )}
      />
      <span>{pendingLabel}</span>
    </Badge>
  );
};
