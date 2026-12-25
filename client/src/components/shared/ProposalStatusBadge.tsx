import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileEdit,
  Info,
  LucideIcon,
  Users,
  XCircle,
} from 'lucide-react';
import { ProposalStatus } from '../../types/proposal.js';
import { cn } from '../../utils/cn.js';

export const PROPOSAL_STATUS_META: Record<
  ProposalStatus,
  { label: string; classes: string; Icon: LucideIcon }
> = {
  DRAFT: {
    label: 'Draft',
    classes: 'bg-bg text-text border border-border',
    Icon: FileEdit,
  },
  AWAITING_TEAM_APPROVAL: {
    label: 'Awaiting Team',
    classes: 'bg-pending/10 text-pending border border-pending/20',
    Icon: Users,
  },
  PENDING: {
    label: 'Submitted',
    classes: 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25',
    Icon: Clock,
  },
  REVISION_REQUESTED: {
    label: 'Revision Required',
    classes: 'bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/25',
    Icon: AlertCircle,
  },
  ACCEPTED: {
    label: 'Accepted',
    classes: 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25',
    Icon: CheckCircle2,
  },
  COMPLETED: {
    label: 'Completed',
    classes: 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25',
    Icon: CheckCircle2,
  },
  REJECTED: {
    label: 'Rejected',
    classes: 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/25',
    Icon: XCircle,
  },
  WITHDRAWN: {
    label: 'Withdrawn',
    classes: 'bg-bg text-text border border-border',
    Icon: Info,
  },
};

export interface ProposalStatusBadgeProps {
  status: ProposalStatus;
  className?: string;
}

export const ProposalStatusBadge: React.FC<ProposalStatusBadgeProps> = ({ status, className }) => {
  const meta = PROPOSAL_STATUS_META[status] || PROPOSAL_STATUS_META.WITHDRAWN;
  const StatusIcon = meta.Icon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        meta.classes,
        className
      )}
    >
      <StatusIcon className="h-3.5 w-3.5 shrink-0" />
      <span>{meta.label}</span>
    </span>
  );
};
