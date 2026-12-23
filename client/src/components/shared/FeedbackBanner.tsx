import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '../../utils/cn.js';

export type FeedbackType = 'success' | 'error' | 'warning' | 'info';

const FEEDBACK_STYLES: Record<
  FeedbackType,
  { container: string; iconColor: string; Icon: React.ElementType }
> = {
  success: {
    container: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    iconColor: 'text-emerald-600',
    Icon: CheckCircle2,
  },
  error: {
    container: 'border-rose-200 bg-rose-50 text-rose-800',
    iconColor: 'text-rose-600',
    Icon: AlertCircle,
  },
  warning: {
    container: 'border-amber-200 bg-amber-50 text-amber-800',
    iconColor: 'text-amber-600',
    Icon: AlertTriangle,
  },
  info: {
    container: 'border-sky-200 bg-sky-50 text-sky-800',
    iconColor: 'text-sky-600',
    Icon: Info,
  },
};

export interface FeedbackBannerProps {
  type: FeedbackType;
  message: string;
  onDismiss?: () => void;
  className?: string;
}

export const FeedbackBanner: React.FC<FeedbackBannerProps> = ({
  type,
  message,
  onDismiss,
  className,
}) => {
  const { container, iconColor, Icon } = FEEDBACK_STYLES[type];

  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium transition-all',
        container,
        className
      )}
    >
      <div className="flex items-center gap-2.5">
        <Icon className={cn('h-4 w-4 shrink-0', iconColor)} />
        <span>{message}</span>
      </div>

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="shrink-0 rounded p-0.5 text-slate-400 transition-colors hover:text-slate-600 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};
