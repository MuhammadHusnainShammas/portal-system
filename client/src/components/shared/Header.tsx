import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, ChevronDown, LogOut, Menu, Moon, Sun, User, UserCog } from 'lucide-react';
import { navigation } from '../../config/navigation.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useThemeStore } from '../../store/themeStore.js';
import { authService } from '../../services/authService.js';
import {
  notificationService,
  NotificationListResponse,
  PortalNotification,
} from '../../services/notificationService.js';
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
  if (pathname === '/student/profile/edit' || pathname === '/teacher/profile/edit') {
    return 'Update Profile';
  }
  if (pathname === '/student/profile' || pathname === '/teacher/profile') {
    return 'My Profile';
  }
  if (pathname.startsWith('/teachers/')) {
    return 'Teacher Profile';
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

const formatRelativeTime = (isoDate: string): string => {
  const diffSeconds = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000));
  if (diffSeconds < 60) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(isoDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

interface HeaderProps {
  onOpenMobileMenu?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenMobileMenu }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, accessToken, clearAuth } = useAuthStore();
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

  const { data: notificationData, isLoading: notificationsLoading } = useQuery({
    queryKey: ['notifications', user?.id],
    queryFn: () => notificationService.listNotifications({ limit: 20 }),
    enabled: Boolean(user?.id && accessToken),
  });

  const markReadMutation = useMutation({
    mutationFn: (notificationId: string) => notificationService.markAsRead(notificationId),
    onSuccess: (data, notificationId) => {
      queryClient.setQueryData<NotificationListResponse>(['notifications', user?.id], (prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          unreadCount: data.unreadCount,
          notifications: prev.notifications.map((item) =>
            item.id === notificationId ? data.notification : item
          ),
        };
      });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => notificationService.markAllAsRead(),
    onSuccess: () => {
      queryClient.setQueryData<NotificationListResponse>(['notifications', user?.id], (prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          unreadCount: 0,
          notifications: prev.notifications.map((item) => ({
            ...item,
            isRead: true,
            readAt: item.readAt ?? new Date().toISOString(),
          })),
        };
      });
    },
  });

  useEffect(() => {
    if (!user?.id || !accessToken) return;
    const sock = socketClient.connect();
    if (!sock) return;

    const handleNewNotification = (payload: { notification?: PortalNotification }) => {
      const incoming = payload?.notification;
      if (!incoming?.id) return;

      queryClient.setQueryData<NotificationListResponse>(['notifications', user.id], (prev) => {
        if (!prev) {
          return {
            notifications: [incoming],
            unreadCount: incoming.isRead ? 0 : 1,
            page: 1,
            limit: 20,
            total: 1,
            totalPages: 1,
          };
        }

        if (prev.notifications.some((item) => item.id === incoming.id)) {
          return prev;
        }

        return {
          ...prev,
          notifications: [incoming, ...prev.notifications].slice(0, 20),
          unreadCount: incoming.isRead ? prev.unreadCount : prev.unreadCount + 1,
          total: prev.total + 1,
        };
      });
    };

    const handleConnect = () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications', user.id] });
    };

    sock.on('notification:new', handleNewNotification);
    sock.on('connect', handleConnect);

    return () => {
      sock.off('notification:new', handleNewNotification);
      sock.off('connect', handleConnect);
    };
  }, [user?.id, accessToken, queryClient]);

  const notifications = notificationData?.notifications ?? [];
  const unreadCount = notificationData?.unreadCount ?? 0;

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
        ? '/teacher/profile/edit'
        : '/admin/settings';

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    try {
      await authService.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      socketClient.disconnect();
      queryClient.removeQueries({ queryKey: ['notifications'] });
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
            aria-label="Notifications"
            title="Notifications"
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-bg text-text transition-colors hover:bg-border hover:text-heading cursor-pointer"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-main px-1 text-[10px] font-bold text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-border bg-card p-3 shadow-xl z-40">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <p className="text-xs font-bold text-heading">Notifications</p>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    disabled={markAllReadMutation.isPending}
                    onClick={() => markAllReadMutation.mutate()}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-main hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark all read
                  </button>
                )}
              </div>

              {notificationsLoading && notifications.length === 0 ? (
                <p className="py-6 text-center text-xs text-text">Loading notifications...</p>
              ) : notifications.length === 0 ? (
                <p className="py-6 text-center text-xs text-text">No notifications yet</p>
              ) : (
                <div className="mt-2 max-h-80 space-y-1.5 overflow-y-auto pr-0.5">
                  {notifications.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (!item.isRead) {
                          markReadMutation.mutate(item.id);
                        }
                        setNotifOpen(false);
                        if (item.link) {
                          navigate(item.link);
                        }
                      }}
                      className={`flex w-full items-start gap-2.5 rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                        !item.isRead
                          ? 'border-main/30 bg-main/5 hover:bg-main/10'
                          : 'border-border bg-bg/40 hover:bg-bg'
                      }`}
                    >
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          !item.isRead ? 'bg-main' : 'bg-transparent'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-bold text-heading">{item.title}</p>
                          <span className="shrink-0 text-[10px] text-text">
                            {formatRelativeTime(item.createdAt)}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-text leading-snug">
                          {item.message}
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
