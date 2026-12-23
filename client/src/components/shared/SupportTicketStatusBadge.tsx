import React from 'react';
import { CheckCircle2, Clock } from 'lucide-react';
import { cn } from '../../utils/cn.js';

export type TicketStatusValue = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';

const TICKET_STATUS_META: Record<
  TicketStatusValue,
  { label: string; classes: string; Icon: React.ElementType }
> = {
  OPEN: {
    label: 'Open',
    classes: 'bg-pending/10 text-pending',
    Icon: Clock,
  },
  IN_PROGRESS: {
    label: 'In Progress',
    classes: 'bg-main/10 text-main',
    Icon: Clock,
  },
  RESOLVED: {
    label: 'Resolved',
    classes: 'bg-success/10 text-success',
    Icon: CheckCircle2,
  },
};

export interface SupportTicketStatusBadgeProps {
  status: TicketStatusValue;
  className?: string;
}

export const SupportTicketStatusBadge: React.FC<SupportTicketStatusBadgeProps> = ({
  status,
  className,
}) => {
  const meta = TICKET_STATUS_META[status] || TICKET_STATUS_META.OPEN;
  const Icon = meta.Icon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
        meta.classes,
        className
      )}
    >
      <Icon className="h-3 w-3" />
      <span>{meta.label}</span>
    </span>
  );
};
