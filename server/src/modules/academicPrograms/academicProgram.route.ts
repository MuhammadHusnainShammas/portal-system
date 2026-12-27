import { Router } from 'express';
import { AcademicProgramController } from './academicProgram.controller.js';
import { authenticateToken, requireRole } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/requestValidator.js';
import {
  createAcademicProgramSchema,
  updateAcademicProgramSchema,
  createSchemeCourseSchema,
  updateSchemeCourseSchema,
} from './academicProgram.validator.js';
import { UserRole } from '../../constants/roles.js';

const router = Router();

// Authenticated endpoints (Student, Teacher, Admin)
router.get('/', authenticateToken, AcademicProgramController.list);
router.get('/:id/scheme', authenticateToken, AcademicProgramController.getScheme);

// Admin-only CRUD endpoints
router.post(
  '/',
  authenticateToken,
  requireRole([UserRole.ADMIN]),
  validateRequest({ body: createAcademicProgramSchema }),
  AcademicProgramController.create
);

router.patch(
  '/:id',
  authenticateToken,
  requireRole([UserRole.ADMIN]),
  validateRequest({ body: updateAcademicProgramSchema }),
  AcademicProgramController.update
);

router.delete(
  '/:id',
  authenticateToken,
  requireRole([UserRole.ADMIN]),
  AcademicProgramController.remove
);

router.post(
  '/:id/courses',
  authenticateToken,
  requireRole([UserRole.ADMIN]),
  validateRequest({ body: createSchemeCourseSchema }),
  AcademicProgramController.addCourse
);

router.patch(
  '/:id/courses/:courseId',
  authenticateToken,
  requireRole([UserRole.ADMIN]),
  validateRequest({ body: updateSchemeCourseSchema }),
  AcademicProgramController.updateCourse
);

router.delete(
  '/:id/courses/:courseId',
  authenticateToken,
  requireRole([UserRole.ADMIN]),
  AcademicProgramController.deleteCourse
);

export const academicProgramRoutes = router;
