import { apiClient } from './apiClient.js';
import { ApiResponse } from '../types/index.js';
import { ForumCategory, ForumFlair } from '../types/forum.js';
import { User } from '../types/auth.js';

export interface StudentProfilePostItem {
  id: string;
  title: string;
  category: ForumCategory;
  flair: ForumFlair;
  score: number;
  replyCount: number;
  createdAt: string;
}

export interface PublicStudentProfile {
  id: string;
  firstName: string;
  lastName: string;
  name: string;
  rollNo: string;
  department: string;
  program: string;
  semester: string;
  email: string;
  avatarUrl: string;
  phone: string;
  bio: string;
  skills: string[];
  socialLinks: {
    github?: string;
    linkedin?: string;
    portfolio?: string;
  };
  isProfilePublic: boolean;
  hideNameInForum: boolean;
  isOwnProfile: boolean;
  isBlockedByViewer?: boolean;
  forumPosts: StudentProfilePostItem[];
}

export const studentService = {
  getStudentProfile: async (studentId: string): Promise<PublicStudentProfile> => {
    const res = await apiClient.get<ApiResponse<{ profile: PublicStudentProfile }>>(
      `/students/${studentId}/profile`
    );
    return res.data.data!.profile;
  },

  updateMyStudentProfile: async (payload: {
    firstName?: string;
    lastName?: string;
    rollNo?: string;
    bio?: string;
    skills?: string[];
    avatarUrl?: string;
    phone?: string;
    departmentName?: string;
    programName?: string;
    semesterLabel?: string;
    isProfilePublic?: boolean;
    hideNameInForum?: boolean;
    socialLinks?: {
      github?: string;
      linkedin?: string;
      portfolio?: string;
    };
  }): Promise<User> => {
    const res = await apiClient.patch<ApiResponse<{ user: User }>>(
      '/students/profile',
      payload
    );
    return res.data.data!.user;
  },
};

export const getStudentProfilePath = (
  viewerRole: string | undefined,
  studentId: string,
  viewerUserId?: string
): string => {
  if (viewerRole === 'TEACHER') return `/teacher/students/${studentId}`;
  if (viewerUserId && viewerUserId === studentId && viewerRole === 'STUDENT') {
    return '/student/profile';
  }
  return `/students/${studentId}`;
};
