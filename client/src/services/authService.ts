import { apiClient } from './apiClient.js';
import {
  LoginCredentials,
  RegisterPayload,
  AuthResponseData,
  RegisterResponseData,
  UniversityOption,
  PublicDepartmentOption,
  User,
} from '../types/auth.js';
import { ApiResponse } from '../types/index.js';

export const authService = {
  login: async (credentials: LoginCredentials): Promise<AuthResponseData> => {
    const res = await apiClient.post<ApiResponse<AuthResponseData>>('/auth/login', credentials);
    if (!res.data.data) {
      throw new Error(res.data.message || 'Login failed');
    }
    return res.data.data;
  },

  register: async (payload: RegisterPayload): Promise<RegisterResponseData> => {
    const res = await apiClient.post<ApiResponse<{ user: User }>>('/auth/register', payload);
    return {
      user: res.data.data?.user as User,
      message: res.data.message || 'Registration successful. Your account is pending admin approval.',
    };
  },

  refresh: async (): Promise<AuthResponseData> => {
    const res = await apiClient.post<ApiResponse<AuthResponseData>>('/auth/refresh');
    if (!res.data.data) {
      throw new Error(res.data.message || 'Session refresh failed');
    }
    return res.data.data;
  },

  logout: async (): Promise<void> => {
    await apiClient.post<ApiResponse<void>>('/auth/logout');
  },

  getMe: async (): Promise<{ user: User }> => {
    const res = await apiClient.get<ApiResponse<{ user: User }>>('/auth/me');
    if (!res.data.data) {
      throw new Error(res.data.message || 'Failed to fetch current user');
    }
    return res.data.data;
  },

  getPublicUniversities: async (): Promise<UniversityOption[]> => {
    const res = await apiClient.get<ApiResponse<{ universities: UniversityOption[] }>>('/auth/universities');
    return res.data.data?.universities || [];
  },

  getPublicDepartments: async (): Promise<PublicDepartmentOption[]> => {
    const res = await apiClient.get<ApiResponse<{ departments: PublicDepartmentOption[] }>>('/auth/departments');
    return res.data.data?.departments || [];
  },

  changePassword: async (payload: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }): Promise<string> => {
    const res = await apiClient.patch<ApiResponse<void>>('/auth/change-password', payload);
    return res.data.message || 'Password updated successfully.';
  },

  forgotPassword: async (payload: {
    rollNumberId: string;
    email: string;
  }): Promise<string> => {
    const res = await apiClient.post<ApiResponse<void>>('/auth/forgot-password', payload);
    return (
      res.data.message ||
      'A password reset link has been sent to your registered email address.'
    );
  },

  resetPassword: async (payload: {
    token: string;
    newPassword: string;
    confirmPassword: string;
  }): Promise<string> => {
    const res = await apiClient.post<ApiResponse<void>>('/auth/reset-password', payload);
    return res.data.message || 'Password reset successful. You can now log in with your new password.';
  },
};
