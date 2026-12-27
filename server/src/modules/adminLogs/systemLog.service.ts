import { Types } from 'mongoose';
import {
  SystemLog,
  SystemLogAction,
  SystemLogCategory,
  SystemLogSource,
  SystemLogStatus,
  SYSTEM_LOG_ACTIONS,
  SYSTEM_LOG_CATEGORIES,
  SYSTEM_LOG_STATUSES,
} from '../../models/SystemLog.js';
import { User } from '../../models/User.js';

interface RecordSystemLogPayload {
  universityId?: string | Types.ObjectId | null;
  action: SystemLogAction;
  category: SystemLogCategory;
  actor?: string | Types.ObjectId | null;
  targetUser?: string | Types.ObjectId | null;
  postId?: string | Types.ObjectId | null;
  source?: SystemLogSource;
  reason?: string;
  email?: string;
  rollNo?: string;
  status: SystemLogStatus;
  message: string;
  ipAddress?: string;
}

const serializeUserRef = (u: any) => {
  if (!u || typeof u !== 'object') return null;
  return {
    id: (u._id || u.id).toString(),
    name: `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'User',
    email: u.email || '',
    rollNo: u.identifier || '',
    role: u.role || '',
  };
};

export class SystemLogService {
  /**
   * Non-blocking helper so security/audit logging never crashes primary business flows.
   * Never store raw passwords, password hashes, or raw reset tokens in logs.
   */
  public static async record(payload: RecordSystemLogPayload): Promise<void> {
    try {
      await SystemLog.create({
        universityId: payload.universityId ? new Types.ObjectId(payload.universityId) : null,
        action: payload.action,
        category: payload.category,
        actor: payload.actor ? new Types.ObjectId(payload.actor) : null,
        targetUser: payload.targetUser ? new Types.ObjectId(payload.targetUser) : null,
        postId: payload.postId ? new Types.ObjectId(payload.postId) : null,
        source: payload.source ?? null,
        reason: payload.reason ? payload.reason.trim().slice(0, 300) : undefined,
        email: payload.email ? payload.email.trim().toLowerCase() : undefined,
        rollNo: payload.rollNo ? payload.rollNo.trim() : undefined,
        status: payload.status,
        message: payload.message.slice(0, 500),
        ipAddress: payload.ipAddress ? payload.ipAddress.slice(0, 100) : undefined,
      });
    } catch (err) {
      console.error('[SystemLog] Failed to persist system log:', err);
    }
  }

  public static async listLogs(
    universityId: string,
    query: {
      search?: string;
      category?: string;
      action?: string;
      status?: string;
      source?: string;
      page?: number;
      limit?: number;
    }
  ) {
    const uniObjId = new Types.ObjectId(universityId);
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const filter: Record<string, any> = {
      $or: [{ universityId: uniObjId }, { universityId: null }],
    };

    if (
      query.category &&
      query.category !== 'ALL' &&
      (SYSTEM_LOG_CATEGORIES as readonly string[]).includes(query.category)
    ) {
      filter.category = query.category;
    }

    if (
      query.action &&
      query.action !== 'ALL' &&
      (SYSTEM_LOG_ACTIONS as readonly string[]).includes(query.action)
    ) {
      filter.action = query.action;
    }

    if (
      query.status &&
      query.status !== 'ALL' &&
      (SYSTEM_LOG_STATUSES as readonly string[]).includes(query.status)
    ) {
      filter.status = query.status;
    }

    if (query.source === 'AI' || query.source === 'ADMIN') {
      filter.source = query.source;
    }

    if (query.search && query.search.trim()) {
      const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');

      const matchedUsers = await User.find({
        universityId: uniObjId,
        $or: [
          { firstName: regex },
          { lastName: regex },
          { email: regex },
          { identifier: regex },
        ],
      })
        .select('_id')
        .lean();

      const matchedUserIds = matchedUsers.map((u) => u._id);

      filter.$and = [
        {
          $or: [
            { email: regex },
            { rollNo: regex },
            { message: regex },
            { reason: regex },
            { action: regex },
            { ipAddress: regex },
            ...(matchedUserIds.length > 0
              ? [{ actor: { $in: matchedUserIds } }, { targetUser: { $in: matchedUserIds } }]
              : []),
          ],
        },
      ];
    }

    const [docs, total] = await Promise.all([
      SystemLog.find(filter)
        .populate('actor', 'firstName lastName email identifier role')
        .populate('targetUser', 'firstName lastName email identifier role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      SystemLog.countDocuments(filter),
    ]);

    return {
      logs: docs.map((doc: any) => ({
        id: doc._id.toString(),
        action: doc.action,
        category: doc.category,
        actor: serializeUserRef(doc.actor),
        targetUser: serializeUserRef(doc.targetUser),
        postId: doc.postId ? doc.postId.toString() : null,
        source: doc.source ?? null,
        reason: doc.reason || '',
        email: doc.email || '',
        rollNo: doc.rollNo || '',
        status: doc.status,
        message: doc.message,
        ipAddress: doc.ipAddress || '',
        createdAt: new Date(doc.createdAt).toISOString(),
      })),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }
}
