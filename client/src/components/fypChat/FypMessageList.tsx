import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCheck, Download, FileText, Loader2 } from 'lucide-react';
import {
  FypChatParticipant,
  FypChatReadReceipt,
  FypMessage,
  FypMessageAttachment,
} from '../../types/fypChat.js';
import { UserAvatar } from '../shared/UserAvatar.js';
import { cn } from '../../utils/cn.js';

interface FypMessageListProps {
  conversationId: string;
  messages: FypMessage[];
  currentUserId: string;
  participants: FypChatParticipant[];
  participantReadStates: FypChatReadReceipt[];
  isLoading: boolean;
  hasMore: boolean;
  isLoadingOlder: boolean;
  onLoadOlder: () => void;
  onDownloadAttachment: (attachment: FypMessageAttachment) => Promise<void>;
}

const formatDayDivider = (isoString: string): string => {
  const date = new Date(isoString);
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;
  const msgDayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

  if (msgDayStart === todayStart) return 'Today';
  if (msgDayStart === yesterdayStart) return 'Yesterday';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
};

const formatMessageTime = (isoString: string): string => {
  return new Date(isoString).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
};

const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const FypMessageList: React.FC<FypMessageListProps> = ({
  conversationId,
  messages,
  currentUserId,
  participants,
  participantReadStates,
  isLoading,
  hasMore,
  isLoadingOlder,
  onLoadOlder,
  onDownloadAttachment,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const lastConvRef = useRef<string>('');
  const prevLengthRef = useRef<number>(0);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const participantMap = useMemo(() => {
    const map = new Map<string, FypChatParticipant>();
    participants.forEach((p) => map.set(p.id, p));
    return map;
  }, [participants]);

  const isReadByAnyOther = (createdAtIso: string): boolean => {
    const msgTime = new Date(createdAtIso).getTime();
    return participantReadStates.some(
      (rs) => rs.userId !== currentUserId && new Date(rs.lastReadAt).getTime() >= msgTime
    );
  };

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    const switchedConv = lastConvRef.current !== conversationId;
    const newArrived = messages.length > prevLengthRef.current;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;

    if (switchedConv || (newArrived && distanceFromBottom < 180)) {
      container.scrollTop = container.scrollHeight;
    }

    lastConvRef.current = conversationId;
    prevLengthRef.current = messages.length;
  }, [conversationId, messages]);

  const handleDownload = async (attachment: FypMessageAttachment) => {
    setDownloadingId(attachment.id);
    try {
      await onDownloadAttachment(attachment);
    } finally {
      setDownloadingId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center bg-bg-whole p-6">
        <div className="flex items-center gap-2 text-xs text-text">
          <Loader2 className="h-4 w-4 animate-spin text-main" />
          <span>Loading conversation messages...</span>
        </div>
      </div>
    );
  }

  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto bg-bg-whole px-4 py-4 sm:px-6">
      {hasMore && (
        <div className="mb-4 flex justify-center">
          <button
            type="button"
            disabled={isLoadingOlder}
            onClick={onLoadOlder}
            className="rounded-full border border-border bg-card px-3.5 py-1 text-[11px] font-semibold text-text transition-colors hover:border-main/40 hover:text-heading cursor-pointer disabled:opacity-60"
          >
            {isLoadingOlder ? 'Loading earlier messages...' : 'Load older messages'}
          </button>
        </div>
      )}

      {messages.length === 0 ? (
        <div className="flex h-full min-h-[220px] flex-col items-center justify-center text-center">
          <p className="text-sm font-semibold text-heading">No messages yet</p>
          <p className="mt-1 max-w-xs text-xs text-text">
            Start collaborating with your supervisor and group members right here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {messages.map((msg, idx) => {
            const currentDay = new Date(msg.createdAt).toDateString();
            const prevDay =
              idx > 0 ? new Date(messages[idx - 1].createdAt).toDateString() : null;
            const showDateDivider = idx === 0 || currentDay !== prevDay;

            if (msg.messageType === 'SYSTEM') {
              return (
                <React.Fragment key={msg.id}>
                  {showDateDivider && (
                    <div className="my-3 flex justify-center">
                      <span className="rounded-full border border-border bg-card px-3 py-0.5 text-[11px] font-medium text-text">
                        {formatDayDivider(msg.createdAt)}
                      </span>
                    </div>
                  )}
                  <div className="my-2 flex justify-center">
                    <span className="rounded-full border border-border bg-bg px-3 py-1 text-center text-[11px] font-medium text-text">
                      {msg.body}
                    </span>
                  </div>
                </React.Fragment>
              );
            }

            const isOwn = Boolean(msg.senderId && msg.senderId === currentUserId);
            const senderProfile = msg.senderId ? participantMap.get(msg.senderId) : undefined;
            const readByOther = isOwn && isReadByAnyOther(msg.createdAt);

            return (
              <React.Fragment key={msg.id}>
                {showDateDivider && (
                  <div className="my-3 flex justify-center">
                    <span className="rounded-full border border-border bg-card px-3 py-0.5 text-[11px] font-medium text-text">
                      {formatDayDivider(msg.createdAt)}
                    </span>
                  </div>
                )}

                {isOwn ? (
                  <div className="flex flex-col items-end">
                    <div className="max-w-[82%] rounded-2xl rounded-tr-sm bg-main px-4 py-2.5 text-white shadow-sm sm:max-w-[70%]">
                      {msg.body && (
                        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                          {msg.body}
                        </p>
                      )}

                      {msg.attachments.length > 0 && (
                        <div className={cn('space-y-1.5', msg.body ? 'mt-2' : '')}>
                          {msg.attachments.map((att) => (
                            <button
                              key={att.id}
                              type="button"
                              disabled={downloadingId === att.id}
                              onClick={() => handleDownload(att)}
                              className="flex w-full items-center justify-between gap-2.5 rounded-xl bg-white/15 px-3 py-2 text-left text-xs text-white transition-colors hover:bg-white/25 cursor-pointer"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <FileText className="h-4 w-4 shrink-0" />
                                <div className="min-w-0">
                                  <p className="truncate font-semibold">{att.originalName}</p>
                                  <p className="text-[10px] text-white/80">
                                    {att.extension} &bull; {formatBytes(att.sizeBytes)}
                                  </p>
                                </div>
                              </div>
                              {downloadingId === att.id ? (
                                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                              ) : (
                                <Download className="h-3.5 w-3.5 shrink-0" />
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-1 flex items-center gap-1 px-1 text-[11px] text-text">
                      <span>{formatMessageTime(msg.createdAt)}</span>
                      <CheckCheck
                        className={cn(
                          'h-3.5 w-3.5',
                          readByOther ? 'text-main' : 'text-text/70'
                        )}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-2.5">
                    <UserAvatar
                      src={senderProfile?.avatarUrl || msg.senderAvatarUrl}
                      firstName={senderProfile?.firstName}
                      lastName={senderProfile?.lastName}
                      name={msg.senderName}
                      fallbackInitials={msg.senderInitials}
                      size="xs"
                      className="mt-0.5"
                    />

                    <div className="flex max-w-[82%] flex-col items-start sm:max-w-[70%]">
                      <div className="rounded-2xl rounded-tl-sm border border-border bg-card px-4 py-2.5 shadow-sm">
                        <p className="mb-1 text-xs font-bold text-main">
                          {msg.senderName}
                          {msg.senderRole === 'TEACHER' && (
                            <span className="ml-1.5 rounded bg-main/10 px-1.5 py-0.5 text-[10px] font-semibold text-main">
                              Supervisor
                            </span>
                          )}
                        </p>

                        {msg.body && (
                          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-heading">
                            {msg.body}
                          </p>
                        )}

                        {msg.attachments.length > 0 && (
                          <div className={cn('space-y-1.5', msg.body ? 'mt-2' : '')}>
                            {msg.attachments.map((att) => (
                              <button
                                key={att.id}
                                type="button"
                                disabled={downloadingId === att.id}
                                onClick={() => handleDownload(att)}
                                className="flex w-full items-center justify-between gap-2.5 rounded-xl border border-border bg-bg px-3 py-2 text-left text-xs text-heading transition-colors hover:border-main/40 cursor-pointer"
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  <FileText className="h-4 w-4 shrink-0 text-main" />
                                  <div className="min-w-0">
                                    <p className="truncate font-semibold">{att.originalName}</p>
                                    <p className="text-[10px] text-text">
                                      {att.extension} &bull; {formatBytes(att.sizeBytes)}
                                    </p>
                                  </div>
                                </div>
                                {downloadingId === att.id ? (
                                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-main" />
                                ) : (
                                  <Download className="h-3.5 w-3.5 shrink-0 text-text" />
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <span className="mt-1 px-1 text-[11px] text-text">
                        {formatMessageTime(msg.createdAt)}
                      </span>
                    </div>
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
};
