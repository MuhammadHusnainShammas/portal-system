export enum UserRole {
  ADMIN = 'ADMIN',
  TEACHER = 'TEACHER',
  STUDENT = 'STUDENT',
}

export enum AccountStatus {
  ACTIVE = 'ACTIVE',
  PENDING = 'PENDING',
  SUSPENDED = 'SUSPENDED',
  GRADUATED = 'GRADUATED',
}

export const ALLOWED_PUBLIC_REGISTRATION_ROLES = [
  UserRole.STUDENT,
  UserRole.TEACHER,
] as const;

export type PublicRegistrationRole = typeof ALLOWED_PUBLIC_REGISTRATION_ROLES[number];

export type RoleRoutePrefix = 'student' | 'teacher' | 'admin';

export const getRoleRoutePrefix = (role?: string): RoleRoutePrefix => {
  if (role === UserRole.TEACHER) return 'teacher';
  if (role === UserRole.ADMIN) return 'admin';
  return 'student';
};

export const buildRoleRoute = (role: string | undefined, subPath: string): string => {
  const prefix = getRoleRoutePrefix(role);
  const cleanSubPath = subPath.replace(/^\/+/, '');
  return cleanSubPath ? `/${prefix}/${cleanSubPath}` : `/${prefix}`;
};
