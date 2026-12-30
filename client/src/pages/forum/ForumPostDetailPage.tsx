import React, { useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  CornerDownRight,
  MessageSquare,
  Pencil,
  Send,
  ShieldAlert,
  Trash2,
  XCircle,
} from 'lucide-react';
import { forumService } from '../../services/forumService.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { ForumReply, ForumVoteDirection } from '../../types/forum.js';
import {
  FLAIR_BADGE_CLASSES,
  ForumAuthorDisplay,
  ForumVoteControl,
  formatRelativeTime,
  getForumBasePath,
} from '../../components/forum/forumUi.js';
import { cn } from '../../utils/cn.js';

interface ReplyTreeNode {
  reply: ForumReply;
  children: ReplyTreeNode[];
}

const buildReplyTree = (replies: ForumReply[]): ReplyTreeNode[] => {
  const nodeMap = new Map<string, ReplyTreeNode>();
  replies.forEach((r) => nodeMap.set(r.id, { reply: r, children: [] }));

  const roots: ReplyTreeNode[] = [];
  replies.forEach((r) => {
    const node = nodeMap.get(r.id)!;
    if (r.parentReplyId && nodeMap.has(r.parentReplyId)) {
      nodeMap.get(r.parentReplyId)!.children.push(node);
    } else {
      roots.push(node);
    }
  });
  return roots;
};

