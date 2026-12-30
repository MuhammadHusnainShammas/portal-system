import { Request, Response, NextFunction } from 'express';
import { NotificationService } from './notification.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class NotificationController {
  public static async listNotifications(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const page = req.query.page ? Number(req.query.page) : 1;
      const limit = req.query.limit ? Number(req.query.limit) : 20;

      const data = await NotificationService.listNotifications(
        user.userId,
        user.universityId,
        { page, limit }
      );
      ApiResponse.success(res, 'Notifications retrieved successfully', data);
    } catch (error) {
      next(error);
    }
  }

  public static async markAsRead(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const result = await NotificationService.markAsRead(
        req.params.id,
        user.userId,
        user.universityId
      );
      ApiResponse.success(res, 'Notification marked as read', result);
    } catch (error) {
      next(error);
    }
  }

  public static async markAllAsRead(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const result = await NotificationService.markAllAsRead(
        user.userId,
        user.universityId
      );
      ApiResponse.success(res, 'All notifications marked as read', result);
    } catch (error) {
      next(error);
    }
  }
}
