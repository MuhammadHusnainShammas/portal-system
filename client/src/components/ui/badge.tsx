import React from 'react';
import { cn } from '../../utils/cn.js';

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' | 'info' | 'danger';
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  const variants = {
    default: 'border-transparent bg-main text-white',
    secondary: 'border-transparent bg-bg text-heading dark:bg-[#1a1a1a] dark:text-[#ededed] dark:border-white/10',
    destructive: 'border-transparent bg-danger text-white',
    outline: 'text-heading border border-border dark:text-[#ededed] dark:border-[#262626]',
    success: 'border-transparent bg-success text-white',
    warning: 'border-transparent bg-pending text-white',
    info: 'border-transparent bg-main text-white',
    danger: 'border-transparent bg-danger text-white',
  };

  return (
    <div
      className={cn(
        'inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
        variants[variant],
        className
      )}
      {...props}
    />
  );
}
