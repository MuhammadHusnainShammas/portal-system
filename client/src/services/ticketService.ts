import { apiClient } from './apiClient.js';
import { ApiResponse } from '../types/index.js';
import {
  SupportTicketCategory,
  SupportTicketItem,
  SupportTicketStatus,
} from '../types/ticket.js';

export const ticketService = {
  createTicket: async (payload: {
    title: string;
    category: SupportTicketCategory;
    body: string;
    image?: string;
  }): Promise<SupportTicketItem> => {
    const res = await apiClient.post<ApiResponse<{ ticket: SupportTicketItem }>>(
      '/tickets',
      payload
    );
    return res.data.data!.ticket;
  },

  getMyTickets: async (): Promise<SupportTicketItem[]> => {
    const res = await apiClient.get<ApiResponse<{ tickets: SupportTicketItem[] }>>(
      '/tickets/my'
    );
    return res.data.data?.tickets || [];
  },

  getAllTickets: async (params?: {
    status?: string;
    category?: string;
    search?: string;
  }): Promise<SupportTicketItem[]> => {
    const res = await apiClient.get<ApiResponse<{ tickets: SupportTicketItem[] }>>(
      '/tickets',
      { params }
    );
    return res.data.data?.tickets || [];
  },

  getTicketById: async (id: string): Promise<SupportTicketItem> => {
    const res = await apiClient.get<ApiResponse<{ ticket: SupportTicketItem }>>(
      `/tickets/${id}`
    );
    return res.data.data!.ticket;
  },

  updateTicketStatus: async (
    id: string,
    payload: { status: SupportTicketStatus; adminNote?: string }
  ): Promise<SupportTicketItem> => {
    const res = await apiClient.patch<ApiResponse<{ ticket: SupportTicketItem }>>(
      `/tickets/${id}/status`,
      payload
    );
    return res.data.data!.ticket;
  },
};
