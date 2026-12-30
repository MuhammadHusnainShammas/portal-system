import { apiClient } from './apiClient.js';

export type NotificationType =
  | 'PROPOSAL_SUBMITTED'
  | 'PROPOSAL_DECISION'
  | 'TEAM_INVITE'
  | 'CHAT_MESSAGE'
  | 'MILESTONE_COMPLETED'
  | 'FYP2_UNLOCKED'
  | 'PROJECT_COMPLETED'
  | 'FORUM_REPLY'
  | 'TICKET_UPDATE'
  | 'ADMIN_APPROVAL'
  | 'PUBLICATION_UPDATE';

export interface PortalNotification {
  id: string;
  universityId?: string;
  recipientId?: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

export interface NotificationListResponse {
  notifications: PortalNotification[];
  unreadCount: number;
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data?: T;
}

export const notificationService = {
  listNotifications: async (params?: {
    page?: number;
    limit?: number;
    unreadOnly?: boolean;
  }): Promise<NotificationListResponse> => {
    const res = await apiClient.get<ApiResponse<NotificationListResponse>>('/notifications', {
      params,
    });
    return (
      res.data.data ?? {
        notifications: [],
        unreadCount: 0,
        page: 1,
        limit: params?.limit ?? 20,
        total: 0,
        totalPages: 1,
      }
    );
  },

  markAsRead: async (
    notificationId: string
  ): Promise<{ notification: PortalNotification; unreadCount: number }> => {
    const res = await apiClient.patch<
      ApiResponse<{ notification: PortalNotification; unreadCount: number }>
    >(`/notifications/${notificationId}/read`);
    return res.data.data!;
  },

  markAllAsRead: async (): Promise<{ unreadCount: number }> => {
    const res = await apiClient.patch<ApiResponse<{ unreadCount: number }>>(
      '/notifications/read-all'
    );
    return res.data.data!;
  },
};
