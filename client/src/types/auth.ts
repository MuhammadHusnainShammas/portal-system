export type UserRole = 'ADMIN' | 'TEACHER' | 'STUDENT';
export type AccountStatus = 'ACTIVE' | 'PENDING' | 'SUSPENDED' | 'GRADUATED';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  universityId: string;
  identifier?: string;
  avatarUrl?: string;
  phone?: string;
  bio?: string;
  departmentName?: string;
  programName?: string;
  semesterLabel?: string;
  currentSemester?: number | null;
  startingYear?: number;
  skills?: string[];
  isProfilePublic?: boolean;
  socialLinks?: {
    github?: string;
    linkedin?: string;
    portfolio?: string;
  };
  status: AccountStatus;
  isApproved?: boolean;
  hideNameInForum?: boolean;
  profileCompleted?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface UniversityOption {
  _id: string;
  id?: string;
  name: string;
  code: string;
  domain: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface PublicDepartmentOption {
  id: string;
  name: string;
  code: string;
}

export interface RegisterPayload {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  role: 'STUDENT' | 'TEACHER';
  startingYear: number;
  department: string;
  currentSemester?: number;
  rollNumber?: string;
  universityId?: string;
  identifier?: string;
}

export interface AuthResponseData {
  user: User;
  accessToken: string;
}

export interface RegisterResponseData {
  user: User;
  message?: string;
}
