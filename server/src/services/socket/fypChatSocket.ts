import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { Types } from 'mongoose';
import { ENV } from '../../config/env.js';
import { TokenUtil } from '../../utils/token.js';
import { User } from '../../models/User.js';
import { FypConversation } from '../../models/FypConversation.js';
import { AccountStatus, UserRole } from '../../constants/roles.js';
import { logger } from '../../utils/logger.js';

interface AuthenticatedSocketData {
  userId: string;
  role: UserRole;
  universityId: string;
}

let ioInstance: SocketIOServer | null = null;

const isAllowedSocketOrigin = (origin?: string): boolean => {
  if (!origin) return true;
  const normalizedOrigin = origin.trim().replace(/\/+$/, '');
  const allowedOrigins = new Set(
    [ENV.CLIENT_ORIGIN, ENV.CLIENT_URL]
      .filter((val): val is string => Boolean(val && val.trim()))
      .map((val) => val.trim().replace(/\/+$/, ''))
  );

  if (
    allowedOrigins.has(normalizedOrigin) ||
    normalizedOrigin.startsWith('http://localhost:') ||
    normalizedOrigin.startsWith('http://127.0.0.1:')
  ) {
    return true;
  }

  try {
    const parsed = new URL(normalizedOrigin);
    if (parsed.hostname.endsWith('.loca.lt')) {
      return true;
    }
  } catch {
    return false;
  }

  return false;
};

export const initFypChatSocket = (httpServer: HttpServer): SocketIOServer => {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (isAllowedSocketOrigin(origin)) {
          callback(null, true);
        } else {
          callback(new Error('Cross-Origin Socket Request Blocked by Security Policy'));
        }
      },
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  io.use(async (socket, next) => {
    try {
      const authToken =
        typeof socket.handshake.auth?.token === 'string' ? socket.handshake.auth.token : '';
      const headerAuth =
        typeof socket.handshake.headers?.authorization === 'string'
          ? socket.handshake.headers.authorization
          : '';

      const rawToken =
        authToken || (headerAuth.startsWith('Bearer ') ? headerAuth.slice(7).trim() : '');

      if (!rawToken) {
        return next(new Error('AUTH_TOKEN_MISSING'));
      }

      const payload = TokenUtil.verifyAccessToken(rawToken);
      const user = await User.findById(payload.userId).select('role status isApproved universityId');
      if (!user) {
        return next(new Error('USER_NOT_FOUND'));
      }

      if (user.status !== AccountStatus.ACTIVE || !user.isApproved) {
        return next(new Error('ACCOUNT_INACTIVE'));
      }

      if (user.role !== UserRole.STUDENT && user.role !== UserRole.TEACHER) {
        return next(new Error('FORBIDDEN_ROLE'));
      }

      (socket.data as AuthenticatedSocketData) = {
        userId: user._id.toString(),
        role: user.role,
        universityId: user.universityId.toString(),
      };

      return next();
    } catch {
      return next(new Error('TOKEN_INVALID'));
    }
  });

  io.on('connection', async (socket: Socket) => {
    const data = socket.data as AuthenticatedSocketData | undefined;
    if (!data?.userId) {
      socket.disconnect(true);
      return;
    }

    const userRoom = `user:${data.userId}`;
    await socket.join(userRoom);

    try {
      const conversations = await FypConversation.find({
        universityId: new Types.ObjectId(data.universityId),
        participantIds: new Types.ObjectId(data.userId),
      })
        .select('_id')
        .lean();

      for (const conv of conversations) {
        await socket.join(`conversation:${conv._id.toString()}`);
      }
    } catch (error) {
      logger.warn('[FYP Chat Socket] Failed to auto-join initial conversation rooms', { error });
    }

    socket.on(
      'fyp_chat:join',
      async (payload: { conversationId?: string }, ack?: (res: { ok: boolean }) => void) => {
        const conversationId = payload?.conversationId;
        if (!conversationId || !Types.ObjectId.isValid(conversationId)) {
          ack?.({ ok: false });
          return;
        }

        try {
          const exists = await FypConversation.exists({
            _id: new Types.ObjectId(conversationId),
            universityId: new Types.ObjectId(data.universityId),
            participantIds: new Types.ObjectId(data.userId),
          });
          if (!exists) {
            ack?.({ ok: false });
            return;
          }
          await socket.join(`conversation:${conversationId}`);
          ack?.({ ok: true });
        } catch {
          ack?.({ ok: false });
        }
      }
    );

    socket.on('fyp_chat:leave', async (payload: { conversationId?: string }) => {
      const conversationId = payload?.conversationId;
      if (conversationId && Types.ObjectId.isValid(conversationId)) {
        await socket.leave(`conversation:${conversationId}`);
      }
    });
  });

  ioInstance = io;
  return io;
};

export const closeFypChatSocket = async (): Promise<void> => {
  if (!ioInstance) return;
  const current = ioInstance;
  ioInstance = null;
  await new Promise<void>((resolve) => {
    current.close(() => resolve());
  });
};

export const emitToParticipants = (
  participantIds: Array<string | Types.ObjectId>,
  event: string,
  payload: unknown
): void => {
  if (!ioInstance) return;
  const uniqueIds = Array.from(new Set(participantIds.map((id) => id.toString())));
  for (const pid of uniqueIds) {
    ioInstance.to(`user:${pid}`).emit(event, payload);
  }
};

export const emitToConversation = (
  conversationId: string | Types.ObjectId,
  event: string,
  payload: unknown
): void => {
  if (!ioInstance) return;
  ioInstance.to(`conversation:${conversationId.toString()}`).emit(event, payload);
};
