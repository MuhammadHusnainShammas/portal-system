import React from 'react';
import { Card, CardContent } from '../ui/card.js';
import { SearchInput } from '../shared/SearchInput.js';
import { cn } from '../../utils/cn.js';

export interface AdminFilterToolbarProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  children?: React.ReactNode;
  className?: string;
  searchClassName?: string;
}

export const AdminFilterToolbar: React.FC<AdminFilterToolbarProps> = ({
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search...',
  children,
  className,
  searchClassName,
}) => {
  return (
    <Card className={cn('border-border shadow-xs', className)}>
      <CardContent className="p-4">
        <div className="flex flex-col items-center justify-between gap-3 md:flex-row">
          <SearchInput
            value={searchValue}
            onChange={onSearchChange}
            placeholder={searchPlaceholder}
            className={cn('flex-1', searchClassName)}
          />
          {children && (
            <div className="flex w-full flex-wrap items-center gap-2 md:w-auto">
              {children}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
