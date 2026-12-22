import { Router } from 'express';
import { authenticateToken, requireRole } from '../../middleware/auth.js';
import { UserRole } from '../../constants/roles.js';
import { AdminStudentController } from './adminStudent.controller.js';

const router = Router();

router.use(authenticateToken);
router.use(requireRole([UserRole.ADMIN]));

router.get('/', AdminStudentController.listActiveStudents);
router.get('/:id', AdminStudentController.getStudentById);
router.patch('/:id', AdminStudentController.updateStudentLockedFields);

export const adminStudentRoutes = router;
