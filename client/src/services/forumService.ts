import { apiClient } from './apiClient.js';
import { ApiResponse } from '../types/index.js';
import {
  ForumCategory,
  ForumFeedResponse,
  ForumFlair,
  ForumPost,
  ForumPostStatus,
  ForumReply,
  ForumSortOption,
  ForumVoteDirection,
  ForumVoteResult,
} from '../types/forum.js';

export const forumService = {
  listPosts: async (params?: {
    category?: string;
    flair?: string;
    search?: string;
    sort?: ForumSortOption;
    status?: ForumPostStatus;
    page?: number;
    limit?: number;
  }): Promise<ForumFeedResponse> => {
    const res = await apiClient.get<ApiResponse<ForumFeedResponse>>('/forum/posts', {
      params,
    });
    return (
      res.data.data || {
        posts: [],
        pagination: { total: 0, page: 1, limit: 10, totalPages: 1 },
      }
    );
  },

  getPostDetail: async (
    postId: string
  ): Promise<{ post: ForumPost; replies: ForumReply[] }> => {
    const res = await apiClient.get<
      ApiResponse<{ post: ForumPost; replies: ForumReply[] }>
    >(`/forum/posts/${postId}`);
    return res.data.data!;
  },

  createPost: async (payload: {
    title: string;
    body: string;
    category?: ForumCategory;
    flair: ForumFlair;
  }): Promise<ForumPost> => {
    const res = await apiClient.post<ApiResponse<{ post: ForumPost }>>(
      '/forum/posts',
      payload
    );
    return res.data.data!.post;
  },

  updatePost: async (
    postId: string,
    payload: {
      title?: string;
      body?: string;
      category?: ForumCategory;
      flair?: ForumFlair;
    }
  ): Promise<ForumPost> => {
    const res = await apiClient.patch<ApiResponse<{ post: ForumPost }>>(
      `/forum/posts/${postId}`,
      payload
    );
    return res.data.data!.post;
  },

  deletePost: async (postId: string): Promise<void> => {
    await apiClient.delete(`/forum/posts/${postId}`);
  },

  approvePost: async (postId: string): Promise<ForumPost> => {
    const res = await apiClient.patch<ApiResponse<{ post: ForumPost }>>(
      `/forum/posts/${postId}/approve`
    );
    return res.data.data!.post;
  },

  removePost: async (postId: string, reason?: string): Promise<ForumPost> => {
    const res = await apiClient.patch<ApiResponse<{ post: ForumPost }>>(
      `/forum/posts/${postId}/remove`,
      reason ? { reason } : {}
    );
    return res.data.data!.post;
  },

  votePost: async (
    postId: string,
    vote: ForumVoteDirection
  ): Promise<ForumVoteResult> => {
    const res = await apiClient.post<ApiResponse<ForumVoteResult>>(
      `/forum/posts/${postId}/vote`,
      { vote }
    );
    return res.data.data!;
  },

  createReply: async (
    postId: string,
    payload: { body: string; parentReplyId?: string | null }
  ): Promise<{ reply: ForumReply; replyCount: number }> => {
    const res = await apiClient.post<
      ApiResponse<{ reply: ForumReply; replyCount: number }>
    >(`/forum/posts/${postId}/replies`, payload);
    return res.data.data!;
  },

  updateReply: async (replyId: string, body: string): Promise<ForumReply> => {
    const res = await apiClient.patch<ApiResponse<{ reply: ForumReply }>>(
      `/forum/replies/${replyId}`,
      { body }
    );
    return res.data.data!.reply;
  },

  deleteReply: async (
    replyId: string
  ): Promise<{ deletedCount: number; replyCount: number }> => {
    const res = await apiClient.delete<
      ApiResponse<{ deletedCount: number; replyCount: number }>
    >(`/forum/replies/${replyId}`);
    return res.data.data!;
  },

  voteReply: async (
    replyId: string,
    vote: ForumVoteDirection
  ): Promise<ForumVoteResult> => {
    const res = await apiClient.post<ApiResponse<ForumVoteResult>>(
      `/forum/replies/${replyId}/vote`,
      { vote }
    );
    return res.data.data!;
  },
};
