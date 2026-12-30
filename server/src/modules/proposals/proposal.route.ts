import { Router } from 'express';
import { ProposalController } from './proposal.controller.js';
import { authenticateToken, requireRole } from '../../middleware/auth.js';
import { proposalSubmitLimiter } from '../../middleware/security.js';
import { validateRequest } from '../../middleware/requestValidator.js';
import { UserRole } from '../../constants/roles.js';
import {
  submitProposalSchema,
  updateProposalSchema,
  reviewProposalSchema,
  respondInviteSchema,
  proposalQuerySchema,
  saveOrSubmitBatchSchema,
  requestRevisionSchema,
  rejectProposalOrBatchSchema,
} from './proposal.validator.js';

const router = Router();

// Student Endpoints
router.post(
  '/',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  proposalSubmitLimiter,
  validateRequest(submitProposalSchema),
  ProposalController.submitProposal
);

router.get(
  '/me',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  ProposalController.getMyProposals
);

router.get(
  '/invites/me',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  ProposalController.getMyTeamInvites
);

router.patch(
  '/:id/invites/respond',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  validateRequest(respondInviteSchema),
  ProposalController.respondToInvite
);

router.patch(
  '/:id',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  validateRequest(updateProposalSchema),
  ProposalController.updateProposal
);

router.post(
  '/:id/duplicate',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  ProposalController.duplicateProposal
);

router.delete(
  '/:id',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  ProposalController.deleteProposal
);

router.patch(
  '/:id/withdraw',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  ProposalController.withdrawProposal
);

router.post(
  '/:id/send-to-supervisor',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  proposalSubmitLimiter,
  ProposalController.sendToSupervisor
);

router.delete(
  '/:id/invites/:studentId',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  ProposalController.cancelProposalInvite
);

// Grouped Batch Student Endpoints
router.post(
  '/batch',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  proposalSubmitLimiter,
  validateRequest(saveOrSubmitBatchSchema),
  ProposalController.createBatch
);

router.post(
  '/batch/:submissionGroupId/duplicate',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  ProposalController.duplicateBatch
);

router.patch(
  '/batch/:submissionGroupId',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  validateRequest(saveOrSubmitBatchSchema),
  ProposalController.updateBatch
);

router.get(
  '/batch/:submissionGroupId',
  authenticateToken,
  ProposalController.getBatchProposals
);

router.delete(
  '/batch/:submissionGroupId',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  ProposalController.deleteBatch
);

router.patch(
  '/batch/:submissionGroupId/withdraw',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  ProposalController.withdrawBatch
);

router.delete(
  '/batch/:submissionGroupId/invites/:studentId',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  ProposalController.cancelBatchInvite
);

// Teacher Endpoints
router.get(
  '/teacher/grouped',
  authenticateToken,
  requireRole([UserRole.TEACHER]),
  ProposalController.getTeacherGroupedProposals
);

router.get(
  '/received',
  authenticateToken,
  requireRole([UserRole.TEACHER]),
  validateRequest({ query: proposalQuerySchema }),
  ProposalController.getReceivedProposals
);

router.patch(
  '/:id/accept',
  authenticateToken,
  requireRole([UserRole.TEACHER]),
  ProposalController.acceptProposal
);

router.patch(
  '/:id/request-revision',
  authenticateToken,
  requireRole([UserRole.TEACHER]),
  validateRequest(requestRevisionSchema),
  ProposalController.requestRevision
);

router.patch(
  '/batch/:submissionGroupId/reject-all',
  authenticateToken,
  requireRole([UserRole.TEACHER]),
  validateRequest(rejectProposalOrBatchSchema),
  ProposalController.rejectBatch
);

router.patch(
  '/:id/review',
  authenticateToken,
  requireRole([UserRole.TEACHER]),
  validateRequest(reviewProposalSchema),
  ProposalController.reviewProposal
);

// Admin Endpoints
router.get(
  '/admin',
  authenticateToken,
  requireRole([UserRole.ADMIN]),
  validateRequest({ query: proposalQuerySchema }),
  ProposalController.getAdminProposals
);

// Authorized Completion Workflow (Admin or assigned Teacher)
router.patch(
  '/:id/complete',
  authenticateToken,
  requireRole([UserRole.ADMIN, UserRole.TEACHER]),
  ProposalController.completeProposal
);

// Single Proposal View (Self, Invited Teammate, Assigned Teacher, or University Admin)
router.get('/:id', authenticateToken, ProposalController.getProposalById);

export const proposalRoutes = router;
