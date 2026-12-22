import { apiClient } from './apiClient.js';
import {
  IFYPProposal,
  SubmitProposalInput,
  UpdateProposalInput,
  ReviewProposalInput,
  ProposalQueryInput,
  SupervisorStats,
} from '../types/proposal.js';

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data?: T;
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export const proposalService = {
  /**
   * Create or submit a new FYP proposal (DRAFT or PENDING)
   */
  submitProposal: async (payload: SubmitProposalInput): Promise<IFYPProposal> => {
    const res = await apiClient.post<ApiResponse<{ proposal: IFYPProposal }>>('/proposals', payload);
    return res.data.data!.proposal;
  },

  /**
   * Edit a DRAFT or REVISION_REQUESTED proposal, optionally sending it
   */
  updateProposal: async (proposalId: string, payload: UpdateProposalInput): Promise<IFYPProposal> => {
    const res = await apiClient.patch<ApiResponse<{ proposal: IFYPProposal }>>(
      `/proposals/${proposalId}`,
      payload
    );
    return res.data.data!.proposal;
  },

  /**
   * Duplicate any proposal into a fresh editable DRAFT copy
   */
  duplicateProposal: async (proposalId: string): Promise<IFYPProposal> => {
    const res = await apiClient.post<ApiResponse<{ proposal: IFYPProposal }>>(
      `/proposals/${proposalId}/duplicate`
    );
    return res.data.data!.proposal;
  },

  /**
   * Delete a DRAFT, REJECTED, or WITHDRAWN proposal
   */
  deleteProposal: async (proposalId: string): Promise<void> => {
    await apiClient.delete(`/proposals/${proposalId}`);
  },

  /**
   * Get all proposals submitted by (or joined by) current student
   */
  getMyProposals: async (): Promise<IFYPProposal[]> => {
    const res = await apiClient.get<ApiResponse<{ proposals: IFYPProposal[] }>>('/proposals/me');
    return res.data.data?.proposals || [];
  },

  /**
   * Get incoming team invitations for current student
   */
  getMyTeamInvites: async (): Promise<IFYPProposal[]> => {
    const res = await apiClient.get<ApiResponse<{ invites: IFYPProposal[] }>>(
      '/proposals/invites/me'
    );
    return res.data.data?.invites || [];
  },

  /**
   * Accept or reject a teammate invitation
   */
  respondToInvite: async (
    proposalId: string,
    decision: 'ACCEPT' | 'REJECT'
  ): Promise<IFYPProposal> => {
    const res = await apiClient.patch<ApiResponse<{ proposal: IFYPProposal }>>(
      `/proposals/${proposalId}/invites/respond`,
      { decision }
    );
    return res.data.data!.proposal;
  },

  /**
   * Get all proposals received by current teacher
   */
  getReceivedProposals: async (
    params?: ProposalQueryInput
  ): Promise<{
    proposals: IFYPProposal[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    supervisorStats: SupervisorStats | null;
  }> => {
    const res = await apiClient.get<
      ApiResponse<{
        proposals: IFYPProposal[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
        supervisorStats: SupervisorStats | null;
      }>
    >('/proposals/received', { params });
    return (
      res.data.data || {
        proposals: [],
        total: 0,
        page: 1,
        limit: 10,
        totalPages: 1,
        supervisorStats: null,
      }
    );
  },

  /**
   * Review proposal (ACCEPT, REJECT, or REQUEST_REVISION)
   */
  reviewProposal: async (proposalId: string, payload: ReviewProposalInput): Promise<IFYPProposal> => {
    const res = await apiClient.patch<ApiResponse<{ proposal: IFYPProposal }>>(
      `/proposals/${proposalId}/review`,
      payload
    );
    return res.data.data!.proposal;
  },

  /**
   * Withdraw student's own PENDING or AWAITING_TEAM_APPROVAL proposal
   */
  withdrawProposal: async (proposalId: string): Promise<IFYPProposal> => {
    const res = await apiClient.patch<ApiResponse<{ proposal: IFYPProposal }>>(
      `/proposals/${proposalId}/withdraw`
    );
    return res.data.data!.proposal;
  },

  /**
   * Send AWAITING_TEAM_APPROVAL proposal to supervisor once all teammates have accepted
   */
  sendToSupervisor: async (proposalId: string): Promise<IFYPProposal> => {
    const res = await apiClient.post<ApiResponse<{ proposal: IFYPProposal }>>(
      `/proposals/${proposalId}/send-to-supervisor`
    );
    return res.data.data!.proposal;
  },

  /**
   * Complete proposal (Admin or assigned Teacher)
   */
  completeProposal: async (proposalId: string): Promise<IFYPProposal> => {
    const res = await apiClient.patch<ApiResponse<{ proposal: IFYPProposal }>>(
      `/proposals/${proposalId}/complete`
    );
    return res.data.data!.proposal;
  },

  /**
   * Admin view university-wide proposals
   */
  getAdminProposals: async (
    params?: ProposalQueryInput
  ): Promise<{
    proposals: IFYPProposal[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> => {
    const res = await apiClient.get<
      ApiResponse<{
        proposals: IFYPProposal[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
      }>
    >('/proposals/admin', { params });
    return (
      res.data.data || {
        proposals: [],
        total: 0,
        page: 1,
        limit: 10,
        totalPages: 1,
      }
    );
  },

  /**
   * Get single proposal by ID
   */
  getProposalById: async (proposalId: string): Promise<IFYPProposal> => {
    const res = await apiClient.get<ApiResponse<{ proposal: IFYPProposal }>>(
      `/proposals/${proposalId}`
    );
    return res.data.data!.proposal;
  },
};
