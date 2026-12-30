import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowBigDown, ArrowBigUp } from 'lucide-react';
import {
  ForumAuthor,
  ForumFlair,
  ForumVoteDirection,
} from '../../types/forum.js';
import { getStudentProfilePath } from '../../services/studentService.js';
import { getTeacherProfilePath } from '../../services/facultyService.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { cn } from '../../utils/cn.js';

export const FLAIR_BADGE_CLASSES: Record<ForumFlair, string> = {
  Discussion: 'bg-main/10 text-main border-main/20',
  Help: 'bg-pending/10 text-pending border-pending/20',
  Question: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20',
  Resource: 'bg-success/10 text-success border-success/20',
  'Bug/Issue': 'bg-danger/10 text-danger border-danger/20',
  Announcement: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20',
};

export const ROLE_BADGE_META: Record<
  ForumAuthor['role'],
  { label: string; classes: string }
> = {
  ADMIN: {
    label: 'Admin',
    classes: 'bg-danger/10 text-danger border-danger/20',
  },
  TEACHER: {
    label: 'Teacher',
    classes: 'bg-main/10 text-main border-main/20',
  },
  STUDENT: {
    label: 'Student',
    classes: 'bg-success/10 text-success border-success/20',
  },
};

export const formatRelativeTime = (iso: string): string => {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const getAuthorInitials = (author: ForumAuthor): string => {
  if (author.isNameHidden) {
    return (author.rollNo || 'ST').slice(0, 2).toUpperCase();
  }
  const parts = (author.displayName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'UU';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const ForumAuthorDisplay: React.FC<{ author: ForumAuthor }> = ({ author }) => {
  const { user: currentUser } = useAuthStore();
  const [imgErr, setImgErr] = useState(false);

  useEffect(() => {
    setImgErr(false);
  }, [author.avatarUrl]);
  const roleMeta = ROLE_BADGE_META[author.role] || ROLE_BADGE_META.STUDENT;

  const profilePath =
    author.role === 'STUDENT' && author.profileId
      ? getStudentProfilePath(currentUser?.role, author.profileId, currentUser?.id)
      : author.role === 'TEACHER' && author.profileId
        ? getTeacherProfilePath(currentUser?.role, author.profileId, currentUser?.id)
        : null;

  const avatar =
    author.avatarUrl && !imgErr ? (
      <img
        src={author.avatarUrl}
        alt={author.displayName || author.rollNo || 'Author'}
        onError={() => setImgErr(true)}
        className="h-7 w-7 rounded-full border border-border object-cover shrink-0"
      />
    ) : (
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-main/15 text-[10px] font-bold text-main">
        {getAuthorInitials(author)}
      </div>
    );

  const labelContent =
    author.role === 'STUDENT' && author.isNameHidden ? (
      <span className="font-mono font-semibold text-heading">
        {author.rollNo || 'Roll No. Hidden'}
      </span>
    ) : (
      <span className="font-semibold text-heading">
        {author.displayName || 'University User'}
        {author.role === 'STUDENT' && author.rollNo && (
          <span className="ml-1 font-mono text-[11px] font-medium text-text">
            • {author.rollNo}
          </span>
        )}
      </span>
    );

  return (
    <div className="inline-flex flex-wrap items-center gap-2 text-xs">
      {profilePath ? (
        <Link
          to={profilePath}
          className="inline-flex items-center gap-2 rounded-full transition-opacity hover:opacity-80 hover:underline"
        >
          {avatar}
          {labelContent}
        </Link>
      ) : (
        <span className="inline-flex items-center gap-2">
          {avatar}
          {labelContent}
        </span>
      )}

      <span
        className={cn(
          'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold',
          roleMeta.classes
        )}
      >
        {roleMeta.label}
      </span>
    </div>
  );
};

export const ForumVoteControl: React.FC<{
  score: number;
  userVote: 1 | -1 | 0;
  disabled?: boolean;
  orientation?: 'vertical' | 'horizontal';
  onVote: (direction: ForumVoteDirection) => void;
}> = ({ score, userVote, disabled = false, orientation = 'horizontal', onVote }) => {
  const isVertical = orientation === 'vertical';

  return (
    <div
      className={cn(
        'inline-flex items-center rounded-xl border border-border bg-bg/60',
        isVertical ? 'flex-col py-1 px-1 min-w-[44px]' : 'h-8 px-1 gap-0.5'
      )}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={() => onVote('up')}
        aria-label="Upvote"
        className={cn(
          'flex h-6 w-6 items-center justify-center rounded-lg transition-colors cursor-pointer disabled:opacity-50',
          userVote === 1
            ? 'bg-main/15 text-main'
            : 'text-text hover:bg-card hover:text-main'
        )}
      >
        <ArrowBigUp className={cn('h-4 w-4', userVote === 1 && 'fill-main text-main')} />
      </button>

      <span
        className={cn(
          'min-w-[20px] text-center text-xs font-bold tabular-nums',
          userVote === 1 ? 'text-main' : userVote === -1 ? 'text-danger' : 'text-heading'
        )}
      >
        {score}
      </span>

      <button
        type="button"
        disabled={disabled}
        onClick={() => onVote('down')}
        aria-label="Downvote"
        className={cn(
          'flex h-6 w-6 items-center justify-center rounded-lg transition-colors cursor-pointer disabled:opacity-50',
          userVote === -1
            ? 'bg-danger/15 text-danger'
            : 'text-text hover:bg-card hover:text-danger'
        )}
      >
        <ArrowBigDown className={cn('h-4 w-4', userVote === -1 && 'fill-danger text-danger')} />
      </button>
    </div>
  );
};

export const getForumBasePath = (pathname: string): string => {
  if (pathname.startsWith('/teacher/')) return '/teacher/forum';
  if (pathname.startsWith('/admin/')) return '/admin/forum';
  return '/student/forum';
};
