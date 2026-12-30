import fs from 'fs/promises';
import path from 'path';
import { Types } from 'mongoose';
import {
  FypConversation,
  FypConversationStatus,
  IFypConversation,
} from '../../models/FypConversation.js';
import { FypMessage, FypMessageSenderRole, IFypMessage } from '../../models/FypMessage.js';
import { FypChatReadState } from '../../models/FypChatReadState.js';
import { User } from '../../models/User.js';
import { TeacherProfile } from '../../models/TeacherProfile.js';
import { UserRole } from '../../constants/roles.js';
import { ProfileVisibility } from '../../constants/teacher.js';
import { AppError } from '../../utils/AppError.js';
import { logger } from '../../utils/logger.js';
import {
  emitToConversation,
  emitToParticipants,
  joinUsersToConversation,
  evictUsersFromConversation,
} from '../../services/socket/fypChatSocket.js';
import {
  encryptChatText,
  decryptChatText,
  encryptAttachmentBuffer,
  decryptAttachmentBuffer,
} from '../../utils/chatCrypto.js';
import {
  sanitizeOriginalFilename,
  validateChatFileSignature,
} from '../../utils/chatFileValidation.js';
import { NotificationService } from '../notifications/notification.service.js';

export const FYP_CHAT_UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads', 'fyp-chat');
export const FYP_CHAT_MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const FYP_CHAT_MAX_FILES_PER_MESSAGE = 3;

export const ALLOWED_FYP_CHAT_EXTENSIONS = new Set([
  '.pdf',
  '.docx',
  '.pptx',
  '.txt',
  '.png',
  '.jpg',
  '.jpeg',
  '.zip',
]);

const ALLOWED_EXTENSION_MIMES: Record<string, string[]> = {
  '.pdf': ['application/pdf'],
  '.docx': [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/octet-stream',
  ],
  '.pptx': [
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/octet-stream',
  ],
  '.txt': ['text/plain'],
  '.png': ['image/png'],
  '.jpg': ['image/jpeg', 'image/pjpeg'],
  '.jpeg': ['image/jpeg', 'image/pjpeg'],
  '.zip': [
    'application/zip',
    'application/x-zip-compressed',
    'multipart/x-zip',
    'application/octet-stream',
  ],
};

export const isAllowedChatUpload = (originalName: string, mimeType: string): boolean => {
  const ext = path.extname(originalName || '').toLowerCase();
  if (!ALLOWED_FYP_CHAT_EXTENSIONS.has(ext)) {
    return false;
  }
  const normalizedMime = (mimeType || '').toLowerCase();
  const allowedMimes = ALLOWED_EXTENSION_MIMES[ext] || [];
  return allowedMimes.includes(normalizedMime);
};

interface ParticipantUserDoc {
  _id: Types.ObjectId;
  firstName: string;
  lastName: string;
  email: string;
  identifier?: string;
  avatarUrl?: string;
  role: UserRole;
  departmentName?: string;
  isProfilePublic?: boolean;
}

const getInitials = (firstName?: string, lastName?: string): string => {
  const f = (firstName || '').trim().charAt(0).toUpperCase();
  const l = (lastName || '').trim().charAt(0).toUpperCase();
  return `${f}${l}` || 'U';
};

const getTeacherVisibilityMap = async (
  teacherUserIds: Array<string | Types.ObjectId | undefined | null>
): Promise<Map<string, string>> => {
  const ids = uniqueObjectIds(teacherUserIds);
  const map = new Map<string, string>();
  if (ids.length === 0) return map;

  const profiles = await TeacherProfile.find({ userId: { $in: ids } })
    .select('userId profileVisibility')
    .lean();

  for (const profile of profiles) {
    map.set(profile.userId.toString(), profile.profileVisibility);
  }
  return map;
};

const serializeParticipant = (user: any, teacherVisibilityMap?: Map<string, string>) => {
  if (!user) return null;
  const id = (user._id || user.id || user).toString();
  const firstName = user.firstName || '';
  const lastName = user.lastName || '';
  const isPrivateStudent = user.role === UserRole.STUDENT && user.isProfilePublic === false;
  const isPrivateTeacher =
    user.role === UserRole.TEACHER &&
    teacherVisibilityMap?.get(id) === ProfileVisibility.PRIVATE;
  const hideEmail = isPrivateStudent || isPrivateTeacher;
  const fullName = `${firstName} ${lastName}`.trim() || (hideEmail ? 'Member' : user.email) || 'Member';
  return {
    id,
    firstName,
    lastName,
    fullName,
    email: hideEmail ? '' : user.email || '',
    identifier: user.identifier || '',
    avatarUrl: user.avatarUrl || '',
    role: user.role || '',
    departmentName: user.departmentName || '',
    initials: getInitials(firstName, lastName),
  };
};

const uniqueObjectIds = (ids: Array<string | Types.ObjectId | undefined | null>): Types.ObjectId[] => {
  const seen = new Set<string>();
  const result: Types.ObjectId[] = [];
  for (const raw of ids) {
    if (!raw) continue;
    const str = raw.toString();
    if (!Types.ObjectId.isValid(str) || seen.has(str)) continue;
    seen.add(str);
    result.push(new Types.ObjectId(str));
  }
  return result;
};

const assertChatRole = (role: string): void => {
  if (role !== UserRole.STUDENT && role !== UserRole.TEACHER) {
    throw new AppError('FYP Group Chat is restricted to students and faculty supervisors', 403, 'FORBIDDEN');
  }
};

