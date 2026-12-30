import { Request, Response, NextFunction } from 'express';
import { WorkspaceService } from './workspace.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class WorkspaceController {
  // --- Workspaces ---

  public static async getMyStudentWorkspace(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const studentUserId = req.user!.userId;
      const universityId = req.user!.universityId;
      const data = await WorkspaceService.getMyStudentWorkspace(studentUserId, universityId);
      ApiResponse.success(res, 'Student project workspace retrieved', data);
    } catch (error) {
      next(error);
    }
  }

  public static async getSupervisorWorkspaces(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const supervisorUserId = req.user!.userId;
      const universityId = req.user!.universityId;
      const workspaces = await WorkspaceService.getSupervisorWorkspaces(supervisorUserId, universityId);
      ApiResponse.success(res, 'Supervised project workspaces retrieved', { workspaces });
    } catch (error) {
      next(error);
    }
  }

  public static async getWorkspaceById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const callerUserId = req.user!.userId;
      const callerRole = req.user!.role;
      const universityId = req.user!.universityId;
      const workspace = await WorkspaceService.getWorkspaceById(
        req.params.id,
        callerUserId,
        callerRole,
        universityId
      );
      ApiResponse.success(res, 'Workspace details retrieved', { workspace });
    } catch (error) {
      next(error);
    }
  }

  public static async updateWorkspaceStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const callerUserId = req.user!.userId;
      const callerRole = req.user!.role;
      const universityId = req.user!.universityId;
      const workspace = await WorkspaceService.updateWorkspaceStatus(
        req.params.id,
        req.body.status,
        callerUserId,
        callerRole,
        universityId
      );
      ApiResponse.success(res, 'Workspace status updated successfully', { workspace });
    } catch (error) {
      next(error);
    }
  }

  public static async updateWorkspacePhase(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const callerUserId = req.user!.userId;
      const callerRole = req.user!.role;
      const universityId = req.user!.universityId;
      const workspace = await WorkspaceService.updateWorkspacePhase(
        req.params.id,
        req.body.phase,
        callerUserId,
        callerRole,
        universityId
      );
      ApiResponse.success(res, 'Project workspace phase updated successfully', { workspace });
    } catch (error) {
      next(error);
    }
  }

  // --- Milestones ---

  public static async createMilestone(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const supervisorUserId = req.user!.userId;
      const callerRole = req.user!.role;
      const universityId = req.user!.universityId;
      const milestone = await WorkspaceService.createMilestone(
        req.params.workspaceId,
        supervisorUserId,
        callerRole,
        universityId,
        req.body
      );
      ApiResponse.created(res, 'Milestone created successfully', { milestone });
    } catch (error) {
      next(error);
    }
  }

  public static async getWorkspaceMilestones(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const callerUserId = req.user!.userId;
      const callerRole = req.user!.role;
      const universityId = req.user!.universityId;
      const milestones = await WorkspaceService.getWorkspaceMilestones(
        req.params.workspaceId,
        callerUserId,
        callerRole,
        universityId
      );
      ApiResponse.success(res, 'Workspace milestones retrieved', { milestones });
    } catch (error) {
      next(error);
    }
  }

  public static async submitMilestone(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const studentUserId = req.user!.userId;
      const universityId = req.user!.universityId;
      const milestone = await WorkspaceService.submitMilestone(
        req.params.id,
        studentUserId,
        universityId,
        req.body
      );
      ApiResponse.success(res, 'Milestone work submitted successfully', { milestone });
    } catch (error) {
      next(error);
    }
  }

  public static async reviewMilestone(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const supervisorUserId = req.user!.userId;
      const universityId = req.user!.universityId;
      const milestone = await WorkspaceService.reviewMilestone(
        req.params.id,
        supervisorUserId,
        universityId,
        req.body
      );
      ApiResponse.success(
        res,
        `Milestone ${milestone.status === 'APPROVED' ? 'approved' : 'revision requested'} successfully`,
        { milestone }
      );
    } catch (error) {
      next(error);
    }
  }

  // --- Meetings ---

  public static async scheduleMeeting(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const supervisorUserId = req.user!.userId;
      const callerRole = req.user!.role;
      const universityId = req.user!.universityId;
      const meeting = await WorkspaceService.scheduleMeeting(
        req.params.workspaceId,
        supervisorUserId,
        callerRole,
        universityId,
        req.body
      );
      ApiResponse.created(res, 'Meeting scheduled successfully', { meeting });
    } catch (error) {
      next(error);
    }
  }

  public static async getWorkspaceMeetings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const callerUserId = req.user!.userId;
      const callerRole = req.user!.role;
      const universityId = req.user!.universityId;
      const meetings = await WorkspaceService.getWorkspaceMeetings(
        req.params.workspaceId,
        callerUserId,
        callerRole,
        universityId
      );
      ApiResponse.success(res, 'Workspace meetings retrieved', { meetings });
    } catch (error) {
      next(error);
    }
  }

  public static async getMyMeetings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const callerUserId = req.user!.userId;
      const callerRole = req.user!.role;
      const universityId = req.user!.universityId;
      const meetings = await WorkspaceService.getMyMeetings(callerUserId, callerRole, universityId);
      ApiResponse.success(res, 'User scheduled meetings retrieved', { meetings });
    } catch (error) {
      next(error);
    }
  }

  public static async updateMeeting(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const supervisorUserId = req.user!.userId;
      const callerRole = req.user!.role;
      const universityId = req.user!.universityId;
      const meeting = await WorkspaceService.updateMeeting(
        req.params.id,
        supervisorUserId,
        callerRole,
        universityId,
        req.body
      );
      ApiResponse.success(res, 'Meeting updated successfully', { meeting });
    } catch (error) {
      next(error);
    }
  }

  // ============================================================
  // ADMIN-MANAGED GLOBAL FYP MILESTONE TEMPLATES
  // ============================================================

  public static async getMilestoneTemplates(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const templates = await WorkspaceService.getMilestoneTemplates(
        req.user!.universityId,
        req.user!.role
      );
      ApiResponse.success(res, 'Global FYP milestone templates retrieved', { templates });
    } catch (error) {
      next(error);
    }
  }

  public static async createMilestoneTemplate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const template = await WorkspaceService.createMilestoneTemplate(
        req.user!.universityId,
        req.user!.userId,
        req.body
      );
      ApiResponse.created(res, 'Global milestone created successfully', { template });
    } catch (error) {
      next(error);
    }
  }

  public static async updateMilestoneTemplate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const template = await WorkspaceService.updateMilestoneTemplate(
        req.params.templateId,
        req.user!.universityId,
        req.body
      );
      ApiResponse.success(res, 'Global milestone updated successfully', { template });
    } catch (error) {
      next(error);
    }
  }

  public static async deleteMilestoneTemplate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await WorkspaceService.deleteMilestoneTemplate(req.params.templateId, req.user!.universityId);
      ApiResponse.success(res, 'Global milestone deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  public static async reorderMilestoneTemplates(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const templates = await WorkspaceService.reorderMilestoneTemplates(
        req.user!.universityId,
        req.body.orderedIds
      );
      ApiResponse.success(res, 'Global milestones reordered successfully', { templates });
    } catch (error) {
      next(error);
    }
  }

  // --- Shared FYP Project Board & Student Milestone Toggle (Teacher Read-Only) ---

  public static async toggleWorkspaceMilestone(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const workspace = await WorkspaceService.toggleWorkspaceMilestone(
        req.params.workspaceId,
        req.params.milestoneId,
        req.user!.userId,
        req.user!.role,
        req.user!.universityId,
        Boolean(req.body.completed),
        req.body.completedAt
      );
      ApiResponse.success(res, 'Project milestone completion updated', { workspace });
    } catch (error) {
      next(error);
    }
  }

  public static async createBoardTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const workspace = await WorkspaceService.createBoardTask(
        req.params.workspaceId,
        req.user!.userId,
        req.user!.role,
        req.user!.universityId,
        req.body
      );
      ApiResponse.created(res, 'Board task created', { workspace });
    } catch (error) {
      next(error);
    }
  }

  public static async updateBoardTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const workspace = await WorkspaceService.updateBoardTask(
        req.params.workspaceId,
        req.params.taskId,
        req.user!.userId,
        req.user!.role,
        req.user!.universityId,
        req.body
      );
      ApiResponse.success(res, 'Board task updated', { workspace });
    } catch (error) {
      next(error);
    }
  }

  public static async deleteBoardTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const workspace = await WorkspaceService.deleteBoardTask(
        req.params.workspaceId,
        req.params.taskId,
        req.user!.userId,
        req.user!.role,
        req.user!.universityId
      );
      ApiResponse.success(res, 'Board task deleted', { workspace });
    } catch (error) {
      next(error);
    }
  }
}
