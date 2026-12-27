import { Request, Response, NextFunction } from 'express';
import { ForumService } from './forum.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class ForumController {
  public static async listPosts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await ForumService.listPosts(
        req.user!.universityId,
        req.user!.userId,
        req.user!.role,
        {
          category: req.query.category as string | undefined,
          flair: req.query.flair as string | undefined,
          search: req.query.search as string | undefined,
          sort: req.query.sort as string | undefined,
          status: req.query.status as string | undefined,
          page: req.query.page ? Number(req.query.page) : 1,
          limit: req.query.limit ? Number(req.query.limit) : 10,
        }
      );
      ApiResponse.success(res, 'Forum posts retrieved', data);
    } catch (error) {
      next(error);
    }
  }

  public static async getPostDetail(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await ForumService.getPostDetail(
        req.params.id,
        req.user!.universityId,
        req.user!.userId,
        req.user!.role
      );
      ApiResponse.success(res, 'Forum post retrieved', data);
    } catch (error) {
      next(error);
    }
  }

  public static async createPost(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const ipAddress = req.ip || req.socket.remoteAddress;
      const post = await ForumService.createPost(
        req.user!.universityId,
        req.user!.userId,
        req.user!.role,
        req.body,
        ipAddress
      );
      ApiResponse.created(res, 'Forum post published', { post });
    } catch (error) {
      next(error);
    }
  }

  public static async updatePost(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const post = await ForumService.updatePost(
        req.params.id,
        req.user!.universityId,
        req.user!.userId,
        req.user!.role,
        req.body
      );
      ApiResponse.success(res, 'Forum post updated', { post });
    } catch (error) {
      next(error);
    }
  }

  public static async deletePost(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await ForumService.deletePost(
        req.params.id,
        req.user!.universityId,
        req.user!.userId,
        req.user!.role
      );
      ApiResponse.success(res, 'Forum post deleted');
    } catch (error) {
      next(error);
    }
  }

  public static async approvePost(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const ipAddress = req.ip || req.socket.remoteAddress;
      const post = await ForumService.approvePost(
        req.params.postId,
        req.user!.universityId,
        req.user!.userId,
        ipAddress
      );
      ApiResponse.success(res, 'Forum post approved and published', { post });
    } catch (error) {
      next(error);
    }
  }

  public static async removePost(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const ipAddress = req.ip || req.socket.remoteAddress;
      const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
      const post = await ForumService.removePost(
        req.params.postId,
        req.user!.universityId,
        req.user!.userId,
        reason,
        ipAddress
      );
      ApiResponse.success(res, 'Forum post removed', { post });
    } catch (error) {
      next(error);
    }
  }

  public static async votePost(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await ForumService.votePost(
        req.params.id,
        req.user!.universityId,
        req.user!.userId,
        req.body.vote || 'up'
      );
      ApiResponse.success(res, 'Post vote updated', result);
    } catch (error) {
      next(error);
    }
  }

  public static async createReply(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await ForumService.createReply(
        req.params.id,
        req.user!.universityId,
        req.user!.userId,
        req.user!.role,
        req.body
      );
      ApiResponse.created(res, 'Reply posted', result);
    } catch (error) {
      next(error);
    }
  }

  public static async updateReply(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const reply = await ForumService.updateReply(
        req.params.replyId,
        req.user!.universityId,
        req.user!.userId,
        req.user!.role,
        req.body
      );
      ApiResponse.success(res, 'Reply updated', { reply });
    } catch (error) {
      next(error);
    }
  }

  public static async deleteReply(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await ForumService.deleteReply(
        req.params.replyId,
        req.user!.universityId,
        req.user!.userId,
        req.user!.role
      );
      ApiResponse.success(res, 'Reply deleted', result);
    } catch (error) {
      next(error);
    }
  }

  public static async voteReply(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await ForumService.voteReply(
        req.params.replyId,
        req.user!.universityId,
        req.user!.userId,
        req.body.vote || 'up'
      );
      ApiResponse.success(res, 'Reply vote updated', result);
    } catch (error) {
      next(error);
    }
  }
}
