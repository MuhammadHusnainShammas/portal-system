import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  Home, 
  Users, 
  BrainCircuit, 
  BookOpen, 
  ShieldCheck,
  Calendar,
  UserCheck,
  Layers,
  GraduationCap,
  FileText,
  FolderGit2,
  LifeBuoy,
  MessageSquare,
  TrendingUp,
  LogIn,
  UserPlus
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { cn } from '../../utils/cn.js';
import { Badge } from '../ui/badge.js';
import { RiphahLogo } from '../common/RiphahLogo.js';

interface NavItem {
  name: string;
  href: string;
  icon: React.ElementType;
  badge?: string;
}

interface NavSection {
  title?: string;
  items: NavItem[];
}

export const Sidebar: React.FC = () => {
  const { isSidebarOpen } = useAppStore();
  const { user, isAuthenticated } = useAuthStore();

  const sections: NavSection[] = [
    {
      items: [
        { name: 'System Overview', href: '/', icon: Home, badge: 'Overview' },
      ],
    },
  ];

  // Strictly Role-Based Navigation: Unauthorized roles never see these sections or links
  if (isAuthenticated && user?.role === 'STUDENT') {
    sections.push({
      title: 'Student Portal',
      items: [
        { name: 'Dashboard', href: '/student/dashboard', icon: UserCheck },
        { name: 'Teachers', href: '/student/teachers', icon: Users },
        { name: 'Proposals', href: '/student/proposals', icon: FileText },
        { name: 'Project', href: '/student/project', icon: FolderGit2 },
        { name: 'CGPA Tracking', href: '/student/cgpa-tracking', icon: TrendingUp },
        { name: 'Courses', href: '/student/courses', icon: BookOpen },
        { name: 'Forum', href: '/student/forum', icon: MessageSquare },
        { name: 'Todo Calendar', href: '/student/todo-calendar', icon: Calendar },
        { name: 'Chatbot', href: '/student/chatbot', icon: LifeBuoy },
      ],
    });
  } else if (isAuthenticated && user?.role === 'TEACHER') {
    sections.push({
      title: 'Faculty Portal',
      items: [
        { name: 'Dashboard', href: '/teacher/dashboard', icon: UserCheck },
        { name: 'Update Profile', href: '/teacher/profile', icon: GraduationCap },
        { name: 'Research', href: '/teacher/research', icon: BrainCircuit },
        { name: 'Supervisor Intake', href: '/teacher/supervisor-intake', icon: Users },
        { name: 'Proposals', href: '/teacher/proposals', icon: BrainCircuit },
        { name: 'Projects', href: '/teacher/projects', icon: FolderGit2 },
        { name: 'Schedule', href: '/teacher/schedule', icon: Calendar },
        { name: 'Chatbot', href: '/teacher/chatbot', icon: LifeBuoy },
      ],
    });
  } else if (isAuthenticated && user?.role === 'ADMIN') {
    sections.push({
      title: 'Administration',
      items: [
        { name: 'Dashboard', href: '/admin/dashboard', icon: ShieldCheck },
        { name: 'User Approvals', href: '/admin/user-approvals', icon: UserCheck },
        { name: 'Academics', href: '/admin/academics', icon: Layers },
        { name: 'Semesters', href: '/admin/semesters', icon: Calendar },
        { name: 'Faculties', href: '/admin/faculties', icon: Users },
        { name: 'Verify Publications', href: '/admin/verify-publications', icon: BookOpen },
        { name: 'Supervisors', href: '/admin/supervisors', icon: ShieldCheck },
        { name: 'FYP Proposal', href: '/admin/fyp-proposal', icon: BrainCircuit },
        { name: 'Courses', href: '/admin/courses', icon: BookOpen },
        { name: 'Support Ticket', href: '/admin/support-tickets', icon: MessageSquare },
        { name: 'Todo Calendar', href: '/admin/todo-calendar', icon: Calendar },
        { name: 'Chatbot', href: '/admin/chatbot', icon: LifeBuoy },
        { name: 'Alumni Network', href: '/admin/alumni-network', icon: GraduationCap },
      ],
    });
  } else {
    // Unauthenticated / Guest state: Public access only
    sections.push({
      title: 'Access Portal',
      items: [
        { name: 'Sign In', href: '/login', icon: LogIn },
        { name: 'Register Account', href: '/register', icon: UserPlus },
      ],
    });
  }

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-30 flex flex-col border-r border-slate-200 bg-white transition-all duration-300 ease-in-out md:static dark:border-slate-800 dark:bg-slate-900',
        isSidebarOpen ? 'w-64' : 'w-20'
      )}
    >
      <div className="flex h-16 items-center px-3 border-b border-slate-100 dark:border-slate-800">
        {isSidebarOpen ? (
          <div className="w-full overflow-hidden">
            <RiphahLogo variant="horizontal" size="sm" />
          </div>
        ) : (
          <div className="mx-auto">
            <RiphahLogo variant="icon" size="sm" />
          </div>
        )}
      </div>

      <nav className="flex-1 space-y-4 p-3 overflow-y-auto">
        {sections.map((section, sIdx) => (
          <div key={section.title || `section-${sIdx}`} className="space-y-1">
            {section.title && (
              isSidebarOpen ? (
                <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {section.title}
                </div>
              ) : (
                <div className="my-2 border-t border-slate-100 dark:border-slate-800" />
              )
            )}
            {section.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.href + item.name}
                  to={item.href}
                  end={item.href === '/'}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all group',
                      isActive
                        ? 'bg-sky-50 text-sky-700 font-semibold dark:bg-sky-950/60 dark:text-sky-300'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                    )
                  }
                >
                  <Icon className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400 transition-colors group-hover:scale-105" />
                  {isSidebarOpen && (
                    <div className="flex flex-1 items-center justify-between overflow-hidden">
                      <span className="truncate">{item.name}</span>
                      {item.badge && (
                        <Badge
                          variant="default"
                          className="text-[9px] py-0 px-1.5 font-normal bg-sky-100 text-sky-800 border-none dark:bg-sky-950 dark:text-sky-300"
                        >
                          {item.badge}
                        </Badge>
                      )}
                    </div>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      {isSidebarOpen && (
        <div className="p-3 border-t border-slate-100 text-xs text-slate-500 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-700 dark:text-slate-200">Role Status</span>
            <Badge 
              variant={
                !isAuthenticated 
                  ? 'outline' 
                  : user?.role === 'ADMIN' 
                  ? 'destructive' 
                  : user?.role === 'TEACHER' 
                  ? 'success' 
                  : 'default'
              } 
              className="text-[10px] font-semibold"
            >
              {isAuthenticated && user ? user.role : 'GUEST'}
            </Badge>
          </div>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
            Strict RBAC Active
          </p>
        </div>
      )}
    </aside>
  );
};
