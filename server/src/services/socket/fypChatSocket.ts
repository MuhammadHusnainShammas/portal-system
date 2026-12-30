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
  tokenExp?: number;
}

let ioInstance: SocketIOServer | null = null;

const MAX_TIMEOUT_MS = 2147483647;
const ROOM_EVENT_WINDOW_MS = 10_000;
const ROOM_EVENT_MAX_PER_WINDOW = 30;

const isAllowedSocketOrigin = (origin?: string): boolean => {
  if (!origin) return true;
  const normalizedOrigin = origin.trim().replace(/\/+$/, '');
  const allowedOrigins = new Set(
    [ENV.CLIENT_ORIGIN, ENV.CLIENT_URL]
      .filter((val): val is string => Boolean(val && val.trim()))
      .map((val) => val.trim().replace(/\/+$/, ''))
  );

  if (allowedOrigins.has(normalizedOrigin)) {
    return true;
  }

  if (
    ENV.NODE_ENV !== 'production' &&
    (normalizedOrigin.startsWith('http://localhost:') ||
      normalizedOrigin.startsWith('http://127.0.0.1:'))
  ) {
    return true;
  }

  return false;
};

const isSocketTokenExpired = (data?: AuthenticatedSocketData): boolean => {
  if (!data?.tokenExp) return false;
  return Date.now() >= data.tokenExp * 1000;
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

      const payload = TokenUtil.verifyAccessToken(rawToken) as {
        userId: string;
        exp?: number;
      };
      const user = await User.findById(payload.userId).select('role status isApproved universityId');
      if (!user) {
        return next(new Error('USER_NOT_FOUND'));
      }

      if (user.status !== AccountStatus.ACTIVE || !user.isApproved) {
        return next(new Error('ACCOUNT_INACTIVE'));
      }

      if (
        user.role !== UserRole.STUDENT &&
        user.role !== UserRole.TEACHER &&
        user.role !== UserRole.ADMIN
      ) {
        return next(new Error('FORBIDDEN_ROLE'));
      }

      (socket.data as AuthenticatedSocketData) = {
        userId: user._id.toString(),
        role: user.role,
        universityId: user.universityId.toString(),
        tokenExp: typeof payload.exp === 'number' ? payload.exp : undefined,
      };

      return next();
    } catch {
      return next(new Error('TOKEN_INVALID'));
    }
  });

  io.on('connection', async (socket: Socket) => {
    const data = socket.data as AuthenticatedSocketData | undefined;
    if (!data?.userId || isSocketTokenExpired(data)) {
      socket.disconnect(true);
      return;
    }

    let expiryTimer: NodeJS.Timeout | null = null;
    if (data.tokenExp) {
      const msUntilExpiry = Math.max(0, data.tokenExp * 1000 - Date.now());
      if (msUntilExpiry <= MAX_TIMEOUT_MS) {
        expiryTimer = setTimeout(() => {
          socket.emit('fyp_chat:auth_expired');
          socket.disconnect(true);
        }, msUntilExpiry);
      }
    }

    const roomEventTimestamps: number[] = [];
    const allowRoomEvent = (): boolean => {
      const now = Date.now();
      while (roomEventTimestamps.length > 0 && now - roomEventTimestamps[0] > ROOM_EVENT_WINDOW_MS) {
        roomEventTimestamps.shift();
      }
      if (roomEventTimestamps.length >= ROOM_EVENT_MAX_PER_WINDOW) {
        return false;
      }
      roomEventTimestamps.push(now);
      return true;
    };

    const isChatParticipantRole =
      data.role === UserRole.STUDENT || data.role === UserRole.TEACHER;

    // Register room & disconnect listeners synchronously before any async DB/room awaits
    socket.on(
      'fyp_chat:join',
      async (payload: { conversationId?: string }, ack?: (res: { ok: boolean }) => void) => {
        if (!isChatParticipantRole) {
          ack?.({ ok: false });
          return;
        }

        if (isSocketTokenExpired(data)) {
          socket.emit('fyp_chat:auth_expired');
          socket.disconnect(true);
          ack?.({ ok: false });
          return;
        }

        if (!allowRoomEvent()) {
          ack?.({ ok: false });
          return;
        }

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
      if (!isChatParticipantRole || isSocketTokenExpired(data) || !allowRoomEvent()) {
        return;
      }
      const conversationId = payload?.conversationId;
      if (conversationId && Types.ObjectId.isValid(conversationId)) {
        await socket.leave(`conversation:${conversationId}`);
      }
    });

    socket.on('disconnect', () => {
      if (expiryTimer) {
        clearTimeout(expiryTimer);
        expiryTimer = null;
      }
    });

    const userRoom = `user:${data.userId}`;
    await socket.join(userRoom);
    if (!socket.connected || !isChatParticipantRole) return;

    try {
      const conversations = await FypConversation.find({
        universityId: new Types.ObjectId(data.universityId),
        participantIds: new Types.ObjectId(data.userId),
      })
        .select('_id')
        .lean();

      for (const conv of conversations) {
        if (!socket.connected) break;
        await socket.join(`conversation:${conv._id.toString()}`);
      }
    } catch (error) {
      logger.warn('[FYP Chat Socket] Failed to auto-join initial conversation rooms', { error });
    }
  });

  ioInstance = io;
  return io;
};

export const joinUsersToConversation = (
  userIds: Array<string | Types.ObjectId>,
  conversationId: string | Types.ObjectId
): void => {
  if (!ioInstance || userIds.length === 0) return;
  const convRoom = `conversation:${conversationId.toString()}`;
  const uniqueIds = Array.from(new Set(userIds.map((id) => id.toString())));
  for (const uid of uniqueIds) {
    ioInstance.in(`user:${uid}`).socketsJoin(convRoom);
  }
};

export const evictUsersFromConversation = (
  userIds: Array<string | Types.ObjectId>,
  conversationId: string | Types.ObjectId
): void => {
  if (!ioInstance || userIds.length === 0) return;
  const convRoom = `conversation:${conversationId.toString()}`;
  const uniqueIds = Array.from(new Set(userIds.map((id) => id.toString())));
  for (const uid of uniqueIds) {
    ioInstance.in(`user:${uid}`).socketsLeave(convRoom);
  }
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
