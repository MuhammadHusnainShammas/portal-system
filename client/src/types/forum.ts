export const FORUM_CATEGORIES = [
  'General',
  'FYP Help',
  'Academics',
  'Coding & Tech',
  'Announcements',
] as const;

export const FORUM_FLAIRS = [
  'Discussion',
  'Help',
  'Question',
  'Resource',
  'Bug/Issue',
  'Announcement',
] as const;

export type ForumCategory = (typeof FORUM_CATEGORIES)[number];
export type ForumFlair = (typeof FORUM_FLAIRS)[number];
export type ForumSortOption = 'newest' | 'mostLiked' | 'mostDiscussed';
export type ForumVoteDirection = 'up' | 'down';
export type ForumPostStatus = 'PENDING' | 'APPROVED' | 'REMOVED';
export type ForumModerationSource = 'AI' | 'ADMIN' | null;

export interface ForumAuthor {
  profileId: string | null;
  displayName: string | null;
  rollNo: string | null;
  avatarUrl?: string | null;
  role: 'ADMIN' | 'TEACHER' | 'STUDENT';
  isNameHidden: boolean;
  isAuthor: boolean;
}

export interface ForumVoteResult {
  upvotesCount: number;
  downvotesCount: number;
  score: number;
  userVote: 1 | -1 | 0;
}

export interface ForumPost {
  id: string;
  title: string;
  body: string;
  category: ForumCategory;
  flair: ForumFlair;
  author: ForumAuthor;
  upvotesCount: number;
  downvotesCount: number;
  score: number;
  userVote: 1 | -1 | 0;
  replyCount: number;
  status?: ForumPostStatus;
  moderationSource?: ForumModerationSource;
  moderationReason?: string;
  moderatedAt?: string | null;
  editedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ForumReply {
  id: string;
  postId: string;
  parentReplyId: string | null;
  body: string;
  author: ForumAuthor;
  upvotesCount: number;
  downvotesCount: number;
  score: number;
  userVote: 1 | -1 | 0;
  editedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileForumPostItem {
  id: string;
  title: string;
  category: ForumCategory;
  flair: ForumFlair;
  score: number;
  replyCount: number;
  createdAt: string;
}

export interface ForumFeedResponse {
  posts: ForumPost[];
  counts?: {
    approved: number;
    pending: number;
    removed: number;
  };
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
