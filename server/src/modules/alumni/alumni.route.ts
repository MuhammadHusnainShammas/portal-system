import { Router } from 'express';
import { AlumniController } from './alumni.controller.js';
import { authenticateToken, requireRole } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/requestValidator.js';
import { UserRole } from '../../constants/roles.js';
import { upsertAlumniProfileSchema, queryAlumniSchema } from './alumni.validator.js';

const router = Router();

// Public alumni directory for networking
router.get(
  '/',
  authenticateToken,
  validateRequest({ query: queryAlumniSchema }),
  AlumniController.listPublicDirectory
);

// Get authenticated student's personal alumni profile
router.get(
  '/my',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  AlumniController.getMyProfile
);

// Create or update student alumni profile
router.post(
  '/profile',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  validateRequest(upsertAlumniProfileSchema),
  AlumniController.upsertProfile
);

// Get single alumni profile
router.get(
  '/:id',
  authenticateToken,
  AlumniController.getAlumniById
);

export default router;
