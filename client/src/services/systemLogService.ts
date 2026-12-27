import { apiClient } from './apiClient.js';
import { ApiResponse } from '../types/index.js';
import { SystemLogListResponse } from '../types/systemLog.js';

export const systemLogService = {
  listLogs: async (params?: {
    search?: string;
    category?: string;
    action?: string;
    status?: string;
    source?: string;
    page?: number;
    limit?: number;
  }): Promise<SystemLogListResponse> => {
    const res = await apiClient.get<ApiResponse<SystemLogListResponse>>('/admin/logs', {
      params,
    });
    return (
      res.data.data || {
        logs: [],
        pagination: { total: 0, page: 1, limit: 20, totalPages: 1 },
      }
    );
  },
};
