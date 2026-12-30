import { Router } from 'express';
import { ForumController } from './forum.controller.js';
import { authenticateToken, requireRole } from '../../middleware/auth.js';
import { forumWriteLimiter } from '../../middleware/security.js';
import { UserRole } from '../../constants/roles.js';
import { validateRequest } from '../../middleware/requestValidator.js';
import {
  createForumPostSchema,
  updateForumPostSchema,
  createForumReplySchema,
  updateForumReplySchema,
  voteForumItemSchema,
} from './forum.validator.js';

const router = Router();

router.use(authenticateToken);

// Posts
router.get('/posts', ForumController.listPosts);
router.post('/posts', forumWriteLimiter, validateRequest(createForumPostSchema), ForumController.createPost);
router.get('/posts/:id', ForumController.getPostDetail);
router.patch('/posts/:id', validateRequest(updateForumPostSchema), ForumController.updatePost);
router.delete('/posts/:id', ForumController.deletePost);
router.patch(
  '/posts/:postId/approve',
  requireRole([UserRole.ADMIN]),
  ForumController.approvePost
);
router.patch(
  '/posts/:postId/remove',
  requireRole([UserRole.ADMIN]),
  ForumController.removePost
);
router.patch(
  '/posts/:postId/reject',
  requireRole([UserRole.ADMIN]),
  ForumController.removePost
);
router.post('/posts/:id/vote', validateRequest(voteForumItemSchema), ForumController.votePost);

// Replies (Nested Threads)
router.post('/posts/:id/replies', forumWriteLimiter, validateRequest(createForumReplySchema), ForumController.createReply);
router.patch('/replies/:replyId', validateRequest(updateForumReplySchema), ForumController.updateReply);
router.delete('/replies/:replyId', ForumController.deleteReply);
router.post('/replies/:replyId/vote', validateRequest(voteForumItemSchema), ForumController.voteReply);

export const forumRoutes = router;
