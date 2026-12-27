import { apiClient } from './apiClient.js';
import {
  FypConversation,
  FypMessage,
  FypMessageAttachment,
  FypMessagesPage,
  TeacherConversationFilter,
} from '../types/fypChat.js';

export const fypChatService = {
  async listConversations(params?: {
    filter?: TeacherConversationFilter;
    search?: string;
  }): Promise<FypConversation[]> {
    const res = await apiClient.get('/fyp-chat/conversations', {
      params: {
        filter: params?.filter || 'ALL',
        search: params?.search?.trim() || undefined,
      },
    });
    return res.data.data?.conversations || [];
  },

  async getMessages(
    conversationId: string,
    params?: { before?: string; limit?: number }
  ): Promise<FypMessagesPage> {
    const res = await apiClient.get(`/fyp-chat/conversations/${conversationId}/messages`, {
      params,
    });
    return res.data.data;
  },

  async sendMessage(
    conversationId: string,
    payload: { body: string; files?: File[] }
  ): Promise<FypMessage> {
    const formData = new FormData();
    formData.append('body', payload.body || '');
    (payload.files || []).forEach((file) => {
      formData.append('files', file);
    });

    const res = await apiClient.post(`/fyp-chat/conversations/${conversationId}/messages`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return res.data.data.message;
  },

  async markAsRead(conversationId: string, lastReadMessageId?: string): Promise<{
    conversationId: string;
    userId: string;
    lastReadAt: string;
  }> {
    const res = await apiClient.patch(`/fyp-chat/conversations/${conversationId}/read`, {
      lastReadMessageId,
    });
    return res.data.data;
  },

  async downloadAttachment(attachment: FypMessageAttachment): Promise<void> {
    const endpoint = attachment.downloadUrl.replace(/^\/api\/v1/, '');
    const res = await apiClient.get(endpoint, {
      responseType: 'blob',
    });
    const blob = new Blob([res.data], { type: attachment.mimeType || 'application/octet-stream' });
    const objectUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = attachment.originalName || 'attachment';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(objectUrl);
  },
};
