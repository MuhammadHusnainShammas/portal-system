import { UserRole } from './auth.js';

export type FypConversationType = 'PROPOSAL' | 'PROJECT';

export type FypConversationStatus =
  | 'PROPOSAL_SENT'
  | 'REVISION_REQUESTED'
  | 'ACTIVE_PROJECT'
  | 'COMPLETED';

export type FypMessageSenderRole = 'STUDENT' | 'TEACHER' | 'SYSTEM';
export type FypMessageType = 'TEXT' | 'FILE' | 'SYSTEM';

export type TeacherConversationFilter = 'ALL' | 'PROJECTS' | 'PROPOSALS';

export interface FypChatParticipant {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  identifier: string;
  avatarUrl: string;
  role: UserRole | '';
  departmentName: string;
  initials: string;
}

export interface FypChatReadReceipt {
  userId: string;
  lastReadAt: string;
}

export interface FypConversation {
  id: string;
  conversationType: FypConversationType;
  status: FypConversationStatus;
  submissionGroupId: string | null;
  proposalIds: string[];
  projectId: string | null;
  title: string;
  supervisor: FypChatParticipant | null;
  teamLeader: FypChatParticipant | null;
  students: FypChatParticipant[];
  participants: FypChatParticipant[];
  memberCount: number;
  lastMessageText: string | null;
  lastMessageSenderId: string | null;
  lastMessageSenderName: string | null;
  lastMessageType: FypMessageType | null;
  lastMessageAt: string | null;
  unreadCount: number;
  participantReadStates: FypChatReadReceipt[];
  isReadOnly: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FypMessageAttachment {
  id: string;
  originalName: string;
  mimeType: string;
  extension: string;
  sizeBytes: number;
  downloadUrl: string;
}

export interface FypMessage {
  id: string;
  conversationId: string;
  senderId: string | null;
  senderRole: FypMessageSenderRole;
  senderName: string;
  senderInitials: string;
  senderAvatarUrl: string | null;
  messageType: FypMessageType;
  body: string;
  attachments: FypMessageAttachment[];
  createdAt: string;
}

export interface FypMessagesPage {
  conversationId: string;
  messages: FypMessage[];
  hasMore: boolean;
  nextCursor: string | null;
  participantReadStates: FypChatReadReceipt[];
}
