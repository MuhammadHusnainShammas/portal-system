import React from 'react';
import { cn } from '../../utils/cn.js';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link' | 'danger';
  size?: 'default' | 'sm' | 'lg' | 'icon';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', ...props }, ref) => {
    const baseStyles =
      'inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:shadow-none disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700 select-none';

    const variants = {
      default: 'bg-main text-white shadow-xs hover:bg-main-hover active:bg-main-hover dark:shadow-none',
      destructive: 'bg-danger text-white shadow-xs hover:opacity-90 dark:shadow-none',
      danger: 'bg-danger text-white shadow-xs hover:opacity-90 dark:shadow-none',
      outline: 'border border-border bg-card text-heading shadow-xs hover:bg-bg dark:border-[#262626] dark:bg-[#111111] dark:text-[#ededed] dark:hover:bg-[#1a1a1a] dark:hover:border-white/20 dark:shadow-none',
      secondary: 'bg-bg text-heading shadow-xs hover:bg-border dark:bg-[#1a1a1a] dark:text-[#ededed] dark:hover:bg-[#262626] dark:shadow-none',
      ghost: 'hover:bg-bg hover:text-heading dark:hover:bg-[#1a1a1a] dark:hover:text-[#ededed]',
      link: 'text-main underline-offset-4 hover:underline',
    };

    const sizes = {
      default: 'h-9 px-4 py-2',
      sm: 'h-8 rounded-md px-3 text-xs',
      lg: 'h-10 rounded-md px-8',
      icon: 'h-9 w-9',
    };

    return (
      <button
        ref={ref}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      />
    );
  }
);

Button.displayName = 'Button';
