import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { cn } from '../../utils/cn.js';

export interface FormModalProps {
  isOpen: boolean;
  title: React.ReactNode;
  subtitle?: string;
  icon?: React.ReactNode;
  onClose: () => void;
  maxWidthClass?: string;
  headerClassName?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}

export const FormModal: React.FC<FormModalProps> = ({
  isOpen,
  title,
  subtitle,
  icon,
  onClose,
  maxWidthClass = 'max-w-lg',
  headerClassName,
  bodyClassName,
  children,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm dark:bg-black/75"
    >
      <div
        className={cn(
          'max-h-[90vh] w-full overflow-y-auto rounded-2xl border border-border bg-card shadow-2xl',
          maxWidthClass
        )}
      >
        <div
          className={cn(
            'flex items-center justify-between border-b border-border bg-bg/40 px-5 py-4',
            headerClassName
          )}
        >
          <div className="flex items-center gap-2.5">
            {icon && <div className="shrink-0">{icon}</div>}
            <div>
              <h3 className="text-base font-bold text-heading">{title}</h3>
              {subtitle && <p className="mt-0.5 text-xs text-text">{subtitle}</p>}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-text transition-colors hover:bg-bg hover:text-heading cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className={cn('p-5', bodyClassName)}>{children}</div>
      </div>
    </div>
  );
};
