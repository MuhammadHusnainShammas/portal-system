import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bell, Calendar, CheckCircle2, ChevronDown, LogOut, Menu, Moon, Sun, User, UserCog, Users } from 'lucide-react';
import { navigation } from '../../config/navigation.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useThemeStore } from '../../store/themeStore.js';
import { authService } from '../../services/authService.js';
import { proposalService } from '../../services/proposalService.js';
import { socketClient } from '../../services/socketClient.js';

const getActiveRouteTitle = (pathname: string, role?: 'ADMIN' | 'TEACHER' | 'STUDENT'): string => {
  const roleItems = role ? navigation[role] : [];
  const allItems = [...roleItems, ...Object.values(navigation).flat()];

  // 1. Dynamic sub-route titles
  if (pathname === '/admin/logs') {
    return 'System Logs';
  }
  if (pathname === '/student/support/new') {
    return 'Open Support Ticket';
  }
  if (pathname === '/student/support') {
    return 'Support';
  }
  if (pathname === '/admin/students') {
    return 'Students';
  }
  if (/^\/admin\/students\/[^/]+\/edit$/.test(pathname)) {
    return 'Edit Student Profile';
  }
  if (pathname === '/student/profile/edit') {
    return 'Update Profile';
  }
  if (pathname === '/student/profile' || pathname === '/teacher/profile') {
    return 'My Profile';
  }
  if (pathname.startsWith('/students/') || pathname.startsWith('/teacher/students/')) {
    return 'Student Profile';
  }
  if (pathname === '/admin/milestones') {
    return 'FYP Milestones';
  }
  if (pathname === '/student/project') {
    return 'Project Workspace';
  }
  if (pathname === '/student/fyp-chats' || pathname === '/teacher/fyp-chats') {
    return 'FYP Chats';
  }
  if (pathname === '/teacher/projects') {
    return 'Supervised Projects';
  }
  if (pathname.startsWith('/teacher/projects/')) {
    return 'Supervised Projects';
  }
  if (pathname.endsWith('/forum/new')) {
    return 'Create Post';
  }
  if (/^\/(student|teacher|admin)\/forum\/[^/]+\/edit$/.test(pathname)) {
    return 'Edit Post';
  }
  if (/^\/(student|teacher|admin)\/forum(\/|$)/.test(pathname)) {
    return 'Forum';
  }
  if (pathname === '/teacher/proposals') {
    return 'FYP Proposals';
  }
  if (pathname.startsWith('/teacher/proposals/')) {
    return 'Proposal Review';
  }
  if (pathname === '/student/proposals/new') {
    return 'New Proposal';
  }
  if (pathname.startsWith('/student/proposals/') && pathname.endsWith('/edit')) {
    return 'Edit Proposal';
  }
  if (/^\/student\/proposals\/[^/]+$/.test(pathname)) {
    return 'Proposal Details';
  }
  if (pathname.startsWith('/student/teachers/')) {
    return 'Teacher Profile';
  }
  if (/^\/(student|teacher|admin)\/academic-programs\/[^/]+$/.test(pathname)) {
    return 'Scheme of Studies';
  }
  if (/^\/(student|teacher|admin)\/academic-programs\/?$/.test(pathname)) {
    return 'Academic Programs';
  }
  if (pathname.startsWith('/student/courses/')) {
    return 'Course Viewer';
  }

  // 2. Exact match against role navigation config
  const exact = allItems.find((item) => item.path === pathname);
  if (exact) return exact.label;

  const prefixMatch = allItems.find(
    (item) => item.path !== '/' && pathname.startsWith(`${item.path}/`)
  );
  if (prefixMatch) return prefixMatch.label;

  return 'Dashboard';
};

