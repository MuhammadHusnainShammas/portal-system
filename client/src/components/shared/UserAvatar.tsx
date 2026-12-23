import React, { useEffect, useState } from 'react';
import { cn } from '../../utils/cn.js';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

const SIZE_CLASSES: Record<AvatarSize, string> = {
  xs: 'h-7 w-7 text-[10px]',
  sm: 'h-8 w-8 text-[11px]',
  md: 'h-10 w-10 text-xs',
  lg: 'h-14 w-14 text-base',
  xl: 'h-18 w-18 text-xl',
  '2xl': 'h-20 w-20 text-2xl sm:h-24 sm:w-24',
};

export const getInitials = (
  firstName?: string,
  lastName?: string,
  fallback = 'NA'
): string => {
  const f = (firstName || '').trim()[0] || '';
  const l = (lastName || '').trim()[0] || '';
  return (f + l).toUpperCase() || fallback;
};

export interface UserAvatarProps {
  src?: string | null;
  firstName?: string;
  lastName?: string;
  name?: string;
  fallbackInitials?: string;
  size?: AvatarSize;
  className?: string;
  fallbackClassName?: string;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  src,
  firstName,
  lastName,
  name,
  fallbackInitials = 'NA',
  size = 'md',
  className,
  fallbackClassName,
}) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  const resolvedName =
    name?.trim() || `${firstName || ''} ${lastName || ''}`.trim() || 'User avatar';
  const initials = getInitials(firstName, lastName, fallbackInitials);

  if (src && !hasError) {
    return (
      <img
        src={src}
        alt={resolvedName}
        onError={() => setHasError(true)}
        className={cn(
          'shrink-0 rounded-full border border-border object-cover',
          SIZE_CLASSES[size],
          className
        )}
      />
    );
  }

  return (
    <div
      aria-label={resolvedName}
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full border border-border bg-bg font-bold text-heading',
        SIZE_CLASSES[size],
        className,
        fallbackClassName
      )}
    >
      {initials}
    </div>
  );
};
