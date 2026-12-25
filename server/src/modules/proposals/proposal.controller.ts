import { Request, Response, NextFunction } from 'express';
import { ProposalService } from './proposal.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class ProposalController {
  public static async submitProposal(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const studentUserId = req.user!.userId;
      const universityId = req.user!.universityId;
      const proposal = await ProposalService.submitProposal(studentUserId, universityId, req.body);
      const msg =
        proposal.status === 'DRAFT'
          ? 'Proposal saved as draft'
          : proposal.status === 'AWAITING_TEAM_APPROVAL'
            ? 'Proposal created! Invitations sent to teammates — waiting for their acceptance before sending to supervisor.'
            : 'FYP proposal submitted successfully with AI compatibility analysis';
      ApiResponse.created(res, msg, { proposal });
    } catch (error) {
      next(error);
    }
  }

  public static async updateProposal(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const studentUserId = req.user!.userId;
      const universityId = req.user!.universityId;
      const proposal = await ProposalService.updateProposal(
        req.params.id,
        studentUserId,
        universityId,
        req.body
      );
      ApiResponse.success(
        res,
        proposal.status === 'PENDING'
          ? 'Proposal submitted to supervisor successfully'
          : proposal.status === 'AWAITING_TEAM_APPROVAL'
            ? 'Proposal updated! Waiting for all invited teammates to accept before sending to supervisor.'
            : 'Proposal updated successfully',
        { proposal }
      );
    } catch (error) {
      next(error);
    }
  }

  public static async duplicateProposal(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const studentUserId = req.user!.userId;
      const universityId = req.user!.universityId;
      const proposal = await ProposalService.duplicateProposal(
        req.params.id,
        studentUserId,
        universityId
      );
      ApiResponse.created(res, 'Proposal duplicated as a new draft', { proposal });
    } catch (error) {
      next(error);
    }
  }

  public static async duplicateBatch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const studentUserId = req.user!.userId;
      const universityId = req.user!.universityId;
      const result = await ProposalService.duplicateBatch(
        req.params.submissionGroupId,
        studentUserId,
        universityId
      );
      ApiResponse.created(res, 'Proposal batch duplicated as a new draft batch', result);
    } catch (error) {
      next(error);
    }
  }

  public static async deleteProposal(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const studentUserId = req.user!.userId;
      const universityId = req.user!.universityId;
      await ProposalService.deleteProposal(req.params.id, studentUserId, universityId);
      ApiResponse.success(res, 'Proposal deleted successfully', { deletedId: req.params.id });
    } catch (error) {
      next(error);
    }
  }

  public static async getMyProposals(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const studentUserId = req.user!.userId;
      const universityId = req.user!.universityId;
      const proposals = await ProposalService.getMyProposals(studentUserId, universityId);
      ApiResponse.success(res, 'Student proposals retrieved successfully', { proposals });
    } catch (error) {
      next(error);
    }
  }

  public static async getMyTeamInvites(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const studentUserId = req.user!.userId;
      const universityId = req.user!.universityId;
      const invites = await ProposalService.getMyTeamInvites(studentUserId, universityId);
      ApiResponse.success(res, 'Team invitations retrieved successfully', { invites });
    } catch (error) {
      next(error);
    }
  }

  public static async respondToInvite(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const studentUserId = req.user!.userId;
      const universityId = req.user!.universityId;
      const proposal = await ProposalService.respondToInvite(
        req.params.id,
        studentUserId,
        universityId,
        req.body.decision
      );
      const allAccepted =
        (proposal.invitedStudents || []).length > 0 &&
        (proposal.invitedStudents || []).every((i: any) => i.status === 'ACCEPTED');
      ApiResponse.success(
        res,
        req.body.decision === 'ACCEPT'
          ? allAccepted
            ? 'Invitation accepted! All teammates have accepted — creator can now send to supervisor.'
            : 'You have joined this FYP proposal team'
          : 'Team invitation declined',
        { proposal, allTeammatesAccepted: allAccepted }
      );
    } catch (error) {
      next(error);
    }
  }

  public static async getReceivedProposals(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const teacherUserId = req.user!.userId;
      const universityId = req.user!.universityId;
      const result = await ProposalService.getReceivedProposals(teacherUserId, universityId, req.query as any);
      ApiResponse.success(res, 'Received proposals retrieved successfully', result);
    } catch (error) {
      next(error);
    }
  }

  public static async reviewProposal(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const teacherUserId = req.user!.userId;
      const universityId = req.user!.universityId;
      const proposal = await ProposalService.reviewProposal(
        req.params.id,
        teacherUserId,
        universityId,
        req.body
      );
      const statusLabel =
        proposal.status === 'ACCEPTED'
          ? 'accepted'
          : proposal.status === 'REVISION_REQUESTED'
            ? 'returned for revision'
            : 'rejected';
      ApiResponse.success(res, `Proposal ${statusLabel} successfully`, { proposal });
    } catch (error) {
      next(error);
    }
  }

  public static async withdrawProposal(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const studentUserId = req.user!.userId;
      const universityId = req.user!.universityId;
      const proposal = await ProposalService.withdrawProposal(req.params.id, studentUserId, universityId);
      ApiResponse.success(res, 'Proposal withdrawn successfully', { proposal });
    } catch (error) {
      next(error);
    }
  }

  public static async sendToSupervisor(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const studentUserId = req.user!.userId;
      const universityId = req.user!.universityId;
      const proposal = await ProposalService.sendToSupervisor(
        req.params.id,
        studentUserId,
        universityId
      );
      ApiResponse.success(
        res,
        'Proposal sent to supervisor successfully with AI compatibility analysis',
        { proposal }
      );
    } catch (error) {
      next(error);
    }
  }

  public static async completeProposal(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const callerUserId = req.user!.userId;
      const callerRole = req.user!.role;
      const universityId = req.user!.universityId;
      const proposal = await ProposalService.completeProposal(
        req.params.id,
        callerUserId,
        callerRole,
        universityId
      );
      ApiResponse.success(res, 'Proposal successfully marked completed and supervision slot released', {
        proposal,
      });
    } catch (error) {
      next(error);
    }
  }

  public static async getAdminProposals(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const universityId = req.user!.universityId;
      const result = await ProposalService.getAdminProposals(universityId, req.query as any);
      ApiResponse.success(res, 'University proposals retrieved for administration', result);
    } catch (error) {
      next(error);
    }
  }

  public static async getProposalById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const callerUserId = req.user!.userId;
      const callerRole = req.user!.role;
      const universityId = req.user!.universityId;
      const proposal = await ProposalService.getProposalById(
        req.params.id,
        callerUserId,
        callerRole,
        universityId
      );
      const ownerId =
        (proposal.studentId as any)?._id?.toString() || proposal.studentId?.toString() || '';
      const isStudentBlocked =
        ownerId && ownerId !== callerUserId
          ? await ProposalService.isUserBlockedByCaller(callerUserId, ownerId, universityId)
          : false;
      ApiResponse.success(res, 'Proposal details retrieved', { proposal, isStudentBlocked });
    } catch (error) {
      next(error);
    }
  }

  // --- Grouped Multi-Proposal Batch Endpoints ---

  public static async createBatch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await ProposalService.saveOrSubmitBatch(
        req.user!.userId,
        req.user!.universityId,
        null,
        req.body
      );
      const isDraft = req.body.action !== 'SEND';
      const firstStatus = result.proposals[0]?.status;
      const msg = isDraft
        ? 'Proposal batch saved as draft'
        : firstStatus === 'AWAITING_TEAM_APPROVAL'
          ? 'Proposal batch created! Waiting for invited teammates to accept before sending to supervisor.'
          : 'Proposal batch submitted successfully to supervisor!';
      ApiResponse.created(res, msg, result);
    } catch (error) {
      next(error);
    }
  }

  public static async updateBatch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await ProposalService.saveOrSubmitBatch(
        req.user!.userId,
        req.user!.universityId,
        req.params.submissionGroupId,
        req.body
      );
      const isDraft = req.body.action !== 'SEND';
      const firstStatus = result.proposals[0]?.status;
      const msg = isDraft
        ? 'Proposal batch draft saved'
        : firstStatus === 'AWAITING_TEAM_APPROVAL'
          ? 'Proposal batch updated! Waiting for invited teammates to accept.'
          : 'Proposal batch submitted successfully to supervisor!';
      ApiResponse.success(res, msg, result);
    } catch (error) {
      next(error);
    }
  }

  public static async getBatchProposals(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const proposals = await ProposalService.getBatchProposals(
        req.params.submissionGroupId,
        req.user!.userId,
        req.user!.role,
        req.user!.universityId
      );
      ApiResponse.success(res, 'Proposal batch retrieved successfully', {
        submissionGroupId: req.params.submissionGroupId,
        proposals,
      });
    } catch (error) {
      next(error);
    }
  }

  public static async deleteBatch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await ProposalService.deleteBatch(
        req.params.submissionGroupId,
        req.user!.userId,
        req.user!.universityId
      );
      ApiResponse.success(res, 'Proposal batch deleted successfully', {
        submissionGroupId: req.params.submissionGroupId,
      });
    } catch (error) {
      next(error);
    }
  }

  public static async withdrawBatch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const proposals = await ProposalService.withdrawBatch(
        req.params.submissionGroupId,
        req.user!.userId,
        req.user!.universityId
      );
      ApiResponse.success(res, 'Proposal batch withdrawn successfully', {
        submissionGroupId: req.params.submissionGroupId,
        proposals,
      });
    } catch (error) {
      next(error);
    }
  }

  public static async getTeacherGroupedProposals(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const result = await ProposalService.getTeacherGroupedProposals(
        req.user!.userId,
        req.user!.universityId,
        req.query as { status?: string; search?: string }
      );
      ApiResponse.success(res, 'Grouped received proposals retrieved successfully', result);
    } catch (error) {
      next(error);
    }
  }

  public static async acceptProposal(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await ProposalService.acceptProposal(
        req.params.id,
        req.user!.userId,
        req.user!.universityId
      );
      ApiResponse.success(
        res,
        result.rejectedSiblingIds.length > 0
          ? 'Proposal accepted! Other proposals in this group batch have been automatically rejected.'
          : 'Proposal accepted and project workspace created.',
        result
      );
    } catch (error) {
      next(error);
    }
  }

  public static async rejectBatch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const reason = req.body?.rejectionReason || req.body?.feedback;
      const proposals = await ProposalService.rejectBatch(
        req.params.submissionGroupId,
        req.user!.userId,
        req.user!.universityId,
        reason
      );
      ApiResponse.success(res, 'All proposals in this group batch have been rejected.', {
        submissionGroupId: req.params.submissionGroupId,
        proposals,
      });
    } catch (error) {
      next(error);
    }
  }

  public static async requestRevision(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const proposal = await ProposalService.requestProposalRevision(
        req.params.id,
        req.user!.userId,
        req.user!.universityId,
        req.body.revisionNotes
      );
      ApiResponse.success(res, 'Revision request sent to student.', { proposal });
    } catch (error) {
      next(error);
    }
  }

  public static async cancelProposalInvite(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const proposals = await ProposalService.cancelTeamInvite(
        req.params.id,
        req.params.studentId,
        req.user!.userId,
        req.user!.universityId,
        false
      );
      ApiResponse.success(res, 'Team invitation cancelled.', { proposals });
    } catch (error) {
      next(error);
    }
  }

  public static async cancelBatchInvite(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const proposals = await ProposalService.cancelTeamInvite(
        req.params.submissionGroupId,
        req.params.studentId,
        req.user!.userId,
        req.user!.universityId,
        true
      );
      ApiResponse.success(res, 'Team invitation cancelled for this batch.', { proposals });
    } catch (error) {
      next(error);
    }
  }
}
