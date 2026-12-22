import { Router } from 'express';
import { ForumController } from './forum.controller.js';
import { authenticateToken } from '../../middleware/auth.js';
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
router.post('/posts', validateRequest(createForumPostSchema), ForumController.createPost);
router.get('/posts/:id', ForumController.getPostDetail);
router.patch('/posts/:id', validateRequest(updateForumPostSchema), ForumController.updatePost);
router.delete('/posts/:id', ForumController.deletePost);
router.post('/posts/:id/vote', validateRequest(voteForumItemSchema), ForumController.votePost);

// Replies (Nested Threads)
router.post('/posts/:id/replies', validateRequest(createForumReplySchema), ForumController.createReply);
router.patch('/replies/:replyId', validateRequest(updateForumReplySchema), ForumController.updateReply);
router.delete('/replies/:replyId', ForumController.deleteReply);
router.post('/replies/:replyId/vote', validateRequest(voteForumItemSchema), ForumController.voteReply);

export const forumRoutes = router;
