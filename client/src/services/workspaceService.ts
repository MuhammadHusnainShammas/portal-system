import { apiClient } from './apiClient.js';
import {
  IProjectWorkspace,
  IMilestone,
  IMilestoneTemplate,
  IMeeting,
  FypPhase,
  WorkspaceStatus,
  CreateMilestoneInput,
  SubmitMilestoneInput,
  ReviewMilestoneInput,
  CreateMeetingInput,
  UpdateMeetingInput,
  MilestoneStats,
  BoardTaskStatus,
  BoardTaskPriority,
} from '../types/workspace.js';

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data?: T;
}

export const workspaceService = {
  // --- Workspaces ---

  getMyStudentWorkspace: async (): Promise<{
    workspace: IProjectWorkspace | null;
    milestoneStats: MilestoneStats | null;
    upcomingMeeting: IMeeting | null;
  }> => {
    const res = await apiClient.get<
      ApiResponse<{
        workspace: IProjectWorkspace | null;
        milestoneStats: MilestoneStats | null;
        upcomingMeeting: IMeeting | null;
      }>
    >('/workspaces/my');
    return res.data.data || { workspace: null, milestoneStats: null, upcomingMeeting: null };
  },

  getSupervisorWorkspaces: async (): Promise<
    Array<{
      workspace: IProjectWorkspace;
      stats: {
        totalMilestones: number;
        approvedMilestones: number;
        totalTasks?: number;
        completedTasks?: number;
        submittedAwaitingReview: number;
        progressPercentage: number;
      };
      nextMeeting: IMeeting | null;
    }>
  > => {
    const res = await apiClient.get<
      ApiResponse<{
        workspaces: Array<{
          workspace: IProjectWorkspace;
          stats: {
            totalMilestones: number;
            approvedMilestones: number;
            totalTasks?: number;
            completedTasks?: number;
            submittedAwaitingReview: number;
            progressPercentage: number;
          };
          nextMeeting: IMeeting | null;
        }>;
      }>
    >('/workspaces/supervisor');
    return res.data.data?.workspaces || [];
  },

  getWorkspaceById: async (id: string): Promise<IProjectWorkspace> => {
    const res = await apiClient.get<ApiResponse<{ workspace: IProjectWorkspace }>>(`/workspaces/${id}`);
    return res.data.data!.workspace;
  },

  updateWorkspaceStatus: async (id: string, status: WorkspaceStatus): Promise<IProjectWorkspace> => {
    const res = await apiClient.patch<ApiResponse<{ workspace: IProjectWorkspace }>>(
      `/workspaces/${id}/status`,
      { status }
    );
    return res.data.data!.workspace;
  },

  updateWorkspacePhase: async (id: string, phase: FypPhase): Promise<IProjectWorkspace> => {
    const res = await apiClient.patch<ApiResponse<{ workspace: IProjectWorkspace }>>(
      `/workspaces/${id}/phase`,
      { phase }
    );
    return res.data.data!.workspace;
  },

  // --- Admin-Managed Global FYP Milestone Templates ---

  getMilestoneTemplates: async (): Promise<IMilestoneTemplate[]> => {
    const res = await apiClient.get<ApiResponse<{ templates: IMilestoneTemplate[] }>>(
      '/workspaces/milestone-templates'
    );
    return res.data.data?.templates || [];
  },

  createMilestoneTemplate: async (payload: {
    phase: FypPhase;
    title: string;
    description?: string;
    submitTo?: string;
    templateRef?: string;
    dueDate: string;
    order?: number;
    isActive?: boolean;
  }): Promise<IMilestoneTemplate> => {
    const res = await apiClient.post<ApiResponse<{ template: IMilestoneTemplate }>>(
      '/workspaces/milestone-templates',
      payload
    );
    return res.data.data!.template;
  },

  updateMilestoneTemplate: async (
    templateId: string,
    payload: {
      phase?: FypPhase;
      title?: string;
      description?: string;
      submitTo?: string;
      templateRef?: string;
      dueDate?: string;
      order?: number;
      isActive?: boolean;
    }
  ): Promise<IMilestoneTemplate> => {
    const res = await apiClient.patch<ApiResponse<{ template: IMilestoneTemplate }>>(
      `/workspaces/milestone-templates/${templateId}`,
      payload
    );
    return res.data.data!.template;
  },

  deleteMilestoneTemplate: async (templateId: string): Promise<void> => {
    await apiClient.delete(`/workspaces/milestone-templates/${templateId}`);
  },

  reorderMilestoneTemplates: async (
    orderedIds: string[],
    phase?: FypPhase
  ): Promise<IMilestoneTemplate[]> => {
    const res = await apiClient.patch<ApiResponse<{ templates: IMilestoneTemplate[] }>>(
      '/workspaces/milestone-templates/reorder',
      { orderedIds, ...(phase ? { phase } : {}) }
    );
    return res.data.data?.templates || [];
  },

  // --- Shared Project Milestones Toggle & Kanban Board ---

  toggleWorkspaceMilestone: async (
    workspaceId: string,
    milestoneId: string,
    completed: boolean,
    completedAt?: string
  ): Promise<IProjectWorkspace> => {
    const res = await apiClient.patch<ApiResponse<{ workspace: IProjectWorkspace }>>(
      `/workspaces/${workspaceId}/milestones/${milestoneId}/toggle`,
      { completed, ...(completedAt ? { completedAt } : {}) }
    );
    return res.data.data!.workspace;
  },

  createBoardTask: async (
    workspaceId: string,
    payload: {
      title: string;
      description?: string;
      status?: BoardTaskStatus;
      priority?: BoardTaskPriority;
      tags?: string[];
      dueDate?: string | null;
      assigneeId?: string | null;
    }
  ): Promise<IProjectWorkspace> => {
    const res = await apiClient.post<ApiResponse<{ workspace: IProjectWorkspace }>>(
      `/workspaces/${workspaceId}/tasks`,
      payload
    );
    return res.data.data!.workspace;
  },

  updateBoardTask: async (
    workspaceId: string,
    taskId: string,
    payload: {
      title?: string;
      description?: string;
      status?: BoardTaskStatus;
      priority?: BoardTaskPriority;
      tags?: string[];
      dueDate?: string | null;
      assigneeId?: string | null;
      order?: number;
    }
  ): Promise<IProjectWorkspace> => {
    const res = await apiClient.patch<ApiResponse<{ workspace: IProjectWorkspace }>>(
      `/workspaces/${workspaceId}/tasks/${taskId}`,
      payload
    );
    return res.data.data!.workspace;
  },

  deleteBoardTask: async (workspaceId: string, taskId: string): Promise<IProjectWorkspace> => {
    const res = await apiClient.delete<ApiResponse<{ workspace: IProjectWorkspace }>>(
      `/workspaces/${workspaceId}/tasks/${taskId}`
    );
    return res.data.data!.workspace;
  },

  // --- Legacy / Academic Milestones & Meetings ---

  getWorkspaceMilestones: async (workspaceId: string): Promise<IMilestone[]> => {
    const res = await apiClient.get<ApiResponse<{ milestones: IMilestone[] }>>(
      `/workspaces/${workspaceId}/milestones`
    );
    return res.data.data?.milestones || [];
  },

  createMilestone: async (
    workspaceId: string,
    payload: CreateMilestoneInput
  ): Promise<IMilestone> => {
    const res = await apiClient.post<ApiResponse<{ milestone: IMilestone }>>(
      `/workspaces/${workspaceId}/milestones`,
      payload
    );
    return res.data.data!.milestone;
  },

  submitMilestone: async (id: string, payload: SubmitMilestoneInput): Promise<IMilestone> => {
    const res = await apiClient.patch<ApiResponse<{ milestone: IMilestone }>>(
      `/workspaces/milestones/${id}/submit`,
      payload
    );
    return res.data.data!.milestone;
  },

  reviewMilestone: async (id: string, payload: ReviewMilestoneInput): Promise<IMilestone> => {
    const res = await apiClient.patch<ApiResponse<{ milestone: IMilestone }>>(
      `/workspaces/milestones/${id}/review`,
      payload
    );
    return res.data.data!.milestone;
  },

  getWorkspaceMeetings: async (workspaceId: string): Promise<IMeeting[]> => {
    const res = await apiClient.get<ApiResponse<{ meetings: IMeeting[] }>>(
      `/workspaces/${workspaceId}/meetings`
    );
    return res.data.data?.meetings || [];
  },

  scheduleMeeting: async (workspaceId: string, payload: CreateMeetingInput): Promise<IMeeting> => {
    const res = await apiClient.post<ApiResponse<{ meeting: IMeeting }>>(
      `/workspaces/${workspaceId}/meetings`,
      payload
    );
    return res.data.data!.meeting;
  },

  getMyMeetings: async (): Promise<IMeeting[]> => {
    const res = await apiClient.get<ApiResponse<{ meetings: IMeeting[] }>>('/workspaces/meetings/my');
    return res.data.data?.meetings || [];
  },

  updateMeeting: async (id: string, payload: UpdateMeetingInput): Promise<IMeeting> => {
    const res = await apiClient.patch<ApiResponse<{ meeting: IMeeting }>>(
      `/workspaces/meetings/${id}`,
      payload
    );
    return res.data.data!.meeting;
  },
};
