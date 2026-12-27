export type SystemLogCategory =
  | 'SECURITY'
  | 'AUTH'
  | 'SUPPORT'
  | 'PROFILE'
  | 'SYSTEM'
  | 'FORUM_MODERATION';
export type SystemLogStatus = 'SUCCESS' | 'FAILED' | 'WARNING' | 'INFO';
export type SystemLogSource = 'AI' | 'ADMIN' | null;

export interface SystemLogUserRef {
  id: string;
  name: string;
  email: string;
  rollNo?: string;
  role?: string;
}

export interface SystemLogItem {
  id: string;
  action: string;
  category: SystemLogCategory;
  actor: SystemLogUserRef | null;
  targetUser: SystemLogUserRef | null;
  postId?: string | null;
  source?: SystemLogSource;
  reason?: string;
  email: string;
  rollNo: string;
  status: SystemLogStatus;
  message: string;
  ipAddress: string;
  createdAt: string;
}

export interface SystemLogListResponse {
  logs: SystemLogItem[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
