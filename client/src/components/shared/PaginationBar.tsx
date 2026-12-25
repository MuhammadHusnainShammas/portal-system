import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../utils/cn.js';

export interface PaginationBarProps {
  page: number;
  totalPages: number;
  totalItems?: number;
  itemLabel?: string;
  onPageChange: (nextPage: number) => void;
  summaryText?: React.ReactNode;
  variant?: 'card' | 'table';
  compactIcons?: boolean;
  hideIfSinglePage?: boolean;
  className?: string;
}

export const PaginationBar: React.FC<PaginationBarProps> = ({
  page,
  totalPages,
  totalItems,
  itemLabel = 'records',
  onPageChange,
  summaryText,
  variant = 'card',
  compactIcons = false,
  hideIfSinglePage = true,
  className,
}) => {
  if (hideIfSinglePage && totalPages <= 1) {
    return null;
  }

  const containerClass =
    variant === 'table'
      ? 'flex flex-col items-center justify-between gap-3 border-t border-border px-4 py-3 text-xs text-text sm:flex-row'
      : 'flex flex-col items-center justify-between gap-3 rounded-xl border border-border bg-card px-5 py-3.5 text-xs text-text sm:flex-row';

  return (
    <div className={cn(containerClass, className)}>
      <p>
        {summaryText ?? (
          <>
            Showing page <span className="font-semibold text-heading">{page}</span> of{' '}
            <span className="font-semibold text-heading">{Math.max(1, totalPages)}</span>
            {typeof totalItems === 'number' && ` (${totalItems} ${itemLabel})`}
          </>
        )}
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          aria-label="Previous page"
          className={cn(
            'inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-border bg-card text-xs font-medium text-heading transition-colors hover:bg-bg cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700',
            compactIcons ? 'w-8 p-0' : 'px-3'
          )}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          {!compactIcons && <span>Previous</span>}
        </button>

        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(Math.min(Math.max(1, totalPages), page + 1))}
          aria-label="Next page"
          className={cn(
            'inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-border bg-card text-xs font-medium text-heading transition-colors hover:bg-bg cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700',
            compactIcons ? 'w-8 p-0' : 'px-3'
          )}
        >
          {!compactIcons && <span>Next</span>}
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
