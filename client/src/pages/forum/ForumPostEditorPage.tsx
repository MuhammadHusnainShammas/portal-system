import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, FileText, Lock, Send } from 'lucide-react';
import { forumService } from '../../services/forumService.js';
import {
  FORUM_FLAIRS,
  ForumFlair,
} from '../../types/forum.js';
import { FLAIR_BADGE_CLASSES, getForumBasePath } from '../../components/forum/forumUi.js';
import { cn } from '../../utils/cn.js';

export const ForumPostEditorPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const basePath = getForumBasePath(location.pathname);

  const [title, setTitle] = useState('');
  const [flair, setFlair] = useState<ForumFlair>('Discussion');
  const [body, setBody] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: existingData, isLoading: loadingExisting, isError } = useQuery({
    queryKey: ['forumPost', id],
    queryFn: () => forumService.getPostDetail(id!),
    enabled: isEdit,
  });

  useEffect(() => {
    if (isEdit && existingData?.post) {
      setTitle(existingData.post.title);
      setFlair(existingData.post.flair);
      setBody(existingData.post.body);
    }
  }, [isEdit, existingData]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        title: title.trim(),
        flair,
        body: body.trim(),
      };
      if (isEdit && id) {
        return forumService.updatePost(id, payload);
      }
      return forumService.createPost(payload);
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['forumPosts'] });
      queryClient.invalidateQueries({ queryKey: ['forumPost', saved.id] });
      queryClient.invalidateQueries({ queryKey: ['myTeacherProfile'] });
      queryClient.invalidateQueries({ queryKey: ['teacherProfileView'] });
      queryClient.invalidateQueries({ queryKey: ['studentProfile'] });
      navigate(`${basePath}/${saved.id}`);
    },
    onError: (err: any) => {
      setErrorMsg(err?.response?.data?.message || 'Unable to save post. Check your inputs.');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (title.trim().length < 3) {
      setErrorMsg('Post title must be at least 3 characters.');
      return;
    }
    if (body.trim().length < 5) {
      setErrorMsg('Post content must be at least 5 characters.');
      return;
    }
    saveMutation.mutate();
  };

  if (isEdit && loadingExisting) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="h-5 w-32 animate-pulse rounded bg-bg" />
        <div className="h-96 animate-pulse rounded-xl border-2 border-border bg-card" />
      </div>
    );
  }

  if (isEdit && (isError || !existingData?.post)) {
    return (
      <div className="mx-auto max-w-3xl rounded-xl border border-danger/30 bg-card p-10 text-center space-y-3">
        <AlertCircle className="mx-auto h-9 w-9 text-danger" />
        <h2 className="text-base font-bold text-heading">Post Not Found</h2>
        <Link
          to={basePath}
          className="inline-flex h-9 items-center rounded-lg bg-main px-4 text-xs font-semibold text-white"
        >
          Back to Forum
        </Link>
      </div>
    );
  }

  if (isEdit && existingData?.post && !existingData.post.author.isAuthor) {
    return (
      <div className="mx-auto max-w-3xl rounded-xl border border-danger/30 bg-card p-10 text-center space-y-3">
        <Lock className="mx-auto h-9 w-9 text-danger" />
        <h2 className="text-base font-bold text-heading">Unauthorized to Edit Post</h2>
        <p className="text-xs text-text">
          Only the original author of this forum post can edit its contents.
        </p>
        <Link
          to={`${basePath}/${id}`}
          className="inline-flex h-9 items-center rounded-lg bg-main px-4 text-xs font-semibold text-white"
        >
          Return to Post
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-10">
      <Link
        to={isEdit && id ? `${basePath}/${id}` : basePath}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-text transition-colors hover:text-heading"
      >
        <ArrowLeft className="h-4 w-4" />
        {isEdit ? 'Back to Post' : 'Back to Forum'}
      </Link>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border-2 border-border bg-card p-6 shadow-xs space-y-5"
      >
        <div className="border-b border-border pb-4">
          <h1 className="text-xl font-bold text-heading">
            {isEdit ? 'Edit Forum Post' : 'Create a New Post'}
          </h1>
          <p className="mt-1 text-xs text-text">
            Start a discussion, ask for FYP guidance, or share academic tips with your campus community.
          </p>
        </div>

        {/* Title */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-heading">Title *</label>
            <span className="text-[11px] font-medium text-text">{title.length} / 180</span>
          </div>
          <input
            type="text"
            maxLength={180}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Write a clear, descriptive title..."
            className="h-10 w-full rounded-lg border border-border px-3 text-sm text-heading"
          />
        </div>

        {/* Flair Selector Pills */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-heading">Flair *</label>
          <div className="flex flex-wrap gap-2">
            {FORUM_FLAIRS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setFlair(item)}
                className={cn(
                  'rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                  flair === item
                    ? 'ring-2 ring-main ' + FLAIR_BADGE_CLASSES[item]
                    : FLAIR_BADGE_CLASSES[item] + ' opacity-70 hover:opacity-100'
                )}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-heading">Content *</label>
          <textarea
            rows={8}
            maxLength={10000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write your question, explanation, or discussion details..."
            className="w-full rounded-lg border border-border p-3 text-sm text-heading"
          />
          <p className="flex items-center gap-1.5 text-[11px] text-text">
            <FileText className="h-3.5 w-3.5 text-main shrink-0" />
            <span>
              Text-only post. Media and file attachments are not supported.
            </span>
          </p>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-danger/30 bg-danger/10 p-3 text-xs font-semibold text-danger">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Footer Buttons */}
        <div className="flex items-center justify-end gap-2.5 border-t border-border pt-4">
          <button
            type="button"
            onClick={() => navigate(isEdit && id ? `${basePath}/${id}` : basePath)}
            className="h-10 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-main px-5 text-xs font-semibold text-white transition-colors hover:bg-main-hover cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700"
          >
            <Send className="h-3.5 w-3.5" />
            <span>
              {saveMutation.isPending
                ? 'Saving...'
                : isEdit
                  ? 'Save Changes'
                  : 'Publish Post'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};
