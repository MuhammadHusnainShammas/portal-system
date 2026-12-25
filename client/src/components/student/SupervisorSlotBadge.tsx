import React from 'react';
import { cn } from '../../utils/cn.js';

export interface SupervisorSlotCalculation {
  maxCapacity: number;
  currentLoad: number;
  remainingSlots: number;
  isFull: boolean;
  isLimited: boolean;
  progressPercent: number;
}

export const computeSupervisorSlots = (
  isAvailable: boolean,
  currentLoad = 0,
  maxCapacity = 5,
  availableSlots?: number
): SupervisorSlotCalculation => {
  const safeMax = Math.max(0, maxCapacity);
  const remainingSlots =
    availableSlots !== undefined
      ? availableSlots
      : isAvailable
        ? Math.max(0, safeMax - currentLoad)
        : 0;
  const isFull = !isAvailable || remainingSlots <= 0;
  const isLimited = !isFull && remainingSlots <= 2;
  const progressPercent =
    safeMax > 0 ? Math.min(100, Math.max(0, Math.round((currentLoad / safeMax) * 100))) : 100;

  return {
    maxCapacity: safeMax,
    currentLoad,
    remainingSlots,
    isFull,
    isLimited,
    progressPercent,
  };
};

export interface SupervisorSlotBadgeProps {
  isAvailable: boolean;
  currentLoad: number;
  maxCapacity: number;
  availableSlots?: number;
  showProgressBar?: boolean;
  supervisedCount?: number;
  compactLabel?: boolean;
  className?: string;
}

export const SupervisorSlotBadge: React.FC<SupervisorSlotBadgeProps> = ({
  isAvailable,
  currentLoad,
  maxCapacity,
  availableSlots,
  showProgressBar = false,
  supervisedCount,
  compactLabel = false,
  className,
}) => {
  const stats = computeSupervisorSlots(isAvailable, currentLoad, maxCapacity, availableSlots);

  const statusMeta = stats.isFull
    ? {
        pill: 'bg-danger/10 text-danger',
        dot: 'bg-danger',
        bar: 'bg-danger',
        text: `Full · 0/${stats.maxCapacity}${compactLabel ? '' : ' Slots'}`,
      }
    : stats.isLimited
      ? {
          pill: 'bg-pending/10 text-pending',
          dot: 'bg-pending',
          bar: 'bg-pending',
          text: compactLabel
            ? `${stats.remainingSlots}/${stats.maxCapacity} Slots`
            : `Limited · ${stats.remainingSlots}/${stats.maxCapacity} Slots`,
        }
      : {
          pill: 'bg-success/10 text-success',
          dot: 'bg-success',
          bar: 'bg-success',
          text: compactLabel
            ? `${stats.remainingSlots}/${stats.maxCapacity} Slots`
            : `Available · ${stats.remainingSlots}/${stats.maxCapacity} Slots`,
        };

  return (
    <div className={cn(showProgressBar ? 'space-y-4' : 'inline-block', className)}>
      <span
        className={cn(
          'inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold',
          statusMeta.pill
        )}
      >
        {!compactLabel && <span className={cn('h-1.5 w-1.5 rounded-full', statusMeta.dot)} />}
        <span>{statusMeta.text}</span>
      </span>

      {showProgressBar && (
        <div className="space-y-1.5">
          <div className="h-2 w-full overflow-hidden rounded-full bg-bg">
            <div
              className={cn(
                'h-full rounded-full transition-all duration-300',
                statusMeta.bar,
                !stats.isFull && stats.currentLoad === 0 && 'min-w-[8px]'
              )}
              style={{
                width: `${
                  stats.isFull
                    ? 100
                    : stats.currentLoad === 0
                      ? 6
                      : stats.progressPercent
                }%`,
              }}
            />
          </div>

          <div className="flex items-center justify-between text-xs text-text">
            <span>
              {stats.currentLoad} of {stats.maxCapacity} FYP slots taken
            </span>
            {typeof supervisedCount === 'number' && (
              <span>{supervisedCount} FYPs supervised</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