export const cleanupDiskFiles = async (files?: Express.Multer.File[]): Promise<void> => {
  if (!files || files.length === 0) return;
  await Promise.all(
    files.map(async (f) => {
      if (!f.path) return;
      try {
        await fs.unlink(f.path);
      } catch {
        // Ignore missing temp file during cleanup
      }
    })
  );
};

export class FypChatService {
  private static async buildConversationPayload(
    conversation: IFypConversation,
    viewerUserId?: string
  ) {
    const populated = await FypConversation.findById(conversation._id)
      .populate(
        'supervisorId',
        'firstName lastName email identifier avatarUrl role departmentName isProfilePublic'
      )
      .populate(
        'teamLeaderId',
        'firstName lastName email identifier avatarUrl role departmentName isProfilePublic'
      )
      .populate(
        'studentIds',
        'firstName lastName email identifier avatarUrl role departmentName isProfilePublic'
      )
      .lean();

    if (!populated) return null;

    const [readStates, teacherVisibilityMap] = await Promise.all([
      FypChatReadState.find({ conversationId: populated._id }).lean(),
      getTeacherVisibilityMap([
        (populated.supervisorId as any)?._id || (populated.supervisorId as any),
      ]),
    ]);

    const unreadCountsByUser = new Map<string, number>();
    if (viewerUserId) {
      const viewerState = readStates.find((rs) => rs.userId.toString() === viewerUserId);
      const lastReadAt = viewerState?.lastReadAt || new Date(0);
      const unreadCount = await FypMessage.countDocuments({
        conversationId: populated._id,
        senderId: { $ne: new Types.ObjectId(viewerUserId) },
        messageType: { $ne: 'SYSTEM' },
        createdAt: { $gt: lastReadAt },
      });
      unreadCountsByUser.set(viewerUserId, unreadCount);
    }

    const supervisor = serializeParticipant(populated.supervisorId, teacherVisibilityMap);
    const teamLeader = serializeParticipant(populated.teamLeaderId, teacherVisibilityMap);
    const students = ((populated.studentIds as any[]) || [])
      .map((studentDoc) => serializeParticipant(studentDoc, teacherVisibilityMap))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));

    const participantsMap = new Map<string, NonNullable<ReturnType<typeof serializeParticipant>>>();
    if (supervisor) participantsMap.set(supervisor.id, supervisor);
    for (const st of students) {
      participantsMap.set(st.id, st);
    }
    if (teamLeader) participantsMap.set(teamLeader.id, teamLeader);

    const participants = Array.from(participantsMap.values());

    return {
      id: populated._id.toString(),
      conversationType: populated.conversationType,
      status: populated.status,
      submissionGroupId: populated.submissionGroupId || null,
      proposalIds: (populated.proposalIds || []).map((id) => id.toString()),
      projectId: populated.projectId ? populated.projectId.toString() : null,
      title: populated.title,
      supervisor,
      teamLeader,
      students,
      participants,
      memberCount: participants.length,
      lastMessageText: populated.lastMessageText ? decryptChatText(populated.lastMessageText) : null,
      lastMessageSenderId: populated.lastMessageSenderId
        ? populated.lastMessageSenderId.toString()
        : null,
      lastMessageSenderName: populated.lastMessageSenderName || null,
      lastMessageType: populated.lastMessageType || null,
      lastMessageAt: populated.lastMessageAt ? populated.lastMessageAt.toISOString() : null,
      unreadCount: viewerUserId ? unreadCountsByUser.get(viewerUserId) || 0 : 0,
      participantReadStates: readStates.map((rs) => ({
        userId: rs.userId.toString(),
        lastReadAt: rs.lastReadAt.toISOString(),
      })),
      isReadOnly: populated.status === 'COMPLETED',
      createdAt: populated.createdAt.toISOString(),
      updatedAt: populated.updatedAt.toISOString(),
    };
  }

  private static serializeMessage(
    msg: IFypMessage | any,
    senderUserMap?: Map<string, ParticipantUserDoc>
  ) {
    const convId = (msg.conversationId?._id || msg.conversationId).toString();
    const msgId = (msg._id || msg.id).toString();
    const senderObjId = msg.senderId?._id || msg.senderId;
    const senderId = senderObjId ? senderObjId.toString() : null;

    const populatedSender =
      msg.senderId && typeof msg.senderId === 'object' && msg.senderId.firstName
        ? (msg.senderId as ParticipantUserDoc)
        : senderId
          ? senderUserMap?.get(senderId)
          : undefined;

    const senderName =
      msg.senderRole === 'SYSTEM'
        ? 'System'
        : populatedSender
          ? `${populatedSender.firstName} ${populatedSender.lastName}`.trim()
          : msg.senderName || 'Member';

    const senderInitials =
      msg.senderRole === 'SYSTEM'
        ? 'SYS'
        : populatedSender
          ? getInitials(populatedSender.firstName, populatedSender.lastName)
          : msg.senderName
              .split(/\s+/)
              .slice(0, 2)
              .map((part: string) => part.charAt(0).toUpperCase())
              .join('') || 'U';

    return {
      id: msgId,
      conversationId: convId,
      senderId,
      senderRole: msg.senderRole as FypMessageSenderRole,
      senderName,
      senderInitials,
      senderAvatarUrl: populatedSender?.avatarUrl || null,
      messageType: msg.messageType,
      body: msg.body ? decryptChatText(msg.body) : '',
      attachments: (msg.attachments || []).map((att: any) => ({
        id: (att._id || att.id).toString(),
        originalName: sanitizeOriginalFilename(att.originalName),
        mimeType: att.mimeType,
        extension: att.extension,
        sizeBytes: att.sizeBytes,
        downloadUrl: `/api/v1/fyp-chat/conversations/${convId}/attachments/${msgId}/${(
          att._id || att.id
        ).toString()}`,
      })),
      createdAt: new Date(msg.createdAt).toISOString(),
    };
  }

  private static async createSystemMessage(
    conversation: IFypConversation,
    text: string
  ): Promise<ReturnType<typeof FypChatService.serializeMessage>> {
    const encryptedText = encryptChatText(text);
    const sysMsg = await FypMessage.create({
      conversationId: conversation._id,
      universityId: conversation.universityId,
      senderRole: 'SYSTEM',
      senderName: 'System',
      messageType: 'SYSTEM',
      body: encryptedText,
      attachments: [],
    });

    conversation.lastMessageText = encryptedText;
    conversation.lastMessageSenderId = undefined;
    conversation.lastMessageSenderName = 'System';
    conversation.lastMessageType = 'SYSTEM';
    conversation.lastMessageAt = sysMsg.createdAt;
    await conversation.save();

    const serialized = this.serializeMessage(sysMsg);
    emitToConversation(conversation._id, 'fyp_chat:message', {
      conversationId: conversation._id.toString(),
      message: serialized,
    });
    return serialized;
  }

  public static async assertConversationMembership(
    conversationId: string,
    userId: string,
    role: string,
    universityId: string
  ): Promise<IFypConversation> {
    assertChatRole(role);

    if (!Types.ObjectId.isValid(conversationId)) {
      throw new AppError('Invalid conversation ID format', 400, 'INVALID_ID');
    }

    const conversation = await FypConversation.findOne({
      _id: new Types.ObjectId(conversationId),
      universityId: new Types.ObjectId(universityId),
      participantIds: new Types.ObjectId(userId),
    });

    if (!conversation) {
      throw new AppError('Conversation not found or access denied', 404, 'CONVERSATION_NOT_FOUND');
    }

    return conversation;
  }

  public static async listConversations(
    userId: string,
    role: string,
    universityId: string,
    options: { filter?: 'ALL' | 'PROJECTS' | 'PROPOSALS'; search?: string } = {}
  ) {
    assertChatRole(role);

    const userObjId = new Types.ObjectId(userId);
    const uniObjId = new Types.ObjectId(universityId);

    const query: Record<string, unknown> = {
      universityId: uniObjId,
      participantIds: userObjId,
    };

    if (role === UserRole.TEACHER) {
      if (options.filter === 'PROJECTS') {
        query.conversationType = 'PROJECT';
      } else if (options.filter === 'PROPOSALS') {
        query.conversationType = 'PROPOSAL';
      }
    }

    const conversations = await FypConversation.find(query)
      .sort({ lastMessageAt: -1, updatedAt: -1 })
      .lean();

    if (conversations.length === 0) {
      return [];
    }

    // For students, keep strict single active conversation view
    const targetList =
      role === UserRole.STUDENT
        ? [...conversations].sort((a, b) => {
            if (a.conversationType !== b.conversationType) {
              return a.conversationType === 'PROJECT' ? -1 : 1;
            }
            const tA = new Date(a.lastMessageAt || a.updatedAt).getTime();
            const tB = new Date(b.lastMessageAt || b.updatedAt).getTime();
            return tB - tA;
          }).slice(0, 1)
        : conversations;

    const convIds = targetList.map((c) => c._id);
    const allParticipantIds = uniqueObjectIds(targetList.flatMap((c) => c.participantIds || []));

    const [users, readStates] = await Promise.all([
      User.find({ _id: { $in: allParticipantIds } })
        .select('firstName lastName email identifier avatarUrl role departmentName isProfilePublic')
        .lean(),
      FypChatReadState.find({
        conversationId: { $in: convIds },
      }).lean(),
    ]);

    const userMap = new Map<string, any>();
    const teacherIds: Types.ObjectId[] = [];
    for (const u of users) {
      userMap.set(u._id.toString(), u);
      if (u.role === UserRole.TEACHER) {
        teacherIds.push(u._id as Types.ObjectId);
      }
    }

    const teacherVisibilityMap = await getTeacherVisibilityMap(teacherIds);

    const readStatesByConv = new Map<string, any[]>();
    for (const rs of readStates) {
      const cId = rs.conversationId.toString();
      const arr = readStatesByConv.get(cId) || [];
      arr.push(rs);
      readStatesByConv.set(cId, arr);
    }

    const unreadMatchBranches = targetList.map((conv) => {
      const cReadStates = readStatesByConv.get(conv._id.toString()) || [];
      const viewerState = cReadStates.find((rs) => rs.userId.toString() === userId);
      const lastReadAt = viewerState?.lastReadAt || new Date(0);
      return {
        conversationId: conv._id,
        createdAt: { $gt: lastReadAt },
      };
    });

    const unreadAgg = await FypMessage.aggregate<{ _id: Types.ObjectId; count: number }>([
      {
        $match: {
          senderId: { $ne: userObjId },
          messageType: { $ne: 'SYSTEM' },
          $or: unreadMatchBranches,
        },
      },
      {
        $group: {
          _id: '$conversationId',
          count: { $sum: 1 },
        },
      },
    ]);
    const unreadMap = new Map(unreadAgg.map((row) => [row._id.toString(), row.count]));

    const serialized = targetList.map((conv) => {
      const supervisor = serializeParticipant(
        userMap.get(conv.supervisorId.toString()),
        teacherVisibilityMap
      );
      const teamLeader = serializeParticipant(
        userMap.get(conv.teamLeaderId.toString()),
        teacherVisibilityMap
      );
      const students = (conv.studentIds || [])
        .map((id) => serializeParticipant(userMap.get(id.toString()), teacherVisibilityMap))
        .filter((p): p is NonNullable<typeof p> => Boolean(p));

      const participantsMap = new Map<string, NonNullable<ReturnType<typeof serializeParticipant>>>();
      if (supervisor) participantsMap.set(supervisor.id, supervisor);
      for (const st of students) participantsMap.set(st.id, st);
      if (teamLeader) participantsMap.set(teamLeader.id, teamLeader);
      const participants = Array.from(participantsMap.values());

      const cReadStates = readStatesByConv.get(conv._id.toString()) || [];

      return {
        id: conv._id.toString(),
        conversationType: conv.conversationType,
        status: conv.status,
        submissionGroupId: conv.submissionGroupId || null,
        proposalIds: (conv.proposalIds || []).map((id) => id.toString()),
        projectId: conv.projectId ? conv.projectId.toString() : null,
        title: conv.title,
        supervisor,
        teamLeader,
        students,
        participants,
        memberCount: participants.length,
        lastMessageText: conv.lastMessageText ? decryptChatText(conv.lastMessageText) : null,
        lastMessageSenderId: conv.lastMessageSenderId ? conv.lastMessageSenderId.toString() : null,
        lastMessageSenderName: conv.lastMessageSenderName || null,
        lastMessageType: conv.lastMessageType || null,
        lastMessageAt: conv.lastMessageAt ? new Date(conv.lastMessageAt).toISOString() : null,
        unreadCount: unreadMap.get(conv._id.toString()) || 0,
        participantReadStates: cReadStates.map((rs) => ({
          userId: rs.userId.toString(),
          lastReadAt: new Date(rs.lastReadAt).toISOString(),
        })),
        isReadOnly: conv.status === 'COMPLETED',
        createdAt: new Date(conv.createdAt).toISOString(),
        updatedAt: new Date(conv.updatedAt).toISOString(),
      };
    });

    const search = (options.search || '').trim().toLowerCase();
    if (!search || role === UserRole.STUDENT) {
      return serialized;
    }

    return serialized.filter((conv) => {
      if (conv.title.toLowerCase().includes(search)) return true;
      if (conv.lastMessageText?.toLowerCase().includes(search)) return true;
      return conv.participants.some(
        (p) =>
          p.fullName.toLowerCase().includes(search) ||
          p.email.toLowerCase().includes(search) ||
          p.identifier.toLowerCase().includes(search)
      );
    });
  }

  public static async getMessages(
    conversationId: string,
    userId: string,
    role: string,
    universityId: string,
    options: { before?: string; limit?: number } = {}
  ) {
    const conversation = await this.assertConversationMembership(
      conversationId,
      userId,
      role,
      universityId
    );

    const limit = Math.min(Math.max(options.limit || 50, 1), 100);
    const filter: Record<string, unknown> = {
      conversationId: conversation._id,
    };

    if (options.before) {
      if (Types.ObjectId.isValid(options.before)) {
        const cursorMsg = await FypMessage.findOne({
          _id: new Types.ObjectId(options.before),
          conversationId: conversation._id,
        }).select('createdAt');
        if (cursorMsg) {
          filter.$or = [
            { createdAt: { $lt: cursorMsg.createdAt } },
            { createdAt: cursorMsg.createdAt, _id: { $lt: cursorMsg._id } },
          ];
        }
      } else {
        const parsedDate = new Date(options.before);
        if (!Number.isNaN(parsedDate.getTime())) {
          filter.createdAt = { $lt: parsedDate };
        }
      }
    }

    const docs = await FypMessage.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit + 1)
      .populate('senderId', 'firstName lastName email identifier avatarUrl role')
      .lean();

    const hasMore = docs.length > limit;
    const sliced = hasMore ? docs.slice(0, limit) : docs;
    const chronological = sliced.reverse();
    const readStates = await FypChatReadState.find({ conversationId: conversation._id }).lean();

    return {
      conversationId: conversation._id.toString(),
      messages: chronological.map((msg) => this.serializeMessage(msg)),
      hasMore,
      nextCursor: chronological.length > 0 ? chronological[0]._id.toString() : null,
      participantReadStates: readStates.map((rs) => ({
        userId: rs.userId.toString(),
        lastReadAt: rs.lastReadAt.toISOString(),
      })),
    };
  }

  public static async sendMessage(
    conversationId: string,
    userId: string,
    role: string,
    universityId: string,
    bodyText: string,
    files: Express.Multer.File[] = []
  ) {
    const conversation = await this.assertConversationMembership(
      conversationId,
      userId,
      role,
      universityId
    );

    if (conversation.status === 'COMPLETED') {
      throw new AppError(
        'This project is completed. The conversation is read-only.',
        403,
        'CHAT_READ_ONLY'
      );
    }

    const trimmedBody = (bodyText || '').trim();
    if (!trimmedBody && files.length === 0) {
      throw new AppError('Message text or at least one file attachment is required', 400, 'EMPTY_MESSAGE');
    }

    if (files.length > FYP_CHAT_MAX_FILES_PER_MESSAGE) {
      await cleanupDiskFiles(files);
      throw new AppError(
        `Maximum ${FYP_CHAT_MAX_FILES_PER_MESSAGE} attachments allowed per message`,
        400,
        'TOO_MANY_ATTACHMENTS'
      );
    }

    for (const file of files) {
      const validSignature = await validateChatFileSignature(
        file.path,
        file.originalname || file.filename
      );
      if (!validSignature) {
        await cleanupDiskFiles(files);
        throw new AppError(
          'Uploaded attachment failed file content verification',
          400,
          'INVALID_FILE_SIGNATURE'
        );
      }
    }

    const sender = await User.findById(userId).select(
      'firstName lastName email identifier avatarUrl role'
    );
    if (!sender) {
      await cleanupDiskFiles(files);
      throw new AppError('Sender account not found', 404, 'USER_NOT_FOUND');
    }

    const senderName = `${sender.firstName} ${sender.lastName}`.trim() || sender.email;
    const senderRole: FypMessageSenderRole = role === UserRole.TEACHER ? 'TEACHER' : 'STUDENT';

    const attachments = await Promise.all(
      files.map(async (file) => {
        const cleanName = sanitizeOriginalFilename(file.originalname || file.filename);
        const ext = path.extname(cleanName).toLowerCase();
        const plainBuffer = await fs.readFile(file.path);
        const encryptedBuffer = encryptAttachmentBuffer(plainBuffer);
        await fs.writeFile(file.path, encryptedBuffer);

        return {
          originalName: cleanName,
          storedName: file.filename,
          mimeType: file.mimetype || 'application/octet-stream',
          extension: ext.replace(/^\./, '').toUpperCase() || 'FILE',
          sizeBytes: file.size,
        };
      })
    );

    const messageType = files.length > 0 && !trimmedBody ? 'FILE' : 'TEXT';
    const created = await FypMessage.create({
      conversationId: conversation._id,
      universityId: conversation.universityId,
      senderId: sender._id,
      senderRole,
      senderName,
      messageType,
      body: trimmedBody ? encryptChatText(trimmedBody) : '',
      attachments,
    });

    const previewText = trimmedBody
      ? trimmedBody.slice(0, 200)
      : attachments.length === 1
        ? `Sent attachment: ${attachments[0].originalName}`
        : `Sent ${attachments.length} attachments`;

    conversation.lastMessageText = encryptChatText(previewText);
    conversation.lastMessageSenderId = sender._id;
    conversation.lastMessageSenderName = senderName;
    conversation.lastMessageType = messageType;
    conversation.lastMessageAt = created.createdAt;
    await conversation.save();

    await FypChatReadState.findOneAndUpdate(
      { conversationId: conversation._id, userId: sender._id },
      {
        $set: {
          universityId: conversation.universityId,
          lastReadAt: created.createdAt,
          lastReadMessageId: created._id,
        },
      },
      { upsert: true, new: true }
    );

    const senderMap = new Map<string, ParticipantUserDoc>([
      [
        sender._id.toString(),
        {
          _id: sender._id,
          firstName: sender.firstName,
          lastName: sender.lastName,
          email: sender.email,
          identifier: sender.identifier,
          avatarUrl: sender.avatarUrl,
          role: sender.role,
        },
      ],
    ]);

    const serializedMessage = this.serializeMessage(created, senderMap);

    emitToConversation(conversation._id, 'fyp_chat:message', {
      conversationId: conversation._id.toString(),
      message: serializedMessage,
    });

    const baseConversation = await this.buildConversationPayload(conversation);
    if (baseConversation) {
      for (const pid of conversation.participantIds) {
        const pidStr = pid.toString();
        const isSender = pidStr === userId;
        emitToParticipants([pidStr], 'fyp_chat:conversation_updated', {
          conversation: {
            ...baseConversation,
            unreadCount: isSender ? 0 : undefined,
          },
          senderId: userId,
        });
      }
    }

    const msgSnippet = trimmedBody
      ? `${senderName}: ${trimmedBody.slice(0, 90)}`
      : `${senderName} sent an attachment`;
    void NotificationService.notifyUsers({
      universityId: conversation.universityId,
      recipientIds: [conversation.supervisorId],
      actorId: userId,
      type: 'CHAT_MESSAGE',
      title: `New message in ${conversation.title}`,
      message: msgSnippet,
      link: '/teacher/fyp-chats',
      entityType: 'FypConversation',
      entityId: conversation._id.toString(),
    });
    void NotificationService.notifyUsers({
      universityId: conversation.universityId,
      recipientIds: [conversation.teamLeaderId, ...(conversation.studentIds || [])],
      actorId: userId,
      type: 'CHAT_MESSAGE',
      title: `New message in ${conversation.title}`,
      message: msgSnippet,
      link: '/student/fyp-chats',
      entityType: 'FypConversation',
      entityId: conversation._id.toString(),
    });

    return serializedMessage;
  }

  public static async markAsRead(
    conversationId: string,
    userId: string,
    role: string,
    universityId: string,
    lastReadMessageId?: string
  ) {
    const conversation = await this.assertConversationMembership(
      conversationId,
      userId,
      role,
      universityId
    );

    const now = new Date();
    const update: Record<string, unknown> = {
      universityId: conversation.universityId,
      lastReadAt: now,
    };

    if (lastReadMessageId && Types.ObjectId.isValid(lastReadMessageId)) {
      update.lastReadMessageId = new Types.ObjectId(lastReadMessageId);
    }

    await FypChatReadState.findOneAndUpdate(
      { conversationId: conversation._id, userId: new Types.ObjectId(userId) },
      { $set: update },
      { upsert: true, new: true }
    );

    const payload = {
      conversationId: conversation._id.toString(),
      userId,
      lastReadAt: now.toISOString(),
    };

    emitToConversation(conversation._id, 'fyp_chat:read', payload);
    emitToParticipants(conversation.participantIds, 'fyp_chat:read', payload);

    return payload;
  }

  public static async getAttachmentForDownload(
    conversationId: string,
    messageId: string,
    attachmentId: string,
    userId: string,
    role: string,
    universityId: string
  ) {
    const conversation = await this.assertConversationMembership(
      conversationId,
      userId,
      role,
      universityId
    );

    if (!Types.ObjectId.isValid(messageId) || !Types.ObjectId.isValid(attachmentId)) {
      throw new AppError('Invalid attachment identifier', 400, 'INVALID_ID');
    }

    const message = await FypMessage.findOne({
      _id: new Types.ObjectId(messageId),
      conversationId: conversation._id,
    }).lean();

    if (!message) {
      throw new AppError('Message not found', 404, 'MESSAGE_NOT_FOUND');
    }

    const attachment = (message.attachments || []).find(
      (att: any) => (att._id || att.id).toString() === attachmentId
    );

    if (!attachment) {
      throw new AppError('Attachment not found', 404, 'ATTACHMENT_NOT_FOUND');
    }

    const convDir = path.resolve(FYP_CHAT_UPLOAD_ROOT, conversation._id.toString());
    const safeStoredName = path.basename(attachment.storedName);
    const fullPath = path.resolve(convDir, safeStoredName);

    if (!fullPath.startsWith(convDir + path.sep)) {
      throw new AppError('Forbidden attachment path', 403, 'FORBIDDEN');
    }

    let storedBuffer: Buffer;
    try {
      storedBuffer = await fs.readFile(fullPath);
    } catch {
      throw new AppError('Attachment file is missing on server', 404, 'FILE_NOT_FOUND');
    }

    let decryptedBuffer: Buffer;
    try {
      decryptedBuffer = decryptAttachmentBuffer(storedBuffer);
    } catch {
      throw new AppError('Failed to decrypt attachment', 500, 'ATTACHMENT_DECRYPT_FAILED');
    }

    return {
      buffer: decryptedBuffer,
      originalName: sanitizeOriginalFilename(attachment.originalName),
      mimeType: attachment.mimeType,
    };
  }

  // =========================================================================
  // PROPOSAL & WORKSPACE LIFECYCLE HOOKS
  // =========================================================================

  public static async ensureProposalConversation(input: {
    universityId: Types.ObjectId | string;
    submissionGroupId?: string;
    proposalIds: Array<Types.ObjectId | string>;
    title: string;
    supervisorId: Types.ObjectId | string;
    teamLeaderId: Types.ObjectId | string;
    studentIds?: Array<Types.ObjectId | string>;
    status?: FypConversationStatus;
    systemMessage?: string;
  }): Promise<IFypConversation | null> {
    try {
      const uniObjId = new Types.ObjectId(input.universityId.toString());
      const supervisorObjId = new Types.ObjectId(input.supervisorId.toString());
      const teamLeaderObjId = new Types.ObjectId(input.teamLeaderId.toString());
      const proposalObjIds = uniqueObjectIds(input.proposalIds);
      const studentObjIds = uniqueObjectIds([teamLeaderObjId, ...(input.studentIds || [])]);
      const participantObjIds = uniqueObjectIds([supervisorObjId, ...studentObjIds]);

      let existing: IFypConversation | null = null;
      if (input.submissionGroupId) {
        existing = await FypConversation.findOne({
          universityId: uniObjId,
          submissionGroupId: input.submissionGroupId,
        });
      }
      if (!existing && proposalObjIds.length > 0) {
        existing = await FypConversation.findOne({
          universityId: uniObjId,
          proposalIds: { $in: proposalObjIds },
        });
      }

      if (!existing) {
        const created = await FypConversation.create({
          universityId: uniObjId,
          conversationType: 'PROPOSAL',
          submissionGroupId: input.submissionGroupId,
          proposalIds: proposalObjIds,
          title: input.title,
          supervisorId: supervisorObjId,
          teamLeaderId: teamLeaderObjId,
          studentIds: studentObjIds,
          participantIds: participantObjIds,
          status: input.status || 'PROPOSAL_SENT',
        });

        await this.createSystemMessage(
          created,
          input.systemMessage ||
            (proposalObjIds.length > 1
              ? 'Proposal batch submitted to supervisor.'
              : 'Proposal submitted to supervisor.')
        );

        joinUsersToConversation(created.participantIds, created._id);
        const payload = await this.buildConversationPayload(created);
        if (payload) {
          emitToParticipants(created.participantIds, 'fyp_chat:conversation_updated', {
            conversation: payload,
          });
        }
        return created;
      }

      const previousStatus = existing.status;
      const previousParticipantIds = (existing.participantIds || []).map((id) => id.toString());
      existing.proposalIds = proposalObjIds.length > 0 ? proposalObjIds : existing.proposalIds;
      existing.title = input.title || existing.title;
      existing.supervisorId = supervisorObjId;
      existing.teamLeaderId = teamLeaderObjId;
      existing.studentIds = studentObjIds;
      existing.participantIds = participantObjIds;
      if (input.submissionGroupId && !existing.submissionGroupId) {
        existing.submissionGroupId = input.submissionGroupId;
      }

      const targetStatus = input.status || 'PROPOSAL_SENT';
      let postedResubmitMessage = false;
      if (
        existing.conversationType === 'PROPOSAL' &&
        previousStatus === 'REVISION_REQUESTED' &&
        targetStatus === 'PROPOSAL_SENT'
      ) {
        existing.status = 'PROPOSAL_SENT';
        postedResubmitMessage = true;
      } else if (existing.conversationType === 'PROPOSAL') {
        existing.status = targetStatus;
      }

      await existing.save();

      const nextIds = new Set(participantObjIds.map((id) => id.toString()));
      const removedIds = previousParticipantIds.filter((id) => !nextIds.has(id));
      if (removedIds.length > 0) {
        evictUsersFromConversation(removedIds, existing._id);
      }

      if (postedResubmitMessage) {
        await this.createSystemMessage(
          existing,
          input.systemMessage || 'Updated proposal resubmitted to supervisor.'
        );
      }

      joinUsersToConversation(existing.participantIds, existing._id);
      const payload = await this.buildConversationPayload(existing);
      if (payload) {
        emitToParticipants(existing.participantIds, 'fyp_chat:conversation_updated', {
          conversation: payload,
        });
      }

      return existing;
    } catch (error) {
      logger.error('[FypChatService] ensureProposalConversation failed', { error });
      return null;
    }
  }

  public static async markRevisionRequested(input: {
    universityId: Types.ObjectId | string;
    submissionGroupId?: string;
    proposalIds: Array<Types.ObjectId | string>;
    title: string;
    supervisorId: Types.ObjectId | string;
    teamLeaderId: Types.ObjectId | string;
    studentIds?: Array<Types.ObjectId | string>;
    systemMessage?: string;
  }): Promise<void> {
    try {
      const conv = await this.ensureProposalConversation({
        ...input,
        status: 'REVISION_REQUESTED',
      });
      if (!conv) return;

      if (conv.status !== 'REVISION_REQUESTED' && conv.conversationType === 'PROPOSAL') {
        conv.status = 'REVISION_REQUESTED';
        await conv.save();
      }

      await this.createSystemMessage(
        conv,
        input.systemMessage || 'Supervisor requested revisions on the proposal.'
      );

      const payload = await this.buildConversationPayload(conv);
      if (payload) {
        emitToParticipants(conv.participantIds, 'fyp_chat:conversation_updated', {
          conversation: payload,
        });
      }
    } catch (error) {
      logger.error('[FypChatService] markRevisionRequested failed', { error });
    }
  }

  public static async convertProposalToProjectConversation(input: {
    universityId: Types.ObjectId | string;
    submissionGroupId?: string;
    proposalId: Types.ObjectId | string;
    projectId: Types.ObjectId | string;
    title: string;
    supervisorId: Types.ObjectId | string;
    teamLeaderId: Types.ObjectId | string;
    studentIds?: Array<Types.ObjectId | string>;
  }): Promise<IFypConversation | null> {
    try {
      const uniObjId = new Types.ObjectId(input.universityId.toString());
      const proposalObjId = new Types.ObjectId(input.proposalId.toString());
      const projectObjId = new Types.ObjectId(input.projectId.toString());
      const supervisorObjId = new Types.ObjectId(input.supervisorId.toString());
      const teamLeaderObjId = new Types.ObjectId(input.teamLeaderId.toString());
      const studentObjIds = uniqueObjectIds([teamLeaderObjId, ...(input.studentIds || [])]);
      const participantObjIds = uniqueObjectIds([supervisorObjId, ...studentObjIds]);

      let existing = await FypConversation.findOne({
        universityId: uniObjId,
        projectId: projectObjId,
      });

      if (!existing && input.submissionGroupId) {
        existing = await FypConversation.findOne({
          universityId: uniObjId,
          submissionGroupId: input.submissionGroupId,
        });
      }

      if (!existing) {
        existing = await FypConversation.findOne({
          universityId: uniObjId,
          proposalIds: proposalObjId,
        });
      }

      if (!existing) {
        existing = await FypConversation.create({
          universityId: uniObjId,
          conversationType: 'PROJECT',
          submissionGroupId: input.submissionGroupId,
          proposalIds: [proposalObjId],
          projectId: projectObjId,
          title: input.title,
          supervisorId: supervisorObjId,
          teamLeaderId: teamLeaderObjId,
          studentIds: studentObjIds,
          participantIds: participantObjIds,
          status: 'ACTIVE_PROJECT',
        });
      } else {
        const alreadyProject = existing.conversationType === 'PROJECT' && existing.projectId?.equals(projectObjId);
        const previousParticipantIds = (existing.participantIds || []).map((id) => id.toString());
        existing.conversationType = 'PROJECT';
        existing.status = 'ACTIVE_PROJECT';
        existing.projectId = projectObjId;
        existing.proposalIds = [proposalObjId];
        existing.title = input.title || existing.title;
        existing.supervisorId = supervisorObjId;
        existing.teamLeaderId = teamLeaderObjId;
        existing.studentIds = studentObjIds;
        existing.participantIds = participantObjIds;
        await existing.save();

        const nextIds = new Set(participantObjIds.map((id) => id.toString()));
        const removedIds = previousParticipantIds.filter((id) => !nextIds.has(id));
        if (removedIds.length > 0) {
          evictUsersFromConversation(removedIds, existing._id);
        }

        joinUsersToConversation(existing.participantIds, existing._id);
        if (alreadyProject) {
          const payload = await this.buildConversationPayload(existing);
          if (payload) {
            emitToParticipants(existing.participantIds, 'fyp_chat:conversation_updated', {
              conversation: payload,
            });
          }
          return existing;
        }
      }

      await this.createSystemMessage(
        existing,
        'Proposal accepted — Project group chat is now active.'
      );

      joinUsersToConversation(existing.participantIds, existing._id);
      const payload = await this.buildConversationPayload(existing);
      if (payload) {
        emitToParticipants(existing.participantIds, 'fyp_chat:conversation_updated', {
          conversation: payload,
        });
      }

      return existing;
    } catch (error) {
      logger.error('[FypChatService] convertProposalToProjectConversation failed', { error });
      return null;
    }
  }

  public static async syncWorkspaceCompletionStatus(input: {
    universityId: Types.ObjectId | string;
    projectId?: Types.ObjectId | string;
    proposalId?: Types.ObjectId | string;
    isCompleted: boolean;
  }): Promise<void> {
    try {
      const uniObjId = new Types.ObjectId(input.universityId.toString());
      const filter: Record<string, unknown> = { universityId: uniObjId };

      if (input.projectId) {
        filter.projectId = new Types.ObjectId(input.projectId.toString());
      } else if (input.proposalId) {
        filter.proposalIds = new Types.ObjectId(input.proposalId.toString());
      } else {
        return;
      }

      const conv = await FypConversation.findOne(filter);
      if (!conv) return;

      const targetStatus: FypConversationStatus = input.isCompleted
        ? 'COMPLETED'
        : 'ACTIVE_PROJECT';

      if (conv.status === targetStatus) return;

      conv.status = targetStatus;
      await conv.save();

      await this.createSystemMessage(
        conv,
        input.isCompleted
          ? 'Project marked as completed. This chat is now read-only.'
          : 'Project reopened. Group chat is active again.'
      );

      const payload = await this.buildConversationPayload(conv);
      if (payload) {
        emitToParticipants(conv.participantIds, 'fyp_chat:conversation_updated', {
          conversation: payload,
        });
      }
    } catch (error) {
      logger.error('[FypChatService] syncWorkspaceCompletionStatus failed', { error });
    }
  }

  public static async syncProposalConversationMetadata(input: {
    universityId: Types.ObjectId | string;
    submissionGroupId?: string;
    proposalId: Types.ObjectId | string;
    title: string;
    activeProposalIds: Array<Types.ObjectId | string>;
    status?: FypConversationStatus;
  }): Promise<void> {
    try {
      const uniObjId = new Types.ObjectId(input.universityId.toString());
      const filter: Record<string, unknown> = {
        universityId: uniObjId,
        conversationType: 'PROPOSAL',
      };
      if (input.submissionGroupId) {
        filter.submissionGroupId = input.submissionGroupId;
      } else {
        filter.proposalIds = new Types.ObjectId(input.proposalId.toString());
      }

      const conv = await FypConversation.findOne(filter);
      if (!conv) return;

      conv.title = input.title;
      conv.proposalIds = uniqueObjectIds(input.activeProposalIds);
      if (input.status) {
        conv.status = input.status;
      }
      await conv.save();

      const payload = await this.buildConversationPayload(conv);
      if (payload) {
        emitToParticipants(conv.participantIds, 'fyp_chat:conversation_updated', {
          conversation: payload,
        });
      }
    } catch (error) {
      logger.error('[FypChatService] syncProposalConversationMetadata failed', { error });
    }
  }

  public static async deleteProposalConversation(input: {
    universityId: Types.ObjectId | string;
    submissionGroupId?: string;
    proposalIds?: Array<Types.ObjectId | string>;
  }): Promise<void> {
    try {
      const uniObjId = new Types.ObjectId(input.universityId.toString());
      const orConditions: Record<string, unknown>[] = [];
      if (input.submissionGroupId) {
        orConditions.push({ submissionGroupId: input.submissionGroupId });
      }
      const pObjIds = uniqueObjectIds(input.proposalIds || []);
      if (pObjIds.length > 0) {
        orConditions.push({ proposalIds: { $in: pObjIds } });
      }

      if (orConditions.length === 0) return;

      const conversations = await FypConversation.find({
        universityId: uniObjId,
        conversationType: 'PROPOSAL',
        $or: orConditions,
      });

      for (const conv of conversations) {
        const convDir = path.resolve(FYP_CHAT_UPLOAD_ROOT, conv._id.toString());
        await fs.rm(convDir, { recursive: true, force: true }).catch(() => {});

        await Promise.all([
          FypMessage.deleteMany({ conversationId: conv._id }),
          FypChatReadState.deleteMany({ conversationId: conv._id }),
          FypConversation.deleteOne({ _id: conv._id }),
        ]);

        emitToParticipants(conv.participantIds, 'fyp_chat:conversation_deleted', {
          conversationId: conv._id.toString(),
        });
        evictUsersFromConversation(conv.participantIds, conv._id);
      }
    } catch (error) {
      logger.error('[FypChatService] deleteProposalConversation failed', { error });
    }
  }
}
