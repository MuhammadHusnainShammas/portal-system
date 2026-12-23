import { Router } from 'express';
import { authenticateToken, requireRole } from '../../middleware/auth.js';
import { UserRole } from '../../constants/roles.js';
import { AdminLogController } from './adminLog.controller.js';

const router = Router();

router.use(authenticateToken);
router.use(requireRole([UserRole.ADMIN]));

router.get('/', AdminLogController.listLogs);

export const adminLogRoutes = router;
