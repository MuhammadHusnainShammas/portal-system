import { Router } from 'express';
import { authenticateToken } from '../../middleware/auth.js';
import { NotificationController } from './notification.controller.js';

const router = Router();

router.use(authenticateToken);

router.get('/', NotificationController.listNotifications);
router.patch('/read-all', NotificationController.markAllAsRead);
router.patch('/:id/read', NotificationController.markAsRead);

export const notificationRoutes = router;
