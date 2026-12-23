import React from 'react';
import { Search } from 'lucide-react';
import { cn } from '../../utils/cn.js';

export interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  id?: string;
  className?: string;
  inputClassName?: string;
}

export const SearchInput: React.FC<SearchInputProps> = ({
  value,
  onChange,
  placeholder = 'Search...',
  ariaLabel,
  id,
  className,
  inputClassName,
}) => {
  return (
    <div className={cn('relative w-full', className)}>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text" />
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        className={cn(
          'h-10 w-full rounded-lg border border-border bg-card pl-10 pr-3 text-sm text-heading placeholder:text-text focus:border-main focus:outline-none',
          inputClassName
        )}
      />
    </div>
  );
};
