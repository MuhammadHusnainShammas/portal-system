import React from 'react';
import { ArrowLeft, FileText, FolderGit2, Users } from 'lucide-react';
import { FypConversation, FypConversationStatus } from '../../types/fypChat.js';
import { cn } from '../../utils/cn.js';

interface FypChatHeaderProps {
  conversation: FypConversation;
  onOpenGroupInfo: () => void;
  onMobileBack?: () => void;
}

const STATUS_BADGE_CONFIG: Record<
  FypConversationStatus,
  { label: string; dotClass: string; badgeClass: string }
> = {
  ACTIVE_PROJECT: {
    label: 'Active project',
    dotClass: 'bg-emerald-500',
    badgeClass:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
  PROPOSAL_SENT: {
    label: 'Proposal sent',
    dotClass: 'bg-blue-500',
    badgeClass:
      'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300',
  },
  REVISION_REQUESTED: {
    label: 'Revision requested',
    dotClass: 'bg-orange-500',
    badgeClass:
      'border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/30 dark:bg-orange-500/15 dark:text-orange-300',
  },
  COMPLETED: {
    label: 'Completed',
    dotClass: 'bg-slate-400',
    badgeClass:
      'border-border bg-bg text-text dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300',
  },
};

export const FypChatHeader: React.FC<FypChatHeaderProps> = ({
  conversation,
  onOpenGroupInfo,
  onMobileBack,
}) => {
  const isProject = conversation.conversationType === 'PROJECT';
  const statusInfo = STATUS_BADGE_CONFIG[conversation.status];
  const groupKindLabel = isProject ? 'Project group' : 'Proposal';

  return (
    <div className="flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 sm:px-5">
      <div className="flex min-w-0 items-center gap-3">
        {onMobileBack && (
          <button
            type="button"
            onClick={onMobileBack}
            aria-label="Back to conversations"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-bg text-heading transition-colors hover:bg-border lg:hidden cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}

        <div
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
            isProject
              ? 'border-blue-200 bg-blue-50 text-blue-600 dark:border-blue-500/25 dark:bg-blue-500/15 dark:text-blue-400'
              : 'border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-400'
          )}
        >
          {isProject ? <FolderGit2 className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
        </div>

        <div className="min-w-0">
          <h2 className="truncate text-sm font-bold text-heading sm:text-base">
            {conversation.title}
          </h2>
          <p className="truncate text-xs text-text">
            {groupKindLabel} &bull; {conversation.memberCount}{' '}
            {conversation.memberCount === 1 ? 'member' : 'members'}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <span
          className={cn(
            'hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold sm:inline-flex',
            statusInfo.badgeClass
          )}
        >
          <span className={cn('h-1.5 w-1.5 rounded-full', statusInfo.dotClass)} />
          {statusInfo.label}
        </span>

        <button
          type="button"
          onClick={onOpenGroupInfo}
          aria-label="Group Info"
          title="Group members and details"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-bg text-heading transition-colors hover:border-main/40 hover:text-main cursor-pointer"
        >
          <Users className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