interface HeaderProps {
  onOpenMobileMenu?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenMobileMenu }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, clearAuth } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const isStudent = user?.role === 'STUDENT';

  const { data: myProposals = [] } = useQuery({
    queryKey: ['myProposals'],
    queryFn: () => proposalService.getMyProposals(),
    enabled: Boolean(isStudent),
    refetchInterval: isStudent ? 15000 : false,
  });

  const { data: myTeamInvites = [] } = useQuery({
    queryKey: ['myTeamInvites'],
    queryFn: () => proposalService.getMyTeamInvites(),
    enabled: Boolean(isStudent),
    refetchInterval: isStudent ? 15000 : false,
  });

  const studentNotifications = useMemo(() => {
    if (!isStudent || !user?.id) return [];
    const items: Array<{ id: string; kind: 'ready' | 'invite'; title: string; subtitle: string }> =
      [];

    myProposals.forEach((p) => {
      const ownerId = p.studentId?.id || p.studentId?._id;
      const invites = p.invitedStudents || [];
      if (
        p.status === 'AWAITING_TEAM_APPROVAL' &&
        ownerId === user.id &&
        invites.length > 0 &&
        invites.every((i) => i.status === 'ACCEPTED')
      ) {
        items.push({
          id: `ready-${p.id}`,
          kind: 'ready',
          title: 'All teammates have accepted!',
          subtitle: `You can now send "${p.title}" to the supervisor.`,
        });
      }
    });

    myTeamInvites.forEach((inv) => {
      const mine = (inv.invitedStudents || []).find(
        (entry) => (entry.studentId?.id || entry.studentId?._id) === user.id
      );
      if (mine?.status === 'PENDING') {
        items.push({
          id: `invite-${inv.id}`,
          kind: 'invite',
          title: 'Pending FYP Team Invitation',
          subtitle: `${inv.studentId?.firstName || 'A classmate'} invited you to join "${inv.title}".`,
        });
      }
    });

    return items;
  }, [isStudent, user?.id, myProposals, myTeamInvites]);

  const pageTitle = useMemo(
    () => getActiveRouteTitle(location.pathname, user?.role),
    [location.pathname, user?.role]
  );

  const initials = `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}`.toUpperCase();
  const hasAvatarUrl = Boolean(user?.avatarUrl && !avatarLoadError);

  useEffect(() => {
    setAvatarLoadError(false);
  }, [user?.avatarUrl]);
  const profilePath =
    user?.role === 'STUDENT'
      ? '/student/profile'
      : user?.role === 'TEACHER'
        ? '/teacher/profile'
        : '/admin/settings';
  const updateProfilePath =
    user?.role === 'STUDENT'
      ? '/student/profile/edit'
      : user?.role === 'TEACHER'
        ? '/teacher/profile'
        : '/admin/settings';
  const schedulePath =
    user?.role === 'TEACHER'
      ? '/teacher/schedule'
      : user?.role === 'ADMIN'
        ? '/admin/todo-calendar'
        : '/student/todo-calendar';

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    try {
      await authService.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      socketClient.disconnect();
      clearAuth();
      navigate('/login');
    }
  };

  return (
    <header className="sticky top-0 z-20 flex h-16.5 items-center justify-between border-b-2 border-border bg-card px-4 sm:px-8 print:hidden">
      {/* Left: Mobile Menu Button + Dynamic Active Page Title */}
      <div className="flex items-center gap-3 min-w-0">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="flex lg:hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-bg text-heading transition-colors hover:bg-border cursor-pointer"
          >
            <Menu className="h-4 w-4" />
          </button>
        )}
        <h1 className="truncate text-lg sm:text-xl font-bold tracking-tight text-heading">
          {pageTitle}
        </h1>
      </div>

      {/* Right: Controls, Notifications & User Profile */}
      <div className="flex items-center gap-3 sm:gap-4 shrink-0">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          title={`Theme: ${theme.toUpperCase()}`}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-bg text-text transition-colors hover:bg-border hover:text-heading cursor-pointer"
        >
          {theme === 'light' ? (
            <Sun className="h-4 w-4 text-pending" />
          ) : (
            <Moon className="h-4 w-4 text-main" />
          )}
        </button>

        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Notifications & Academic Deadlines"
            title="Notifications & Academic Deadlines"
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-bg text-text transition-colors hover:bg-border hover:text-heading cursor-pointer"
          >
            <Bell className="h-4 w-4" />
            {studentNotifications.length > 0 ? (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-main px-1 text-[10px] font-bold text-white">
                {studentNotifications.length}
              </span>
            ) : (
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-pending" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-xl border border-border bg-card p-3 shadow-xl z-40">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <p className="text-xs font-bold text-heading">Notifications</p>
                <Link
                  to={schedulePath}
                  onClick={() => setNotifOpen(false)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-main hover:underline"
                >
                  <Calendar className="h-3 w-3" />
                  Todo Calendar
                </Link>
              </div>

              {studentNotifications.length === 0 ? (
                <p className="py-4 text-center text-xs text-text">
                  No unread proposal or team notifications.
                </p>
              ) : (
                <div className="mt-2 max-h-64 space-y-2 overflow-y-auto">
                  {studentNotifications.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/student/proposals');
                      }}
                      className="flex w-full items-start gap-2.5 rounded-lg border border-border bg-bg/50 p-2.5 text-left transition-colors hover:bg-bg cursor-pointer"
                    >
                      {item.kind === 'ready' ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                      ) : (
                        <Users className="mt-0.5 h-4 w-4 shrink-0 text-main" />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-heading">{item.title}</p>
                        <p className="mt-0.5 text-[11px] text-text leading-snug">
                          {item.subtitle}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {user && (
          <div ref={profileMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setProfileMenuOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={profileMenuOpen}
              aria-label="Open account menu"
              className="flex items-center gap-2.5 rounded-xl border border-transparent py-1 pl-1.5 pr-2 transition-colors hover:border-border hover:bg-bg cursor-pointer"
            >
              {hasAvatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={`${user.firstName} ${user.lastName}`}
                  onError={() => setAvatarLoadError(true)}
                  className="h-9 w-9 rounded-full border border-border object-cover"
                />
              ) : initials ? (
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-main text-xs font-bold text-white shadow-xs">
                  {initials}
                </div>
              ) : (
                <img
                  src="/images/riphah-logo.png"
                  alt="User Profile"
                  className="h-9 w-9 rounded-full border border-border bg-white object-contain p-0.5 dark:border-white/15 dark:bg-zinc-200/90 dark:brightness-90 dark:contrast-110"
                />
              )}

              <div className="hidden sm:flex flex-col text-left leading-tight">
                <span className="text-xs font-semibold text-heading">
                  {user.firstName} {user.lastName}
                </span>
                <span className="text-[11px] font-medium uppercase tracking-wide text-text">
                  {user.role}
                </span>
              </div>

              <ChevronDown className="hidden h-3.5 w-3.5 text-text sm:block" />
            </button>

            {profileMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 z-40 mt-2 w-60 rounded-xl border border-border bg-card p-1.5 shadow-xl"
              >
                <div className="border-b border-border px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-bold text-heading">
                      {user.firstName} {user.lastName}
                    </p>
                    <span className="shrink-0 rounded-full bg-main/10 px-2 py-0.5 text-[10px] font-bold text-main">
                      {user.role}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-text">{user.email}</p>
                </div>

                <div className="py-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      navigate(profilePath);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-heading transition-colors hover:bg-bg cursor-pointer"
                  >
                    <User className="h-3.5 w-3.5 text-main" />
                    <span>Profile</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      navigate(updateProfilePath);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-heading transition-colors hover:bg-bg cursor-pointer"
                  >
                    <UserCog className="h-3.5 w-3.5 text-text" />
                    <span>Update Profile</span>
                  </button>
                </div>

                <div className="border-t border-border pt-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-danger transition-colors hover:bg-danger/10 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Logout</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
};
