import {
  BookCheck,
  BookOpen,
  Bot,
  BrainCircuit,
  Calendar,
  CalendarRange,
  FileText,
  FlaskConical,
  FolderGit2,
  GraduationCap,
  LayoutDashboard,
  LifeBuoy,
  LucideIcon,
  MessageSquare,
  MessagesSquare,
  ScrollText,
  Settings,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  UserCog,
  Users,
} from 'lucide-react';
import { UserRole } from '../types/auth.js';

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
}

export const navigation: Record<UserRole, NavItem[]> = {
  STUDENT: [
    { label: 'Dashboard', path: '/student/dashboard', icon: LayoutDashboard },
    { label: 'Teachers', path: '/student/teachers', icon: Users },
    { label: 'Proposals', path: '/student/proposals', icon: FileText },
    { label: 'FYP Chats', path: '/student/fyp-chats', icon: MessageSquare },
    { label: 'Project', path: '/student/project', icon: FolderGit2 },
    { label: 'CGPA Tracking', path: '/student/cgpa-tracking', icon: TrendingUp },
    { label: 'Academic Programs', path: '/student/academic-programs', icon: BookOpen },
    { label: 'Forum', path: '/student/forum', icon: MessagesSquare },
    { label: 'Todo Calendar', path: '/student/todo-calendar', icon: Calendar },
    { label: 'Chatbot', path: '/student/chatbot', icon: Bot },
    { label: 'Support', path: '/student/support', icon: LifeBuoy },
    { label: 'Settings', path: '/student/settings', icon: Settings },
  ],
  TEACHER: [
    { label: 'Dashboard', path: '/teacher/dashboard', icon: LayoutDashboard },
    { label: 'Update Profile', path: '/teacher/profile', icon: UserCog },
    { label: 'Research', path: '/teacher/research', icon: FlaskConical },
    { label: 'Supervisor Intake', path: '/teacher/supervisor-intake', icon: Users },
    { label: 'Proposals', path: '/teacher/proposals', icon: FileText },
    { label: 'FYP Chats', path: '/teacher/fyp-chats', icon: MessageSquare },
    { label: 'Projects', path: '/teacher/projects', icon: FolderGit2 },
    { label: 'Academic Programs', path: '/teacher/academic-programs', icon: BookOpen },
    { label: 'Schedule', path: '/teacher/schedule', icon: Calendar },
    { label: 'Chatbot', path: '/teacher/chatbot', icon: Bot },
    { label: 'Settings', path: '/teacher/settings', icon: Settings },
  ],
  ADMIN: [
    { label: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'User Approvals', path: '/admin/user-approvals', icon: UserCheck },
    { label: 'Semesters', path: '/admin/semesters', icon: CalendarRange },
    { label: 'Faculties', path: '/admin/faculties', icon: Users },
    { label: 'Verify Publications', path: '/admin/verify-publications', icon: BookCheck },
    { label: 'Supervisors', path: '/admin/supervisors', icon: ShieldCheck },
    { label: 'FYP Proposal', path: '/admin/fyp-proposal', icon: BrainCircuit },
    { label: 'Academic Programs', path: '/admin/academic-programs', icon: BookOpen },
    { label: 'Students', path: '/admin/students', icon: GraduationCap },
    { label: 'Forum', path: '/admin/forum', icon: MessagesSquare },
    { label: 'Support Tickets', path: '/admin/support-tickets', icon: MessageSquare },
    { label: 'Todo Calendar', path: '/admin/todo-calendar', icon: Calendar },
    { label: 'Chatbot', path: '/admin/chatbot', icon: Bot },
    { label: 'Alumni Network', path: '/admin/alumni-network', icon: Users },
    { label: 'Logs', path: '/admin/logs', icon: ScrollText },
    { label: 'Settings', path: '/admin/settings', icon: Settings },
  ],
};
