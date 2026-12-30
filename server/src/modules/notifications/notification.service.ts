import { Types } from 'mongoose';
import { INotification, Notification, NotificationType } from '../../models/Notification.js';
import { User } from '../../models/User.js';
import { AccountStatus, UserRole } from '../../constants/roles.js';
import { AppError } from '../../utils/AppError.js';
import { logger } from '../../utils/logger.js';
import { emitToParticipants } from '../../services/socket/fypChatSocket.js';

export interface NotifyUsersInput {
  universityId: Types.ObjectId | string;
  recipientIds: Array<Types.ObjectId | string | undefined | null>;
  actorId?: Types.ObjectId | string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  entityType?: string;
  entityId?: string;
}

export interface SerializedNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  entityType?: string;
  entityId?: string;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
}

const serializeNotification = (doc: any): SerializedNotification => ({
  id: (doc._id || doc.id).toString(),
  type: doc.type as NotificationType,
  title: doc.title,
  message: doc.message,
  link: doc.link || undefined,
  entityType: doc.entityType || undefined,
  entityId: doc.entityId || undefined,
  isRead: Boolean(doc.isRead),
  readAt: doc.readAt ? new Date(doc.readAt).toISOString() : undefined,
  createdAt: new Date(doc.createdAt).toISOString(),
});

export class NotificationService {
  /**
   * Persist notifications in MongoDB and push real-time `notification:new` events via Socket.IO.
   * Non-blocking/fail-safe so notification errors never break primary workflows.
   */
  public static async notifyUsers(input: NotifyUsersInput): Promise<void> {
    try {
      const uniStr = input.universityId?.toString();
      if (!uniStr || !Types.ObjectId.isValid(uniStr)) return;
      const uniObjId = new Types.ObjectId(uniStr);

      const actorStr = input.actorId ? input.actorId.toString() : null;
      const uniqueRecipientIds: Types.ObjectId[] = [];
      const seen = new Set<string>();

      for (const raw of input.recipientIds) {
        if (!raw) continue;
        const idStr = raw.toString();
        if (!Types.ObjectId.isValid(idStr) || seen.has(idStr)) continue;
        if (actorStr && idStr === actorStr) continue;
        seen.add(idStr);
        uniqueRecipientIds.push(new Types.ObjectId(idStr));
      }

      if (uniqueRecipientIds.length === 0) return;

      const title = input.title.trim().slice(0, 200);
      const message = input.message.trim().slice(0, 600);
      if (!title || !message) return;

      const createdDocs = await Notification.insertMany(
        uniqueRecipientIds.map((recipientId) => ({
          universityId: uniObjId,
          recipientId,
          type: input.type,
          title,
          message,
          link: input.link?.trim().slice(0, 300),
          entityType: input.entityType?.trim().slice(0, 80),
          entityId: input.entityId?.trim().slice(0, 80),
          isRead: false,
        }))
      );

      for (const doc of createdDocs) {
        const serialized = serializeNotification(doc);
        emitToParticipants([doc.recipientId], 'notification:new', {
          notification: serialized,
        });
      }
    } catch (error) {
      logger.warn('[NotificationService] Failed to dispatch notifications', { error });
    }
  }

  /**
   * Helper to notify all active administrators within a university.
   */
  public static async notifyAdmins(
    input: Omit<NotifyUsersInput, 'recipientIds'>
  ): Promise<void> {
    try {
      const uniStr = input.universityId?.toString();
      if (!uniStr || !Types.ObjectId.isValid(uniStr)) return;

      const admins = await User.find({
        universityId: new Types.ObjectId(uniStr),
        role: UserRole.ADMIN,
        status: AccountStatus.ACTIVE,
        isApproved: true,
      })
        .select('_id')
        .lean();

      if (admins.length === 0) return;

      await this.notifyUsers({
        ...input,
        recipientIds: admins.map((a) => a._id),
      });
    } catch (error) {
      logger.warn('[NotificationService] Failed to dispatch admin notifications', { error });
    }
  }

  public static async listNotifications(
    userId: string,
    universityId: string,
    options: { page?: number; limit?: number } = {}
  ): Promise<{
    notifications: SerializedNotification[];
    unreadCount: number;
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  }> {
    const recipientObjId = new Types.ObjectId(userId);
    const uniObjId = new Types.ObjectId(universityId);

    const page = Math.max(1, options.page || 1);
    const limit = Math.max(1, Math.min(50, options.limit || 20));
    const skip = (page - 1) * limit;

    const filter = {
      recipientId: recipientObjId,
      universityId: uniObjId,
    };

    const [docs, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({ ...filter, isRead: false }),
    ]);

    return {
      notifications: docs.map(serializeNotification),
      unreadCount,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  public static async markAsRead(
    notificationId: string,
    userId: string,
    universityId: string
  ): Promise<{ notification: SerializedNotification; unreadCount: number }> {
    if (!Types.ObjectId.isValid(notificationId)) {
      throw new AppError('Invalid notification ID format', 400, 'INVALID_ID');
    }

    const recipientObjId = new Types.ObjectId(userId);
    const uniObjId = new Types.ObjectId(universityId);

    const doc: INotification | null = await Notification.findOne({
      _id: new Types.ObjectId(notificationId),
      recipientId: recipientObjId,
      universityId: uniObjId,
    });

    if (!doc) {
      throw new AppError('Notification not found', 404, 'NOT_FOUND');
    }

    if (!doc.isRead) {
      doc.isRead = true;
      doc.readAt = new Date();
      await doc.save();
    }

    const unreadCount = await Notification.countDocuments({
      recipientId: recipientObjId,
      universityId: uniObjId,
      isRead: false,
    });

    return {
      notification: serializeNotification(doc),
      unreadCount,
    };
  }

  public static async markAllAsRead(
    userId: string,
    universityId: string
  ): Promise<{ unreadCount: number }> {
    const recipientObjId = new Types.ObjectId(userId);
    const uniObjId = new Types.ObjectId(universityId);

    await Notification.updateMany(
      {
        recipientId: recipientObjId,
        universityId: uniObjId,
        isRead: false,
      },
      {
        $set: {
          isRead: true,
          readAt: new Date(),
        },
      }
    );

    return { unreadCount: 0 };
  }
}
