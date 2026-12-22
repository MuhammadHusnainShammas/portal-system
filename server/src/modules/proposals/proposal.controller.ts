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
      ApiResponse.success(res, 'Proposal details retrieved', { proposal });
    } catch (error) {
      next(error);
    }
  }
}
