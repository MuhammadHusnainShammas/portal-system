import { Router } from 'express';
import { WorkspaceController } from './workspace.controller.js';
import { authenticateToken, requireRole } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/requestValidator.js';
import { UserRole } from '../../constants/roles.js';
import {
  updateWorkspaceStatusSchema,
  updateWorkspacePhaseSchema,
  createMilestoneTemplateSchema,
  updateMilestoneTemplateSchema,
  reorderMilestoneTemplatesSchema,
  toggleWorkspaceMilestoneSchema,
  createBoardTaskSchema,
  updateBoardTaskSchema,
} from './workspace.validator.js';

const router = Router();

// --- Admin-Managed Global University FYP Milestone Templates ---
router.get(
  '/milestone-templates',
  authenticateToken,
  WorkspaceController.getMilestoneTemplates
);

router.post(
  '/milestone-templates',
  authenticateToken,
  requireRole([UserRole.ADMIN]),
  validateRequest(createMilestoneTemplateSchema),
  WorkspaceController.createMilestoneTemplate
);

router.patch(
  '/milestone-templates/reorder',
  authenticateToken,
  requireRole([UserRole.ADMIN]),
  validateRequest(reorderMilestoneTemplatesSchema),
  WorkspaceController.reorderMilestoneTemplates
);

router.patch(
  '/milestone-templates/:templateId',
  authenticateToken,
  requireRole([UserRole.ADMIN]),
  validateRequest(updateMilestoneTemplateSchema),
  WorkspaceController.updateMilestoneTemplate
);

router.delete(
  '/milestone-templates/:templateId',
  authenticateToken,
  requireRole([UserRole.ADMIN]),
  WorkspaceController.deleteMilestoneTemplate
);

// --- Student Workspace ---
router.get(
  '/my',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  WorkspaceController.getMyStudentWorkspace
);

// --- Supervisor Workspaces ---
router.get(
  '/supervisor',
  authenticateToken,
  requireRole([UserRole.TEACHER]),
  WorkspaceController.getSupervisorWorkspaces
);

router.patch(
  '/:id/status',
  authenticateToken,
  requireRole([UserRole.TEACHER, UserRole.ADMIN]),
  validateRequest(updateWorkspaceStatusSchema),
  WorkspaceController.updateWorkspaceStatus
);

router.patch(
  '/:id/phase',
  authenticateToken,
  requireRole([UserRole.ADMIN]),
  validateRequest(updateWorkspacePhaseSchema),
  WorkspaceController.updateWorkspacePhase
);

// --- Shared FYP Project Milestones Toggle & Kanban Board (STUDENT ONLY for mutations) ---
router.patch(
  '/:workspaceId/milestones/:milestoneId/toggle',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  validateRequest(toggleWorkspaceMilestoneSchema),
  WorkspaceController.toggleWorkspaceMilestone
);

router.post(
  '/:workspaceId/tasks',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  validateRequest(createBoardTaskSchema),
  WorkspaceController.createBoardTask
);

router.patch(
  '/:workspaceId/tasks/:taskId',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  validateRequest(updateBoardTaskSchema),
  WorkspaceController.updateBoardTask
);

router.delete(
  '/:workspaceId/tasks/:taskId',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  WorkspaceController.deleteBoardTask
);

router.get(
  '/:id',
  authenticateToken,
  WorkspaceController.getWorkspaceById
);

export const workspaceRoutes = router;
