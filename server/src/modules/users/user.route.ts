import { Router } from 'express';
import { UserController } from './user.controller.js';
import { authenticateToken, requireRole } from '../../middleware/auth.js';
import { UserRole } from '../../constants/roles.js';

const router = Router();

// Student teammate search (Students only)
router.get(
  '/students/search',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  UserController.searchStudentsForInvite
);

// Authenticated user profile endpoints (All roles)
router.get('/me/profile', authenticateToken, UserController.getMyProfile);
router.patch('/me/profile', authenticateToken, UserController.updateMyProfile);

// Student Forum privacy preference (Students only)
router.patch(
  '/me/forum-privacy',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  UserController.updateMyForumPrivacy
);

// Block / Unblock management (All authenticated users)
router.get('/blocks', authenticateToken, UserController.getBlockedUsers);
router.post('/blocks', authenticateToken, UserController.blockUser);
router.delete('/blocks/:userId', authenticateToken, UserController.unblockUser);

// GET /api/v1/users - Admin lists users in their university with filters
router.get(
  '/',
  authenticateToken,
  requireRole([UserRole.ADMIN]),
  UserController.listUsers
);

// GET /api/v1/users/:id - Admin gets user details
router.get(
  '/:id',
  authenticateToken,
  requireRole([UserRole.ADMIN]),
  UserController.getUserById
);

// PATCH /api/v1/users/:id/approve - Admin approves user account
router.patch(
  '/:id/approve',
  authenticateToken,
  requireRole([UserRole.ADMIN]),
  UserController.approveUser
);

// PATCH /api/v1/users/:id/reject - Admin rejects pending user registration
router.patch(
  '/:id/reject',
  authenticateToken,
  requireRole([UserRole.ADMIN]),
  UserController.rejectUser
);

// DELETE /api/v1/users/:id (and /api/v1/admin/users/:id) - Admin removes user account
router.delete(
  '/:id',
  authenticateToken,
  requireRole([UserRole.ADMIN]),
  UserController.deleteUser
);

export const userRoutes = router;
export default userRoutes;
