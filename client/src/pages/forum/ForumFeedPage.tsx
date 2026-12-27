import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  MessageSquare,
  MessagesSquare,
  Plus,
  ShieldAlert,
  Trash2,
  XCircle,
} from 'lucide-react';
import { forumService } from '../../services/forumService.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import {
  FORUM_FLAIRS,
  ForumPostStatus,
  ForumSortOption,
  ForumVoteDirection,
} from '../../types/forum.js';
import {
  FLAIR_BADGE_CLASSES,
  ForumAuthorDisplay,
  ForumVoteControl,
  formatRelativeTime,
  getForumBasePath,
} from '../../components/forum/forumUi.js';
import { SearchInput } from '../../components/shared/SearchInput.js';
import { PaginationBar } from '../../components/shared/PaginationBar.js';
import { FeedbackBanner } from '../../components/shared/FeedbackBanner.js';
import {
  CountFilterTabItem,
  CountFilterTabs,
} from '../../components/student/CountFilterTabs.js';
import { cn } from '../../utils/cn.js';

export const ForumFeedPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'ADMIN';
  const basePath = getForumBasePath(location.pathname);

  const [statusTab, setStatusTab] = useState<ForumPostStatus>('APPROVED');
  const [selectedFlair, setSelectedFlair] = useState<string>('All');
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [sortBy, setSortBy] = useState<ForumSortOption>('newest');
  const [page, setPage] = useState<number>(1);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const queryKey = [
    'forumPosts',
    selectedFlair,
    debouncedSearch,
    sortBy,
    page,
    isAdmin ? statusTab : 'APPROVED',
  ];

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey,
    queryFn: () =>
      forumService.listPosts({
        flair: selectedFlair !== 'All' ? selectedFlair : undefined,
        search: debouncedSearch || undefined,
        sort: sortBy,
        status: isAdmin ? statusTab : undefined,
        page,
        limit: 10,
      }),
  });

  const voteMutation = useMutation({
    mutationFn: ({ postId, vote }: { postId: string; vote: ForumVoteDirection }) =>
      forumService.votePost(postId, vote),
    onSuccess: (res, vars) => {
      queryClient.setQueryData(queryKey, (old: any) => {
        if (!old?.posts) return old;
        return {
          ...old,
          posts: old.posts.map((p: any) =>
            p.id === vars.postId ? { ...p, ...res } : p
          ),
        };
      });
      queryClient.invalidateQueries({ queryKey: ['forumPost', vars.postId] });
    },
  });

  const approveMutation = useMutation({
    mutationFn: (postId: string) => forumService.approvePost(postId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['forumPosts'] });
      setFeedback({ type: 'success', message: 'Post approved and published to the forum.' });
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.message || 'Failed to approve post.',
      });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (postId: string) => forumService.removePost(postId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['forumPosts'] });
      setFeedback({ type: 'success', message: 'Post removed from public forum.' });
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.message || 'Failed to remove post.',
      });
    },
  });

  const deletePostMutation = useMutation({
    mutationFn: (postId: string) => forumService.deletePost(postId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['forumPosts'] });
      setFeedback({ type: 'success', message: 'Post deleted permanently.' });
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.message || 'Failed to delete post.',
      });
    },
  });

  const posts = data?.posts || [];
  const pagination = data?.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 };

  const adminTabs: ReadonlyArray<CountFilterTabItem<ForumPostStatus>> = [
    { key: 'APPROVED', label: 'Published', count: data?.counts?.approved ?? 0 },
    { key: 'PENDING', label: 'Pending Review', count: data?.counts?.pending ?? 0 },
    { key: 'REMOVED', label: 'Removed', count: data?.counts?.removed ?? 0 },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-10">
      {/* Top Bar */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-heading">Forum</h1>
          <p className="mt-1 text-sm text-text">
            Ask questions, share ideas, and discuss with students &amp; faculty.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate(`${basePath}/new`)}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-main px-4 text-xs font-semibold text-white transition-colors hover:bg-main-hover cursor-pointer self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Create Post</span>
        </button>
      </div>

      {/* Admin Feedback Banner */}
      {isAdmin && feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Search, Sort & Flair Filter Toolbar */}
      <div className="rounded-xl border-2 border-border bg-card p-4 shadow-xs space-y-3.5">
        {isAdmin && (
          <div className="border-b border-border pb-3">
            <CountFilterTabs
              tabs={adminTabs}
              activeKey={statusTab}
              onChange={(nextTab) => {
                setStatusTab(nextTab);
                setPage(1);
              }}
            />
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchInput
            value={searchInput}
            onChange={setSearchInput}
            placeholder="Search posts by title, content, or roll number..."
            className="flex-1"
            inputClassName="bg-bg/40 text-xs"
          />

          <select
            aria-label="Sort posts"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as ForumSortOption);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-heading"
          >
            <option value="newest">Newest</option>
            <option value="mostLiked">Top Score</option>
            <option value="mostDiscussed">Most Discussed</option>
          </select>
        </div>

        {/* Flair Pills */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-3">
          <button
            type="button"
            onClick={() => {
              setSelectedFlair('All');
              setPage(1);
            }}
            className={cn(
              'rounded-full px-3 py-1 text-[11px] font-semibold transition-all cursor-pointer border',
              selectedFlair === 'All'
                ? 'border-heading bg-heading text-card'
                : 'border-border bg-bg text-text hover:text-heading'
            )}
          >
            All Flairs
          </button>

          {FORUM_FLAIRS.map((flair) => (
            <button
              key={flair}
              type="button"
              onClick={() => {
                setSelectedFlair(flair);
                setPage(1);
              }}
              className={cn(
                'rounded-full border px-3 py-1 text-[11px] font-semibold transition-all cursor-pointer',
                selectedFlair === flair
                  ? 'ring-2 ring-main/40 ' + FLAIR_BADGE_CLASSES[flair]
                  : FLAIR_BADGE_CLASSES[flair] + ' opacity-80 hover:opacity-100'
              )}
            >
              {flair}
            </button>
          ))}
        </div>
      </div>

      {/* Post List */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-36 animate-pulse rounded-xl border-2 border-border bg-card"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-danger/30 bg-card p-10 text-center space-y-3">
          <AlertCircle className="mx-auto h-8 w-8 text-danger" />
          <p className="text-sm font-bold text-heading">Unable to Load Forum Posts</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="h-9 rounded-lg bg-main px-4 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : posts.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-border bg-card p-12 text-center space-y-3">
          <MessagesSquare className="mx-auto h-9 w-9 text-text/60" />
          <p className="text-sm font-bold text-heading">No Forum Posts Match Your Filters</p>
          <p className="text-xs text-text">
            Start a new text-only discussion, ask an FYP question, or share a helpful academic note.
          </p>
          <button
            type="button"
            onClick={() => navigate(`${basePath}/new`)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-main px-4 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Post</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {posts.map((post) => (
            <div
              key={post.id}
              className="rounded-xl border-2 border-border bg-card p-4 shadow-xs transition-all hover:border-main/40 sm:p-5 space-y-3"
            >
              {/* Reddit-style Top Author Row */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <ForumAuthorDisplay author={post.author} />
                  <span className="inline-flex items-center gap-1 text-[11px] text-text">
                    <Clock className="h-3 w-3" />
                    {formatRelativeTime(post.createdAt)}
                  </span>
                  {post.editedAt && (
                    <span className="rounded bg-bg px-1.5 py-0.5 text-[10px] font-medium text-text">
                      Edited
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {isAdmin && post.moderationSource && (
                    <span
                      className={cn(
                        'rounded-full border px-2 py-0.5 text-[10px] font-bold',
                        post.moderationSource === 'AI'
                          ? 'border-purple-200 bg-purple-50 text-purple-700 dark:border-purple-500/25 dark:bg-purple-500/15 dark:text-purple-400'
                          : 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/25 dark:bg-blue-500/15 dark:text-blue-400'
                      )}
                    >
                      {post.moderationSource}
                    </span>
                  )}
                  <span
                    className={cn(
                      'rounded-full border px-2.5 py-0.5 text-[10px] font-bold',
                      FLAIR_BADGE_CLASSES[post.flair]
                    )}
                  >
                    {post.flair}
                  </span>
                </div>
              </div>

              {/* Title + Preview */}
              <div className="space-y-1.5">
                <Link
                  to={`${basePath}/${post.id}`}
                  className="block text-base font-bold text-heading transition-colors hover:text-main leading-snug"
                >
                  {post.title}
                </Link>
                <p className="line-clamp-2 text-xs leading-relaxed text-text">{post.body}</p>
              </div>

              {/* Admin-Only Moderation Note & Controls */}
              {isAdmin && post.status && post.status !== 'APPROVED' && (
                <div className="flex flex-col gap-2.5 rounded-lg border border-amber-200 bg-amber-50/80 p-3 dark:border-amber-500/25 dark:bg-amber-500/10 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    <div className="space-y-0.5">
                      <p>
                        <strong className="font-semibold">Moderation Reason:</strong>{' '}
                        {post.moderationReason || 'Queued for administrative review.'}
                      </p>
                      {post.moderatedAt && (
                        <p className="text-[11px] opacity-80">
                          Moderated {new Date(post.moderatedAt).toLocaleString()}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={approveMutation.isPending || removeMutation.isPending}
                      onClick={() => approveMutation.mutate(post.id)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Approve &amp; Publish</span>
                    </button>

                    {post.status === 'PENDING' && (
                      <button
                        type="button"
                        disabled={approveMutation.isPending || removeMutation.isPending}
                        onClick={() => removeMutation.mutate(post.id)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-danger/30 bg-card px-3 text-xs font-semibold text-danger transition-colors hover:bg-danger/10 cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Remove</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={deletePostMutation.isPending}
                      onClick={() => {
                        if (window.confirm('Permanently delete this post?')) {
                          deletePostMutation.mutate(post.id);
                        }
                      }}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-semibold text-text transition-colors hover:bg-bg hover:text-danger cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Bottom Action Bar: Upvote/Score/Downvote + Replies */}
              <div className="flex items-center justify-between border-t border-border/60 pt-2.5">
                <div className="flex items-center gap-3">
                  <ForumVoteControl
                    score={post.score}
                    userVote={post.userVote}
                    disabled={voteMutation.isPending}
                    orientation="horizontal"
                    onVote={(direction) =>
                      voteMutation.mutate({ postId: post.id, vote: direction })
                    }
                  />

                  <Link
                    to={`${basePath}/${post.id}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-border bg-bg/60 px-3 text-xs font-semibold text-heading transition-colors hover:bg-bg"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-text" />
                    <span>
                      {post.replyCount} {post.replyCount === 1 ? 'Reply' : 'Replies'}
                    </span>
                  </Link>
                </div>

                <div className="flex items-center gap-3">
                  {isAdmin && (!post.status || post.status === 'APPROVED') && (
                    <>
                      <button
                        type="button"
                        disabled={removeMutation.isPending}
                        onClick={() => removeMutation.mutate(post.id)}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-amber-700 transition-colors hover:bg-amber-500/10 dark:text-amber-400 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Remove</span>
                      </button>
                      <button
                        type="button"
                        disabled={deletePostMutation.isPending}
                        onClick={() => {
                          if (window.confirm('Delete this published forum post?')) {
                            deletePostMutation.mutate(post.id);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-danger transition-colors hover:bg-danger/10 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    </>
                  )}

                  <Link
                    to={`${basePath}/${post.id}`}
                    className="text-xs font-semibold text-main hover:underline"
                  >
                    Open thread &rarr;
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      <PaginationBar
        page={pagination.page}
        totalPages={pagination.totalPages}
        totalItems={pagination.total}
        itemLabel="posts"
        onPageChange={setPage}
      />
    </div>
  );
};
