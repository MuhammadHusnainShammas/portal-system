import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { Router, Request, Response, NextFunction } from 'express';
import { authenticateToken, requireRole } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/requestValidator.js';
import { ApiResponse } from '../../utils/apiResponse.js';
import { UserRole } from '../../constants/roles.js';
import { AppError } from '../../utils/AppError.js';
import { FypChatController } from './fypChat.controller.js';
import {
  FypChatService,
  FYP_CHAT_MAX_FILES_PER_MESSAGE,
  FYP_CHAT_MAX_FILE_SIZE_BYTES,
  FYP_CHAT_UPLOAD_ROOT,
  cleanupDiskFiles,
  isAllowedChatUpload,
} from './fypChat.service.js';
import {
  listConversationsQuerySchema,
  listMessagesQuerySchema,
  markConversationReadSchema,
  sendMessageBodySchema,
} from './fypChat.validator.js';

const router = Router();
const allowedChatRoles = [UserRole.STUDENT, UserRole.TEACHER];

const ensureCanSendMessage = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = req.user!;
    const conversation = await FypChatService.assertConversationMembership(
      req.params.id,
      user.userId,
      user.role,
      user.universityId
    );
    if (conversation.status === 'COMPLETED') {
      throw new AppError(
        'This project is completed. The conversation is read-only.',
        403,
        'CHAT_READ_ONLY'
      );
    }
    next();
  } catch (error) {
    next(error);
  }
};

const chatStorage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const convDir = path.resolve(FYP_CHAT_UPLOAD_ROOT, req.params.id);
    fs.mkdir(convDir, { recursive: true }, (err) => {
      if (err) {
        cb(err, convDir);
        return;
      }
      cb(null, convDir);
    });
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const randomSuffix = crypto.randomBytes(8).toString('hex');
    cb(null, `${Date.now()}-${randomSuffix}${ext}`);
  },
});

const chatUpload = multer({
  storage: chatStorage,
  limits: {
    fileSize: FYP_CHAT_MAX_FILE_SIZE_BYTES,
    files: FYP_CHAT_MAX_FILES_PER_MESSAGE,
  },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedChatUpload(file.originalname, file.mimetype)) {
      cb(
        new AppError(
          'Unsupported file type. Allowed formats: PDF, DOCX, PPTX, TXT, PNG, JPG, ZIP.',
          400,
          'INVALID_FILE_TYPE'
        )
      );
      return;
    }
    cb(null, true);
  },
});

const handleAttachmentUpload = (req: Request, res: Response, next: NextFunction): void => {
  chatUpload.array('files', FYP_CHAT_MAX_FILES_PER_MESSAGE)(req, res, (err: any) => {
    if (!err) {
      next();
      return;
    }
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        next(new AppError('Each attachment must be 10 MB or smaller.', 400, 'FILE_TOO_LARGE'));
        return;
      }
      if (err.code === 'LIMIT_FILE_COUNT') {
        next(
          new AppError(
            `Maximum ${FYP_CHAT_MAX_FILES_PER_MESSAGE} attachments allowed per message.`,
            400,
            'TOO_MANY_ATTACHMENTS'
          )
        );
        return;
      }
      next(new AppError(err.message || 'File upload failed', 400, 'UPLOAD_ERROR'));
      return;
    }
    next(err);
  });
};

const sendMessageRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute window
  max: 30, // max 30 messages/minute per authenticated user
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request) => req.user?.userId || req.ip || 'anonymous',
  handler: (_req: Request, res: Response) => {
    ApiResponse.error(
      res,
      'You are sending messages too quickly. Please wait a moment before trying again.',
      429,
      undefined,
      'CHAT_RATE_LIMIT_EXCEEDED'
    );
  },
});

const cleanupUploadedFilesOnFailure = (req: Request, res: Response, next: NextFunction): void => {
  res.on('finish', () => {
    if (res.statusCode >= 400) {
      const files = (req.files as Express.Multer.File[]) || [];
      if (files.length > 0) {
        void cleanupDiskFiles(files);
      }
    }
  });
  next();
};

router.use(authenticateToken, requireRole(allowedChatRoles));

router.get(
  '/conversations',
  validateRequest({ query: listConversationsQuerySchema }),
  FypChatController.listConversations
);

router.get(
  '/conversations/:id/messages',
  validateRequest({ query: listMessagesQuerySchema }),
  FypChatController.getMessages
);

router.post(
  '/conversations/:id/messages',
  ensureCanSendMessage,
  sendMessageRateLimiter,
  handleAttachmentUpload,
  cleanupUploadedFilesOnFailure,
  validateRequest(sendMessageBodySchema),
  FypChatController.sendMessage
);

router.patch(
  '/conversations/:id/read',
  validateRequest(markConversationReadSchema),
  FypChatController.markAsRead
);

router.get(
  '/conversations/:id/attachments/:messageId/:attachmentId',
  FypChatController.downloadAttachment
);

export default router;
