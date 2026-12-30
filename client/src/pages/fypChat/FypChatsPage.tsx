import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowRight, MessageSquare } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore.js';
import { fypChatService } from '../../services/fypChatService.js';
import { socketClient } from '../../services/socketClient.js';
import {
  FypConversation,
  FypMessage,
  FypMessageAttachment,
  TeacherConversationFilter,
} from '../../types/fypChat.js';
import { FypTeacherConversationSidebar } from '../../components/fypChat/FypTeacherConversationSidebar.js';
import { FypChatHeader } from '../../components/fypChat/FypChatHeader.js';
import { FypMessageList } from '../../components/fypChat/FypMessageList.js';
import { FypChatComposer } from '../../components/fypChat/FypChatComposer.js';
import { FypGroupInfoModal } from '../../components/fypChat/FypGroupInfoModal.js';
import { FeedbackBanner } from '../../components/shared/FeedbackBanner.js';

interface ConversationMessagesState {
  messages: FypMessage[];
  hasMore: boolean;
  nextCursor: string | null;
}

const dedupeAppendMessage = (list: FypMessage[], incoming: FypMessage): FypMessage[] => {
  if (list.some((m) => m.id === incoming.id)) return list;
  return [...list, incoming];
};

export const FypChatsPage: React.FC = () => {
  const { user, accessToken } = useAuthStore();
  const queryClient = useQueryClient();

  const role = user?.role;
  const currentUserId = user?.id || '';
  const isTeacher = role === 'TEACHER';

  const [filter, setFilter] = useState<TeacherConversationFilter>('ALL');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<'list' | 'chat'>('list');

  const [messagesByConvId, setMessagesByConvId] = useState<
    Record<string, ConversationMessagesState>
  >({});
  const [loadingConvIds, setLoadingConvIds] = useState<Record<string, boolean>>({});
  const [loadingOlderConvIds, setLoadingOlderConvIds] = useState<Record<string, boolean>>({});
  const [draftsByConvId, setDraftsByConvId] = useState<Record<string, string>>({});
  const [sendingConvIds, setSendingConvIds] = useState<Record<string, boolean>>({});
  const [groupInfoOpen, setGroupInfoOpen] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const hasConnectedOnceRef = useRef(false);

  const {
    data: fetchedConversations = [],
    isLoading: isConversationsLoading,
    isError: isConversationsError,
  } = useQuery({
    queryKey: ['fypChatConversations', role, filter],
    queryFn: () =>
      fypChatService.listConversations({
        filter: isTeacher ? filter : 'ALL',
      }),
    enabled: Boolean(user && role !== 'ADMIN'),
  });

  const [liveConversations, setLiveConversations] = useState<FypConversation[]>([]);

  useEffect(() => {
    setLiveConversations(fetchedConversations);
  }, [fetchedConversations]);

  const visibleConversations = useMemo(() => {
    const sorted = [...liveConversations].sort((a, b) => {
      const tA = new Date(a.lastMessageAt || a.updatedAt).getTime();
      const tB = new Date(b.lastMessageAt || b.updatedAt).getTime();
      return tB - tA;
    });

    if (!isTeacher) return sorted;

    const afterFilter =
      filter === 'ALL'
        ? sorted
        : sorted.filter((c) =>
            filter === 'PROJECTS' ? c.conversationType === 'PROJECT' : c.conversationType === 'PROPOSAL'
          );

    const q = search.trim().toLowerCase();
    if (!q) return afterFilter;

    return afterFilter.filter((conv) => {
      if (conv.title.toLowerCase().includes(q)) return true;
      if (conv.lastMessageText?.toLowerCase().includes(q)) return true;
      return conv.participants.some(
        (p) =>
          p.fullName.toLowerCase().includes(q) ||
          p.email.toLowerCase().includes(q) ||
          p.identifier.toLowerCase().includes(q)
      );
    });
  }, [liveConversations, isTeacher, filter, search]);

  useEffect(() => {
    if (!isTeacher) {
      setSelectedId(visibleConversations[0]?.id || null);
      return;
    }

    if (selectedId && visibleConversations.some((c) => c.id === selectedId)) {
      return;
    }

    if (visibleConversations.length > 0 && window.innerWidth >= 1024) {
      setSelectedId(visibleConversations[0].id);
    } else if (visibleConversations.length === 0) {
      setSelectedId(null);
    }
  }, [isTeacher, visibleConversations, selectedId]);

  const selectedConversation = useMemo(
    () =>
      visibleConversations.find((c) => c.id === selectedId) ||
      liveConversations.find((c) => c.id === selectedId) ||
      null,
    [visibleConversations, liveConversations, selectedId]
  );

  const loadMessagesForConversation = useCallback(async (convId: string) => {
    setLoadingConvIds((prev) => ({ ...prev, [convId]: true }));
    try {
      const page = await fypChatService.getMessages(convId, { limit: 50 });
      setMessagesByConvId((prev) => ({
        ...prev,
        [convId]: {
          messages: page.messages,
          hasMore: page.hasMore,
          nextCursor: page.nextCursor,
        },
      }));
      setLiveConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? { ...c, participantReadStates: page.participantReadStates, unreadCount: 0 }
            : c
        )
      );
      const latestMsg = page.messages[page.messages.length - 1];
      await fypChatService.markAsRead(convId, latestMsg?.id);
    } catch (err: any) {
      setErrorBanner(err?.response?.data?.message || 'Unable to load conversation messages.');
    } finally {
      setLoadingConvIds((prev) => ({ ...prev, [convId]: false }));
    }
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    socketClient.joinConversation(selectedId);

    if (!messagesByConvId[selectedId]) {
      void loadMessagesForConversation(selectedId);
    } else {
      const existing = liveConversations.find((c) => c.id === selectedId);
      if (existing && existing.unreadCount > 0) {
        const msgs = messagesByConvId[selectedId].messages;
        const latestId = msgs[msgs.length - 1]?.id;
        void fypChatService.markAsRead(selectedId, latestId);
        setLiveConversations((prev) =>
          prev.map((c) => (c.id === selectedId ? { ...c, unreadCount: 0 } : c))
        );
      }
    }
  }, [selectedId, messagesByConvId, loadMessagesForConversation, liveConversations]);

  useEffect(() => {
    if (!accessToken || !user || user.role === 'ADMIN') return;
    const sock = socketClient.connect();
    if (!sock) return;

    const handleIncomingMessage = (payload: { conversationId: string; message: FypMessage }) => {
      if (!payload?.conversationId || !payload?.message) return;
      const { conversationId, message } = payload;

      setMessagesByConvId((prev) => {
        const current = prev[conversationId];
        if (!current) return prev;
        return {
          ...prev,
          [conversationId]: {
            ...current,
            messages: dedupeAppendMessage(current.messages, message),
          },
        };
      });

      const isActiveAndVisible =
        selectedId === conversationId && document.visibilityState !== 'hidden';
      const isOwn = message.senderId === currentUserId;

      if (isActiveAndVisible && !isOwn) {
        void fypChatService.markAsRead(conversationId, message.id);
      }

      setLiveConversations((prev) => {
        const exists = prev.some((c) => c.id === conversationId);
        if (!exists) {
          void queryClient.invalidateQueries({ queryKey: ['fypChatConversations'] });
          return prev;
        }
        return prev.map((c) => {
          if (c.id !== conversationId) return c;
          const nextUnread =
            isOwn || isActiveAndVisible || message.messageType === 'SYSTEM'
              ? c.unreadCount
              : c.unreadCount + 1;
          return {
            ...c,
            lastMessageText:
              message.body ||
              (message.attachments.length === 1
                ? `Sent attachment: ${message.attachments[0].originalName}`
                : `Sent ${message.attachments.length} attachments`),
            lastMessageSenderId: message.senderId,
            lastMessageSenderName: message.senderName,
            lastMessageType: message.messageType,
            lastMessageAt: message.createdAt,
            unreadCount: isActiveAndVisible ? 0 : nextUnread,
            updatedAt: message.createdAt,
          };
        });
      });
    };

    const handleConversationUpdated = (payload: {
      conversation: FypConversation;
      senderId?: string;
    }) => {
      const updated = payload?.conversation;
      if (!updated) return;

      socketClient.joinConversation(updated.id);

      setLiveConversations((prev) => {
        const idx = prev.findIndex((c) => c.id === updated.id);
        if (idx === -1) {
          void queryClient.invalidateQueries({ queryKey: ['fypChatConversations'] });
          return [updated, ...prev];
        }
        const existing = prev[idx];
        const nextList = [...prev];
        nextList[idx] = {
          ...updated,
          unreadCount:
            typeof updated.unreadCount === 'number'
              ? updated.unreadCount
              : existing.id === selectedId
                ? 0
                : payload.senderId && payload.senderId !== currentUserId
                  ? existing.unreadCount
                  : existing.unreadCount,
        };
        return nextList;
      });
    };

    const handleConversationDeleted = (payload: { conversationId: string }) => {
      const deletedId = payload?.conversationId;
      if (!deletedId) return;

      setLiveConversations((prev) => prev.filter((c) => c.id !== deletedId));
      setMessagesByConvId((prev) => {
        const copy = { ...prev };
        delete copy[deletedId];
        return copy;
      });
      setSelectedId((curr) => (curr === deletedId ? null : curr));
      if (selectedId === deletedId) {
        setMobileView('list');
      }
      void queryClient.invalidateQueries({ queryKey: ['fypChatConversations'] });
    };

    const handleReadReceipt = (payload: {
      conversationId: string;
      userId: string;
      lastReadAt: string;
    }) => {
      if (!payload?.conversationId || !payload?.userId) return;
      setLiveConversations((prev) =>
        prev.map((c) => {
          if (c.id !== payload.conversationId) return c;
          const others = c.participantReadStates.filter((rs) => rs.userId !== payload.userId);
          return {
            ...c,
            participantReadStates: [
              ...others,
              { userId: payload.userId, lastReadAt: payload.lastReadAt },
            ],
            unreadCount: payload.userId === currentUserId ? 0 : c.unreadCount,
          };
        })
      );
    };

    const handleReconnectSync = () => {
      if (!hasConnectedOnceRef.current) {
        hasConnectedOnceRef.current = true;
        return;
      }
      if (selectedId) {
        socketClient.joinConversation(selectedId);
        void loadMessagesForConversation(selectedId);
      }
      void queryClient.invalidateQueries({ queryKey: ['fypChatConversations'] });
    };

    sock.on('connect', handleReconnectSync);
    sock.on('fyp_chat:message', handleIncomingMessage);
    sock.on('fyp_chat:conversation_updated', handleConversationUpdated);
    sock.on('fyp_chat:conversation_deleted', handleConversationDeleted);
    sock.on('fyp_chat:read', handleReadReceipt);

    return () => {
      sock.off('connect', handleReconnectSync);
      sock.off('fyp_chat:message', handleIncomingMessage);
      sock.off('fyp_chat:conversation_updated', handleConversationUpdated);
      sock.off('fyp_chat:conversation_deleted', handleConversationDeleted);
      sock.off('fyp_chat:read', handleReadReceipt);
    };
  }, [accessToken, user, selectedId, currentUserId, queryClient, loadMessagesForConversation]);

  const handleSelectConversation = (convId: string) => {
    setSelectedId(convId);
    setMobileView('chat');
    setErrorBanner(null);
  };

  const handleLoadOlder = async () => {
    if (!selectedConversation) return;
    const convId = selectedConversation.id;
    const state = messagesByConvId[convId];
    if (!state?.hasMore || !state.nextCursor || loadingOlderConvIds[convId]) return;

    setLoadingOlderConvIds((prev) => ({ ...prev, [convId]: true }));
    try {
      const older = await fypChatService.getMessages(convId, {
        before: state.nextCursor,
        limit: 50,
      });
      setMessagesByConvId((prev) => {
        const curr = prev[convId] || { messages: [], hasMore: false, nextCursor: null };
        const existingIds = new Set(curr.messages.map((m) => m.id));
        const merged = [
          ...older.messages.filter((m) => !existingIds.has(m.id)),
          ...curr.messages,
        ];
        return {
          ...prev,
          [convId]: {
            messages: merged,
            hasMore: older.hasMore,
            nextCursor: older.nextCursor,
          },
        };
      });
    } catch (err: any) {
      setErrorBanner(err?.response?.data?.message || 'Unable to load older messages.');
    } finally {
      setLoadingOlderConvIds((prev) => ({ ...prev, [convId]: false }));
    }
  };

  const handleSendMessage = async (payload: { body: string; files: File[] }) => {
    if (!selectedConversation) return;
    const targetConversationId = selectedConversation.id;

    setSendingConvIds((prev) => ({ ...prev, [targetConversationId]: true }));
    setErrorBanner(null);

    try {
      const sent = await fypChatService.sendMessage(targetConversationId, payload);
      setDraftsByConvId((prev) => ({ ...prev, [targetConversationId]: '' }));
      setMessagesByConvId((prev) => {
        const curr = prev[targetConversationId] || {
          messages: [],
          hasMore: false,
          nextCursor: null,
        };
        return {
          ...prev,
          [targetConversationId]: {
            ...curr,
            messages: dedupeAppendMessage(curr.messages, sent),
          },
        };
      });
      setLiveConversations((prev) =>
        prev.map((c) =>
          c.id === targetConversationId
            ? {
                ...c,
                lastMessageText:
                  sent.body ||
                  (sent.attachments.length === 1
                    ? `Sent attachment: ${sent.attachments[0].originalName}`
                    : `Sent ${sent.attachments.length} attachments`),
                lastMessageSenderId: sent.senderId,
                lastMessageSenderName: sent.senderName,
                lastMessageType: sent.messageType,
                lastMessageAt: sent.createdAt,
                unreadCount: 0,
                updatedAt: sent.createdAt,
              }
            : c
        )
      );
    } catch (err: any) {
      setErrorBanner(err?.response?.data?.message || 'Failed to send message.');
    } finally {
      setSendingConvIds((prev) => ({ ...prev, [targetConversationId]: false }));
    }
  };

  const handleDownloadAttachment = async (attachment: FypMessageAttachment) => {
    try {
      await fypChatService.downloadAttachment(attachment);
    } catch (err: any) {
      setErrorBanner(err?.response?.data?.message || 'Unable to download attachment.');
    }
  };

  if (isConversationsError) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6">
        <FeedbackBanner
          type="error"
          message="Could not load FYP group conversations. Please refresh and try again."
        />
      </div>
    );
  }

  // Strict Student View: single active full-width conversation or clear empty state
  if (!isTeacher) {
    if (isConversationsLoading) {
      return (
        <div className="flex h-[calc(100vh-9rem)] min-h-[520px] items-center justify-center rounded-2xl border border-border bg-card">
          <p className="text-xs font-medium text-text">Loading FYP Group Chat...</p>
        </div>
      );
    }

    if (!selectedConversation) {
      return (
        <div className="flex h-[calc(100vh-9rem)] min-h-[480px] flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 text-center shadow-xs">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-bg text-main">
            <MessageSquare className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-heading">No Active Conversation</h2>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-text">
            Your FYP group chat will become available once your proposal has been submitted to a supervisor.
          </p>
          <Link
            to="/student/proposals"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-main px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-main-hover"
          >
            Go to My Proposals
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      );
    }

    const msgState = messagesByConvId[selectedConversation.id];

    return (
      <div className="flex h-[calc(100vh-9rem)] min-h-[540px] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
        {errorBanner && (
          <div className="border-b border-border p-3">
            <FeedbackBanner
              type="error"
              message={errorBanner}
              onDismiss={() => setErrorBanner(null)}
            />
          </div>
        )}

        <FypChatHeader
          conversation={selectedConversation}
          onOpenGroupInfo={() => setGroupInfoOpen(true)}
        />

        <FypMessageList
          conversationId={selectedConversation.id}
          messages={msgState?.messages || []}
          currentUserId={currentUserId}
          participants={selectedConversation.participants}
          participantReadStates={selectedConversation.participantReadStates}
          isLoading={Boolean(loadingConvIds[selectedConversation.id]) && !msgState}
          hasMore={Boolean(msgState?.hasMore)}
          isLoadingOlder={Boolean(loadingOlderConvIds[selectedConversation.id])}
          onLoadOlder={() => void handleLoadOlder()}
          onDownloadAttachment={handleDownloadAttachment}
        />

        <FypChatComposer
          draft={draftsByConvId[selectedConversation.id] || ''}
          onDraftChange={(val) =>
            setDraftsByConvId((prev) => ({ ...prev, [selectedConversation.id]: val }))
          }
          onSend={handleSendMessage}
          isReadOnly={selectedConversation.isReadOnly}
          isSending={Boolean(sendingConvIds[selectedConversation.id])}
        />

        <FypGroupInfoModal
          isOpen={groupInfoOpen}
          onClose={() => setGroupInfoOpen(false)}
          conversation={selectedConversation}
          viewerRole="STUDENT"
        />
      </div>
    );
  }

  // Teacher Split View
  const activeMsgState = selectedConversation ? messagesByConvId[selectedConversation.id] : undefined;

  return (
    <div className="flex h-[calc(100vh-9rem)] min-h-[560px] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
      {errorBanner && (
        <div className="border-b border-border p-3">
          <FeedbackBanner
            type="error"
            message={errorBanner}
            onDismiss={() => setErrorBanner(null)}
          />
        </div>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div
          className={
            mobileView === 'list'
              ? 'flex h-full w-full lg:w-auto'
              : 'hidden h-full lg:flex'
          }
        >
          <FypTeacherConversationSidebar
            conversations={visibleConversations}
            selectedId={selectedId}
            onSelect={handleSelectConversation}
            filter={filter}
            onFilterChange={setFilter}
            search={search}
            onSearchChange={setSearch}
            isLoading={isConversationsLoading}
          />
        </div>

        <div
          className={
            mobileView === 'chat'
              ? 'flex min-w-0 flex-1 flex-col'
              : 'hidden min-w-0 flex-1 flex-col lg:flex'
          }
        >
          {selectedConversation ? (
            <>
              <FypChatHeader
                conversation={selectedConversation}
                onOpenGroupInfo={() => setGroupInfoOpen(true)}
                onMobileBack={() => setMobileView('list')}
              />

              <FypMessageList
                conversationId={selectedConversation.id}
                messages={activeMsgState?.messages || []}
                currentUserId={currentUserId}
                participants={selectedConversation.participants}
                participantReadStates={selectedConversation.participantReadStates}
                isLoading={Boolean(loadingConvIds[selectedConversation.id]) && !activeMsgState}
                hasMore={Boolean(activeMsgState?.hasMore)}
                isLoadingOlder={Boolean(loadingOlderConvIds[selectedConversation.id])}
                onLoadOlder={() => void handleLoadOlder()}
                onDownloadAttachment={handleDownloadAttachment}
              />

              <FypChatComposer
                draft={draftsByConvId[selectedConversation.id] || ''}
                onDraftChange={(val) =>
                  setDraftsByConvId((prev) => ({ ...prev, [selectedConversation.id]: val }))
                }
                onSend={handleSendMessage}
                isReadOnly={selectedConversation.isReadOnly}
                isSending={Boolean(sendingConvIds[selectedConversation.id])}
              />
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center bg-bg-whole p-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-card text-text">
                {visibleConversations.length === 0 ? (
                  <AlertCircle className="h-5 w-5" />
                ) : (
                  <MessageSquare className="h-5 w-5" />
                )}
              </div>
              <h3 className="mt-3 text-sm font-bold text-heading">
                {visibleConversations.length === 0
                  ? 'No FYP Conversations Yet'
                  : 'Select a Conversation'}
              </h3>
              <p className="mt-1 max-w-xs text-xs text-text">
                {visibleConversations.length === 0
                  ? 'Conversations appear automatically when students submit FYP proposals to you.'
                  : 'Choose a proposal or project group from the left panel to view messages and files.'}
              </p>
            </div>
          )}
        </div>
      </div>

      <FypGroupInfoModal
        isOpen={groupInfoOpen}
        onClose={() => setGroupInfoOpen(false)}
        conversation={selectedConversation}
        viewerRole="TEACHER"
      />
    </div>
  );
};
