import { Router, Request, Response } from 'express';
import { AuthController } from './auth.controller.js';
import { validateRequest } from '../../middleware/requestValidator.js';
import {
  registerSchema,
  loginSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from './auth.validator.js';
import { authenticateToken, requireRole, requireTenant } from '../../middleware/auth.js';
import { UserRole } from '../../constants/roles.js';
import { ApiResponse } from '../../utils/apiResponse.js';

const router = Router();

// Public Authentication Endpoints
router.post('/register', validateRequest({ body: registerSchema }), AuthController.register);
router.post('/login', validateRequest({ body: loginSchema }), AuthController.login);
router.post('/refresh', AuthController.refresh);
router.post('/logout', AuthController.logout);
router.post(
  '/forgot-password',
  validateRequest({ body: forgotPasswordSchema }),
  AuthController.forgotPassword
);
router.post(
  '/reset-password',
  validateRequest({ body: resetPasswordSchema }),
  AuthController.resetPassword
);
router.get('/universities', AuthController.getPublicUniversities);
router.get('/departments', AuthController.getPublicDepartments);

// Authenticated Endpoints
router.get('/me', authenticateToken, AuthController.getMe);
router.patch(
  '/change-password',
  authenticateToken,
  validateRequest({ body: changePasswordSchema }),
  AuthController.changePassword
);
router.post(
  '/change-password',
  authenticateToken,
  validateRequest({ body: changePasswordSchema }),
  AuthController.changePassword
);

// Verification & RBAC Test Endpoints (Used for testing and role verification)
router.get(
  '/test/student-only',
  authenticateToken,
  requireRole([UserRole.STUDENT]),
  (req: Request, res: Response) => {
    ApiResponse.success(res, 'Student authorization verified', {
      user: req.user,
      scope: 'STUDENT_RESTRICTED',
    });
  }
);

router.get(
  '/test/teacher-only',
  authenticateToken,
  requireRole([UserRole.TEACHER]),
  (req: Request, res: Response) => {
    ApiResponse.success(res, 'Teacher authorization verified', {
      user: req.user,
      scope: 'TEACHER_RESTRICTED',
    });
  }
);

router.get(
  '/test/admin-only',
  authenticateToken,
  requireRole([UserRole.ADMIN]),
  (req: Request, res: Response) => {
    ApiResponse.success(res, 'Admin authorization verified', {
      user: req.user,
      scope: 'ADMIN_RESTRICTED',
    });
  }
);

router.get(
  '/test/tenant-check/:universityId',
  authenticateToken,
  requireTenant('universityId'),
  (req: Request, res: Response) => {
    ApiResponse.success(res, 'Tenant boundary verified successfully', {
      user: req.user,
      targetUniversityId: req.params.universityId,
    });
  }
);

export const authRoutes = router;
