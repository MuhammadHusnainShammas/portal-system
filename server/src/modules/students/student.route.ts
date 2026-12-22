import { Router } from 'express';
import { StudentController } from './student.controller.js';
import { authenticateToken, requireRole } from '../../middleware/auth.js';
import { UserRole } from '../../constants/roles.js';

const router = Router();

router.use(authenticateToken);

// Update logged-in student's profile
router.patch(
  '/profile',
  requireRole([UserRole.STUDENT]),
  StudentController.updateMyStudentProfile
);

// Privacy-enforced lookup for a student's profile
router.get('/:id/profile', StudentController.getStudentProfile);

export const studentRoutes = router;
