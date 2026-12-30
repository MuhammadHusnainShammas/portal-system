import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowBigUp, BookOpen, Clock, MessageSquare, MessagesSquare } from 'lucide-react';
import { ProfileForumPostItem } from '../../types/forum.js';
import { FLAIR_BADGE_CLASSES, formatRelativeTime } from '../forum/forumUi.js';
import { cn } from '../../utils/cn.js';

interface ProfileForumPostsCardProps {
  posts?: ProfileForumPostItem[];
  forumBasePath: string;
  emptyDescription?: string;
}

/**
 * Reusable profile section displaying a user's authored Forum posts
 * in the institutional card layout shared by Student and Teacher profiles.
 */
export const ProfileForumPostsCard: React.FC<ProfileForumPostsCardProps> = ({
  posts = [],
  forumBasePath,
  emptyDescription = 'Discussions started in the campus forum will appear here.',
}) => {
  return (
    <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessagesSquare className="h-4 w-4 text-main" />
          <h2 className="text-base font-bold text-heading">Forum Posts</h2>
        </div>
        <span className="rounded-full bg-bg px-2.5 py-0.5 text-xs font-semibold text-text">
          {posts.length}
        </span>
      </div>

      {posts.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-bg/50 p-8 text-center">
          <BookOpen className="mx-auto mb-2 h-8 w-8 text-text/50" />
          <p className="text-sm font-medium text-heading">No Forum Posts Yet</p>
          <p className="mt-1 text-xs text-text">{emptyDescription}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {posts.map((post) => (
            <Link
              key={post.id}
              to={`${forumBasePath}/${post.id}`}
              className="block rounded-xl border-2 border-border bg-card p-4 transition-colors hover:border-main/50"
            >
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    'rounded-full border px-2.5 py-0.5 text-[10px] font-bold',
                    FLAIR_BADGE_CLASSES[post.flair]
                  )}
                >
                  {post.flair}
                </span>
              </div>
              <h3 className="text-sm font-bold text-heading hover:text-main">{post.title}</h3>
              <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-text">
                <span className="inline-flex items-center gap-1 font-medium">
                  <ArrowBigUp className="h-3.5 w-3.5 text-main" />
                  {post.score} score
                </span>
                <span className="inline-flex items-center gap-1">
                  <MessageSquare className="h-3.5 w-3.5" />
                  {post.replyCount} {post.replyCount === 1 ? 'reply' : 'replies'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {formatRelativeTime(post.createdAt)}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
