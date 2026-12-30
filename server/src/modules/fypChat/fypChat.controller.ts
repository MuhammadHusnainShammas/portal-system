import { Request, Response, NextFunction } from 'express';
import {
  FypChatService,
  cleanupDiskFiles,
} from './fypChat.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class FypChatController {
  public static async listConversations(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const { filter, search } = req.query as {
        filter?: 'ALL' | 'PROJECTS' | 'PROPOSALS';
        search?: string;
      };
      const conversations = await FypChatService.listConversations(
        user.userId,
        user.role,
        user.universityId,
        { filter, search }
      );
      ApiResponse.success(res, 'Conversations fetched successfully', { conversations });
    } catch (error) {
      next(error);
    }
  }

  public static async getMessages(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const { before, limit } = req.query as { before?: string; limit?: number };
      const data = await FypChatService.getMessages(
        req.params.id,
        user.userId,
        user.role,
        user.universityId,
        { before, limit }
      );
      ApiResponse.success(res, 'Messages fetched successfully', data);
    } catch (error) {
      next(error);
    }
  }

  public static async sendMessage(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    const files = (req.files as Express.Multer.File[]) || [];
    try {
      const user = req.user!;
      const bodyText = typeof req.body?.body === 'string' ? req.body.body : '';
      const message = await FypChatService.sendMessage(
        req.params.id,
        user.userId,
        user.role,
        user.universityId,
        bodyText,
        files
      );
      ApiResponse.created(res, 'Message sent successfully', { message });
    } catch (error) {
      await cleanupDiskFiles(files);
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
      const lastReadMessageId =
        typeof req.body?.lastReadMessageId === 'string'
          ? req.body.lastReadMessageId
          : undefined;
      const receipt = await FypChatService.markAsRead(
        req.params.id,
        user.userId,
        user.role,
        user.universityId,
        lastReadMessageId
      );
      ApiResponse.success(res, 'Conversation marked as read', receipt);
    } catch (error) {
      next(error);
    }
  }

  public static async downloadAttachment(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const { buffer, originalName, mimeType } =
        await FypChatService.getAttachmentForDownload(
          req.params.id,
          req.params.messageId,
          req.params.attachmentId,
          user.userId,
          user.role,
          user.universityId
        );

      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Type', mimeType || 'application/octet-stream');
      res.setHeader('Cache-Control', 'private, no-store');
      res.attachment(originalName || 'attachment');
      res.send(buffer);
    } catch (error) {
      next(error);
    }
  }
}