export const ForumPostDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'ADMIN';
  const basePath = getForumBasePath(location.pathname);
  const topReplyInputRef = useRef<HTMLTextAreaElement | null>(null);

  const [newReplyBody, setNewReplyBody] = useState('');
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [nestedReplyBody, setNestedReplyBody] = useState('');
  const [editingReplyId, setEditingReplyId] = useState<string | null>(null);
  const [editingReplyBody, setEditingReplyBody] = useState('');
  const [confirmDeletePost, setConfirmDeletePost] = useState(false);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['forumPost', id],
    queryFn: () => forumService.getPostDetail(id!),
    enabled: Boolean(id),
  });

  const post = data?.post;
  const replies = data?.replies || [];
  const replyTree = useMemo(() => buildReplyTree(replies), [replies]);

  const invalidateForum = () => {
    queryClient.invalidateQueries({ queryKey: ['forumPost', id] });
    queryClient.invalidateQueries({ queryKey: ['forumPosts'] });
    queryClient.invalidateQueries({ queryKey: ['myTeacherProfile'] });
    queryClient.invalidateQueries({ queryKey: ['teacherProfileView'] });
    queryClient.invalidateQueries({ queryKey: ['studentProfile'] });
  };

  const postVoteMutation = useMutation({
    mutationFn: (vote: ForumVoteDirection) => forumService.votePost(id!, vote),
    onSuccess: (res) => {
      queryClient.setQueryData(['forumPost', id], (old: any) =>
        old ? { ...old, post: { ...old.post, ...res } } : old
      );
      queryClient.invalidateQueries({ queryKey: ['forumPosts'] });
      queryClient.invalidateQueries({ queryKey: ['myTeacherProfile'] });
      queryClient.invalidateQueries({ queryKey: ['studentProfile'] });
    },
  });

  const deletePostMutation = useMutation({
    mutationFn: () => forumService.deletePost(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['forumPosts'] });
      queryClient.invalidateQueries({ queryKey: ['myTeacherProfile'] });
      queryClient.invalidateQueries({ queryKey: ['teacherProfileView'] });
      queryClient.invalidateQueries({ queryKey: ['studentProfile'] });
      navigate(basePath);
    },
  });

  const approvePostMutation = useMutation({
    mutationFn: () => forumService.approvePost(id!),
    onSuccess: () => {
      invalidateForum();
    },
  });

  const removePostMutation = useMutation({
    mutationFn: () => forumService.removePost(id!),
    onSuccess: () => {
      invalidateForum();
    },
  });

  const createReplyMutation = useMutation({
    mutationFn: (payload: { body: string; parentReplyId?: string | null }) =>
      forumService.createReply(id!, payload),
    onSuccess: (_, vars) => {
      if (vars.parentReplyId) {
        setNestedReplyBody('');
        setReplyingToId(null);
      } else {
        setNewReplyBody('');
      }
      invalidateForum();
    },
  });

  const updateReplyMutation = useMutation({
    mutationFn: ({ replyId, body }: { replyId: string; body: string }) =>
      forumService.updateReply(replyId, body),
    onSuccess: () => {
      setEditingReplyId(null);
      setEditingReplyBody('');
      invalidateForum();
    },
  });

  const deleteReplyMutation = useMutation({
    mutationFn: (replyId: string) => forumService.deleteReply(replyId),
    onSuccess: () => {
      invalidateForum();
    },
  });

  const replyVoteMutation = useMutation({
    mutationFn: ({ replyId, vote }: { replyId: string; vote: ForumVoteDirection }) =>
      forumService.voteReply(replyId, vote),
    onSuccess: (res, vars) => {
      queryClient.setQueryData(['forumPost', id], (old: any) => {
        if (!old?.replies) return old;
        return {
          ...old,
          replies: old.replies.map((r: ForumReply) =>
            r.id === vars.replyId ? { ...r, ...res } : r
          ),
        };
      });
    },
  });

  const renderReplyNode = (node: ReplyTreeNode, depth = 0): React.ReactNode => {
    const { reply, children } = node;
    const isEditing = editingReplyId === reply.id;
    const isReplyingInline = replyingToId === reply.id;

    return (
      <div
        key={reply.id}
        className={cn(
          'space-y-3',
          depth > 0 && 'ml-4 border-l-2 border-border pl-4 sm:ml-6'
        )}
      >
        <div className="rounded-xl border border-border bg-card p-4 space-y-2.5">
          {/* Reply Header */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <ForumAuthorDisplay author={reply.author} />
              <span className="inline-flex items-center gap-1 text-[11px] text-text">
                <Clock className="h-3 w-3" />
                {formatRelativeTime(reply.createdAt)}
              </span>
              {reply.editedAt && (
                <span className="rounded bg-bg px-1.5 py-0.5 text-[10px] font-medium text-text">
                  Edited
                </span>
              )}
            </div>

            {(reply.author.isAuthor || isAdmin) && !isEditing && (
              <div className="flex items-center gap-1.5">
                {reply.author.isAuthor && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingReplyId(reply.id);
                      setEditingReplyBody(reply.body);
                    }}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-border px-2 text-[11px] font-semibold text-heading hover:bg-bg cursor-pointer"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>Edit</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={deleteReplyMutation.isPending}
                  onClick={() => {
                    if (window.confirm('Delete this reply? Nested responses will also be removed.')) {
                      deleteReplyMutation.mutate(reply.id);
                    }
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-danger/30 px-2 text-[11px] font-semibold text-danger hover:bg-danger/10 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Delete</span>
                </button>
              </div>
            )}
          </div>

          {/* Reply Body / Inline Edit */}
          {isEditing ? (
            <div className="space-y-2">
              <textarea
                rows={3}
                value={editingReplyBody}
                onChange={(e) => setEditingReplyBody(e.target.value)}
                className="w-full rounded-lg border border-border p-2.5 text-xs text-heading"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingReplyId(null)}
                  className="h-8 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!editingReplyBody.trim() || updateReplyMutation.isPending}
                  onClick={() =>
                    updateReplyMutation.mutate({
                      replyId: reply.id,
                      body: editingReplyBody.trim(),
                    })
                  }
                  className="h-8 rounded-lg bg-main px-3 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700"
                >
                  Save Changes
                </button>
              </div>
            </div>
          ) : (
            <p className="whitespace-pre-wrap text-xs leading-relaxed text-heading">
              {reply.body}
            </p>
          )}

          {/* Reply Actions: Upvote/Score/Downvote + Reply */}
          <div className="flex items-center gap-3 pt-1">
            <ForumVoteControl
              score={reply.score}
              userVote={reply.userVote}
              disabled={replyVoteMutation.isPending}
              orientation="horizontal"
              onVote={(direction) =>
                replyVoteMutation.mutate({ replyId: reply.id, vote: direction })
              }
            />

            <button
              type="button"
              onClick={() => {
                if (isReplyingInline) {
                  setReplyingToId(null);
                  setNestedReplyBody('');
                } else {
                  setReplyingToId(reply.id);
                  setNestedReplyBody('');
                }
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-text hover:bg-bg hover:text-heading cursor-pointer"
            >
              <CornerDownRight className="h-3.5 w-3.5" />
              <span>Reply</span>
            </button>
          </div>

          {/* Inline Nested Reply Box */}
          {isReplyingInline && (
            <div className="mt-2 space-y-2 rounded-lg border border-border bg-bg/50 p-3">
              <textarea
                rows={2}
                value={nestedReplyBody}
                onChange={(e) => setNestedReplyBody(e.target.value)}
                placeholder="Write a text-only nested reply..."
                className="w-full rounded-lg border border-border bg-card p-2.5 text-xs text-heading"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReplyingToId(null)}
                  className="h-8 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!nestedReplyBody.trim() || createReplyMutation.isPending}
                  onClick={() =>
                    createReplyMutation.mutate({
                      body: nestedReplyBody.trim(),
                      parentReplyId: reply.id,
                    })
                  }
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-main px-3 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700"
                >
                  <Send className="h-3 w-3" />
                  <span>Post Reply</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {children.length > 0 && (
          <div className="space-y-3">{children.map((child) => renderReplyNode(child, depth + 1))}</div>
        )}
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="h-5 w-32 animate-pulse rounded bg-bg" />
        <div className="h-56 animate-pulse rounded-xl border-2 border-border bg-card" />
        <div className="h-36 animate-pulse rounded-xl border-2 border-border bg-card" />
      </div>
    );
  }

  if (isError || !post) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Link
          to={basePath}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-text hover:text-heading"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Forum
        </Link>

        <div className="rounded-xl border border-danger/30 bg-card p-10 text-center space-y-2">
          <AlertCircle className="mx-auto h-9 w-9 text-danger" />
          <h2 className="text-base font-bold text-heading">Forum Post Not Found</h2>
          <p className="text-xs text-text">
            {(error as any)?.response?.data?.message || 'This post may have been removed.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-12">
      <Link
        to={basePath}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-text transition-colors hover:text-heading"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Forum
      </Link>

      {/* Main Post Card */}
      <div className="rounded-xl border-2 border-border bg-card p-6 shadow-xs space-y-4">
        {/* Top Reddit-Style Author Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <ForumAuthorDisplay author={post.author} />
            <span className="inline-flex items-center gap-1 text-xs text-text">
              <Clock className="h-3.5 w-3.5" />
              {formatRelativeTime(post.createdAt)}
            </span>
            {post.editedAt && (
              <span className="rounded bg-bg px-2 py-0.5 text-[11px] font-medium text-text">
                Edited
              </span>
            )}
          </div>

          {(post.author.isAuthor || isAdmin) && (
            <div className="flex items-center gap-2">
              {post.author.isAuthor && (
                <button
                  type="button"
                  onClick={() => navigate(`${basePath}/${post.id}/edit`)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setConfirmDeletePost(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-danger/30 bg-card px-3 text-xs font-semibold text-danger hover:bg-danger/10 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            </div>
          )}
        </div>

        {/* Admin-Only Moderation Controls on Detail View */}
        {isAdmin && post.status && post.status !== 'APPROVED' && (
          <div className="flex flex-col gap-2.5 rounded-lg border border-amber-200 bg-amber-50/80 p-3 dark:border-amber-500/25 dark:bg-amber-500/10 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                <strong className="font-semibold">
                  {post.moderationSource || 'SYSTEM'} • {post.status}:
                </strong>{' '}
                {post.moderationReason || 'Queued for administrative review.'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={approvePostMutation.isPending || removePostMutation.isPending}
                onClick={() => approvePostMutation.mutate()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Approve &amp; Publish</span>
              </button>

              {post.status === 'PENDING' && (
                <button
                  type="button"
                  disabled={approvePostMutation.isPending || removePostMutation.isPending}
                  onClick={() => removePostMutation.mutate()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-danger/30 bg-card px-3 text-xs font-semibold text-danger hover:bg-danger/10 cursor-pointer disabled:opacity-50"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  <span>Remove</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Title + Flair Pill */}
        <div className="space-y-2 border-b border-border pb-4">
          <h1 className="text-xl font-bold tracking-tight text-heading">{post.title}</h1>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'rounded-full border px-3 py-0.5 text-xs font-bold',
                FLAIR_BADGE_CLASSES[post.flair]
              )}
            >
              {post.flair}
            </span>
          </div>
        </div>

        <div className="whitespace-pre-wrap text-sm leading-relaxed text-heading">
          {post.body}
        </div>

        {/* Action Bar: Upvote/Score/Downvote + Reply */}
        <div className="flex items-center gap-3 border-t border-border pt-4">
          <ForumVoteControl
            score={post.score}
            userVote={post.userVote}
            disabled={postVoteMutation.isPending}
            orientation="horizontal"
            onVote={(direction) => postVoteMutation.mutate(direction)}
          />

          <button
            type="button"
            onClick={() => topReplyInputRef.current?.focus()}
            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Reply ({post.replyCount})</span>
          </button>
        </div>
      </div>

      {/* Add Reply Box */}
      <div className="rounded-xl border-2 border-border bg-card p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-heading">Add a Reply</h2>
          <span className="text-[11px] text-text">Text-only response</span>
        </div>

        <textarea
          ref={topReplyInputRef}
          rows={3}
          value={newReplyBody}
          onChange={(e) => setNewReplyBody(e.target.value)}
          placeholder="Share an answer, helpful tip, or follow-up question..."
          className="w-full rounded-lg border border-border p-3 text-xs text-heading"
        />

        <div className="flex justify-end">
          <button
            type="button"
            disabled={!newReplyBody.trim() || createReplyMutation.isPending}
            onClick={() =>
              createReplyMutation.mutate({
                body: newReplyBody.trim(),
                parentReplyId: null,
              })
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-main px-4 text-xs font-semibold text-white transition-colors hover:bg-main-hover cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{createReplyMutation.isPending ? 'Posting...' : 'Post Reply'}</span>
          </button>
        </div>
      </div>

      {/* Threaded / Nested Replies Section */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-heading">
          Discussion Thread ({replies.length})
        </h2>

        {replyTree.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-xs text-text">
            No replies yet. Be the first to respond to this thread.
          </div>
        ) : (
          <div className="space-y-3">
            {replyTree.map((node) => renderReplyNode(node, 0))}
          </div>
        )}
      </div>

      {/* Confirm Delete Post Dialog */}
      {confirmDeletePost && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-heading">Delete Post?</h3>
            <p className="text-xs leading-relaxed text-text">
              This will permanently delete your post and all nested replies in this discussion.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeletePost(false)}
                className="h-9 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletePostMutation.isPending}
                onClick={() => deletePostMutation.mutate()}
                className="h-9 rounded-lg bg-danger px-4 text-xs font-semibold text-white hover:opacity-90 cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700"
              >
                {deletePostMutation.isPending ? 'Deleting...' : 'Delete Post'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
