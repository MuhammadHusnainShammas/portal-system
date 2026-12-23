import React from 'react';
import { cn } from '../../utils/cn.js';

export interface CountFilterTabItem<T extends string> {
  key: T;
  label: string;
  count: number;
}

export interface CountFilterTabsProps<T extends string> {
  tabs: ReadonlyArray<CountFilterTabItem<T>>;
  activeKey: T;
  onChange: (key: T) => void;
  className?: string;
  inactiveTabClassName?: string;
  inactiveCountClassName?: string;
}

export function CountFilterTabs<T extends string>({
  tabs,
  activeKey,
  onChange,
  className,
  inactiveTabClassName = 'bg-bg text-text hover:bg-border hover:text-heading',
  inactiveCountClassName = 'bg-card text-heading',
}: CountFilterTabsProps<T>): React.ReactElement {
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      {tabs.map((tab) => {
        const isActive = activeKey === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => onChange(tab.key)}
            className={cn(
              'inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
              isActive ? 'bg-main text-white shadow-xs' : inactiveTabClassName
            )}
          >
            <span>{tab.label}</span>
            <span
              className={cn(
                'rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none',
                isActive ? 'bg-white/20 text-white' : inactiveCountClassName
              )}
            >
              {tab.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
