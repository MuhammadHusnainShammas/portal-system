import React from 'react';
import { FileText, FolderGit2 } from 'lucide-react';
import { FypConversation, TeacherConversationFilter } from '../../types/fypChat.js';
import { SearchInput } from '../shared/SearchInput.js';
import { cn } from '../../utils/cn.js';

interface FypTeacherConversationSidebarProps {
  conversations: FypConversation[];
  selectedId: string | null;
  onSelect: (conversationId: string) => void;
  filter: TeacherConversationFilter;
  onFilterChange: (nextFilter: TeacherConversationFilter) => void;
  search: string;
  onSearchChange: (value: string) => void;
  isLoading: boolean;
}

const FILTER_TABS: Array<{ id: TeacherConversationFilter; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'PROJECTS', label: 'Projects' },
  { id: 'PROPOSALS', label: 'Proposals' },
];

const formatCompactTime = (isoString: string | null): string => {
  if (!isoString) return '';
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m`;

  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;
  const msgTime = date.getTime();
  if (msgTime >= todayStart) {
    return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  }
  if (msgTime >= yesterdayStart) return 'Yesterday';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

const getStatusCaption = (conv: FypConversation): string => {
  switch (conv.status) {
    case 'ACTIVE_PROJECT':
      return 'Active project';
    case 'PROPOSAL_SENT':
      return 'Proposal sent';
    case 'REVISION_REQUESTED':
      return 'Revision requested';
    case 'COMPLETED':
      return 'Completed';
  }
};

export const FypTeacherConversationSidebar: React.FC<FypTeacherConversationSidebarProps> = ({
  conversations,
  selectedId,
  onSelect,
  filter,
  onFilterChange,
  search,
  onSearchChange,
  isLoading,
}) => {
  return (
    <aside className="flex h-full w-full flex-col border-r border-border bg-card lg:w-84 xl:w-92 shrink-0">
      <div className="space-y-3 border-b border-border p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-heading">Conversations</h2>
          <span className="rounded-full bg-bg px-2.5 py-0.5 text-xs font-semibold text-text">
            {conversations.length}
          </span>
        </div>

        <SearchInput
          value={search}
          onChange={onSearchChange}
          placeholder="Search chats or members"
          inputClassName="h-9 text-xs"
        />

        <div className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-bg p-1">
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onFilterChange(tab.id)}
                className={cn(
                  'rounded-lg py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                  active
                    ? 'bg-card text-heading shadow-xs'
                    : 'text-text hover:text-heading'
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5">
        {isLoading ? (
          <div className="space-y-2 p-2">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-18 animate-pulse rounded-xl border border-border bg-bg/60"
              />
            ))}
          </div>
        ) : conversations.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center px-4 text-center">
            <p className="text-xs font-semibold text-heading">No conversations found</p>
            <p className="mt-1 text-[11px] text-text">
              Proposal and active project group chats appear here automatically.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {conversations.map((conv) => {
              const isSelected = conv.id === selectedId;
              const isProject = conv.conversationType === 'PROJECT';
              const previewText = conv.lastMessageText
                ? conv.lastMessageSenderName && conv.lastMessageType !== 'SYSTEM'
                  ? `${conv.lastMessageSenderName.split(' ')[0]}: ${conv.lastMessageText}`
                  : conv.lastMessageText
                : 'No messages yet';

              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => onSelect(conv.id)}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer',
                    isSelected
                      ? 'border-main/40 bg-main/8'
                      : 'border-transparent hover:border-border hover:bg-bg'
                  )}
                >
                  <div
                    className={cn(
                      'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border',
                      isProject
                        ? 'border-blue-200 bg-blue-50 text-blue-600 dark:border-blue-500/25 dark:bg-blue-500/15 dark:text-blue-400'
                        : 'border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-400'
                    )}
                  >
                    {isProject ? (
                      <FolderGit2 className="h-4 w-4" />
                    ) : (
                      <FileText className="h-4 w-4" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-bold text-heading">{conv.title}</p>
                      <span className="shrink-0 text-[10px] font-medium text-text">
                        {formatCompactTime(conv.lastMessageAt || conv.updatedAt)}
                      </span>
                    </div>

                    <p className="mt-0.5 truncate text-xs text-text">{previewText}</p>

                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span className="text-[10px] font-medium text-text">
                        {getStatusCaption(conv)} &bull; {conv.memberCount} members
                      </span>

                      {conv.unreadCount > 0 && (
                        <span className="inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-main px-1.5 text-[10px] font-bold text-white">
                          {conv.unreadCount > 99 ? '99+' : conv.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
};
