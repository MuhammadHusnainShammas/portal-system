import { apiClient } from './apiClient.js';
import { User } from '../types/auth.js';
import { ApiResponse } from '../types/index.js';

export interface UserQueryFilters {
  isApproved?: boolean | string;
  role?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface UserListResponse {
  users: User[];
  meta?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface InviteStudentOption {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  identifier?: string;
  semesterLabel?: string;
  currentSemester?: number | null;
  isEligibleSemester7?: boolean;
  isBusyInActiveFyp: boolean;
}

export interface BlockedUserEntry {
  blockId: string;
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  identifier?: string;
  reason?: string;
  blockedAt: string;
}

export const userService = {
  listUsers: async (filters?: UserQueryFilters): Promise<UserListResponse> => {
    const res = await apiClient.get<ApiResponse<{ users: User[] }>>('/users', {
      params: filters,
    });
    return {
      users: res.data.data?.users || [],
      meta: res.data.meta as any,
    };
  },

  getUserById: async (id: string): Promise<User> => {
    const res = await apiClient.get<ApiResponse<{ user: User }>>(`/users/${id}`);
    if (!res.data.data?.user) {
      throw new Error(res.data.message || 'User not found');
    }
    return res.data.data.user;
  },

  approveUser: async (id: string): Promise<User> => {
    const res = await apiClient.patch<ApiResponse<{ user: User }>>(`/users/${id}/approve`);
    if (!res.data.data?.user) {
      throw new Error(res.data.message || 'Failed to approve user');
    }
    return res.data.data.user;
  },

  rejectUser: async (id: string): Promise<void> => {
    await apiClient.patch(`/users/${id}/reject`);
  },

  deleteUser: async (id: string): Promise<void> => {
    await apiClient.delete(`/admin/users/${id}`);
  },

  searchStudentsForInvite: async (search?: string): Promise<InviteStudentOption[]> => {
    const res = await apiClient.get<ApiResponse<{ students: InviteStudentOption[] }>>(
      '/users/students/search',
      { params: search ? { search } : undefined }
    );
    return res.data.data?.students || [];
  },

  getBlockedUsers: async (): Promise<BlockedUserEntry[]> => {
    const res = await apiClient.get<ApiResponse<{ blockedUsers: BlockedUserEntry[] }>>(
      '/users/blocks'
    );
    return res.data.data?.blockedUsers || [];
  },

  blockUser: async (blockedUserId: string, reason?: string): Promise<void> => {
    await apiClient.post('/users/blocks', { blockedUserId, reason });
  },

  unblockUser: async (userId: string): Promise<void> => {
    await apiClient.delete(`/users/blocks/${userId}`);
  },

  updateForumPrivacy: async (hideNameInForum: boolean): Promise<{ hideNameInForum: boolean }> => {
    const res = await apiClient.patch<ApiResponse<{ hideNameInForum: boolean }>>(
      '/users/me/forum-privacy',
      { hideNameInForum }
    );
    return res.data.data || { hideNameInForum };
  },

  getMyProfile: async (): Promise<{
    user: User;
    academic: {
      universityName: string;
      universityCode: string;
      department: string;
      program: string;
      semester: string;
      rollNumber: string;
    };
  }> => {
    const res = await apiClient.get<
      ApiResponse<{
        user: User;
        academic: {
          universityName: string;
          universityCode: string;
          department: string;
          program: string;
          semester: string;
          rollNumber: string;
        };
      }>
    >('/users/me/profile');
    return res.data.data!;
  },

  updateMyProfile: async (payload: {
    firstName?: string;
    lastName?: string;
    avatarUrl?: string;
    phone?: string;
    bio?: string;
    departmentName?: string;
    programName?: string;
    semesterLabel?: string;
  }): Promise<User> => {
    const res = await apiClient.patch<ApiResponse<{ user: User }>>('/users/me/profile', payload);
    return res.data.data!.user;
  },
};
