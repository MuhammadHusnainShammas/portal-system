import { apiClient } from './apiClient.js';
import { ApiResponse } from '../types/index.js';
import { AdminStudentListItem } from '../types/ticket.js';

export const adminStudentService = {
  listActiveStudents: async (search?: string): Promise<AdminStudentListItem[]> => {
    const res = await apiClient.get<ApiResponse<{ students: AdminStudentListItem[] }>>(
      '/admin/students',
      { params: search ? { search } : undefined }
    );
    return res.data.data?.students || [];
  },

  getStudentById: async (id: string): Promise<AdminStudentListItem> => {
    const res = await apiClient.get<ApiResponse<{ student: AdminStudentListItem }>>(
      `/admin/students/${id}`
    );
    return res.data.data!.student;
  },

  updateStudentLockedFields: async (
    id: string,
    payload: {
      firstName: string;
      lastName: string;
      rollNo: string;
      departmentName: string;
      programName: string;
      semesterLabel: string;
    }
  ): Promise<AdminStudentListItem> => {
    const res = await apiClient.patch<ApiResponse<{ student: AdminStudentListItem }>>(
      `/admin/students/${id}`,
      payload
    );
    return res.data.data!.student;
  },
};
