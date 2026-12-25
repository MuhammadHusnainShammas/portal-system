import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  EyeOff,
  LifeBuoy,
  Lock,
  Mail,
  Moon,
  Settings,
  Shield,
  ShieldBan,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useThemeStore } from '../../store/themeStore.js';
import { userService } from '../../services/userService.js';
import { authService } from '../../services/authService.js';
import { UniversityProfilePage } from '../admin/UniversityProfilePage.js';
import { FeedbackBanner } from '../../components/shared/FeedbackBanner.js';
import { cn } from '../../utils/cn.js';

type SettingsCategoryTab = 'account' | 'security' | 'privacy' | 'blocked' | 'preferences';
type AdminViewTab = SettingsCategoryTab | 'university';

export const AccountSettingsPage: React.FC = () => {
  const { user, updateUser } = useAuthStore();
  const { theme, setTheme } = useThemeStore();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const [forumPrivacyFeedback, setForumPrivacyFeedback] = useState<string | null>(null);

  const forumPrivacyMutation = useMutation({
    mutationFn: (hideNameInForum: boolean) => userService.updateForumPrivacy(hideNameInForum),
    onSuccess: (data) => {
      updateUser({ hideNameInForum: data.hideNameInForum });
      setForumPrivacyFeedback(
        data.hideNameInForum
          ? 'Enabled: Only your Roll Number and Student tag will appear in the Forum.'
          : 'Disabled: Your Name and Roll Number will appear in the Forum.'
      );
      window.setTimeout(() => setForumPrivacyFeedback(null), 3500);
    },
  });

  const { data: blockedUsers = [], isLoading: loadingBlocked } = useQuery({
    queryKey: ['blockedUsers'],
    queryFn: () => userService.getBlockedUsers(),
  });

  const unblockMutation = useMutation({
    mutationFn: (targetUserId: string) => userService.unblockUser(targetUserId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blockedUsers'] });
    },
  });

  const isAdmin = user?.role === 'ADMIN';
  const isStudent = user?.role === 'STUDENT';

  const categories = useMemo(
    () =>
      [
        { key: 'account' as const, label: 'Account', Icon: UserIcon },
        { key: 'security' as const, label: 'Security', Icon: Lock },
        ...(isStudent
          ? [{ key: 'privacy' as const, label: 'Privacy', Icon: EyeOff }]
          : []),
        {
          key: 'blocked' as const,
          label: 'Blocked Users',
          Icon: ShieldBan,
          badgeCount: blockedUsers.length,
        },
        { key: 'preferences' as const, label: 'Preferences', Icon: Sun },
      ] as Array<{
        key: SettingsCategoryTab;
        label: string;
        Icon: React.ElementType;
        badgeCount?: number;
      }>,
    [isStudent, blockedUsers.length]
  );

  const rawTab = searchParams.get('tab');
  const requestedStateTab = (location.state as { tab?: string } | null)?.tab;

  const activeCategory: AdminViewTab = useMemo(() => {
    if (isAdmin && (rawTab === 'university' || requestedStateTab === 'university')) {
      return 'university';
    }
    const validKeys = new Set(categories.map((c) => c.key));
    if (rawTab && validKeys.has(rawTab as SettingsCategoryTab)) {
      return rawTab as SettingsCategoryTab;
    }
    return 'account';
  }, [isAdmin, rawTab, requestedStateTab, categories]);

  const handleSelectTab = (tab: AdminViewTab) => {
    setSearchParams({ tab }, { replace: true });
  };

  useEffect(() => {
    if (isAdmin && requestedStateTab === 'university' && rawTab !== 'university') {
      setSearchParams({ tab: 'university' }, { replace: true });
    }
  }, [isAdmin, requestedStateTab, rawTab, setSearchParams]);

  // Preferences state persisted in localStorage
  const [emailNotifications, setEmailNotifications] = useState<boolean>(() => {
    try {
      return localStorage.getItem('smartuni-pref-email-notif') !== 'false';
    } catch {
      return true;
    }
  });
  const [deadlineReminders, setDeadlineReminders] = useState<boolean>(() => {
    try {
      return localStorage.getItem('smartuni-pref-deadlines') !== 'false';
    } catch {
      return true;
    }
  });

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const changePasswordMutation = useMutation({
    mutationFn: (payload: {
      currentPassword: string;
      newPassword: string;
      confirmPassword: string;
    }) => authService.changePassword(payload),
    onSuccess: (msg) => {
      setPasswordFeedback({
        type: 'success',
        message: msg || 'Password changed successfully. Use your new password next time you log in.',
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    },
    onError: (err: any) => {
      const apiMsg =
        err?.response?.data?.errors?.[0]?.message ||
        err?.response?.data?.message ||
        err?.message ||
        'Failed to update password.';
      setPasswordFeedback({
        type: 'error',
        message: apiMsg,
      });
    },
  });

  const handleTogglePreference = (
    key: string,
    nextVal: boolean,
    setter: (v: boolean) => void
  ) => {
    setter(nextVal);
    try {
      localStorage.setItem(key, String(nextVal));
    } catch {
      // Ignore storage errors
    }
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    if (!currentPassword) {
      setPasswordFeedback({ type: 'error', message: 'Please enter your current password.' });
      return;
    }
    if (newPassword.length < 8) {
      setPasswordFeedback({
        type: 'error',
        message: 'New password must be at least 8 characters long.',
      });
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordFeedback({
        type: 'error',
        message: 'New password must be different from your current password.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        type: 'error',
        message: 'New password and confirmation do not match.',
      });
      return;
    }

    changePasswordMutation.mutate({
      currentPassword,
      newPassword,
      confirmPassword,
    });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-heading">Settings</h1>
          <p className="mt-1 text-sm text-text">
            {isAdmin
              ? 'Manage your university institutional profile, account details, and portal preferences.'
              : 'Manage your account profile, security credentials, and workspace preferences.'}
          </p>
        </div>

        {/* Admin Segmented Tab Switcher (University Profile moved inside Admin Settings) */}
        {isAdmin && (
          <div className="grid grid-cols-2 rounded-xl border border-border bg-bg p-1 sm:w-80">
            <button
              type="button"
              onClick={() => handleSelectTab('account')}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer',
                activeCategory !== 'university'
                  ? 'bg-card text-heading shadow-xs'
                  : 'text-text hover:text-heading'
              )}
            >
              <Settings className="h-3.5 w-3.5" />
              <span>Account Settings</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectTab('university')}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer',
                activeCategory === 'university'
                  ? 'bg-card text-heading shadow-xs'
                  : 'text-text hover:text-heading'
              )}
            >
              <Building2 className="h-3.5 w-3.5" />
              <span>University Profile</span>
            </button>
          </div>
        )}
      </div>

      {/* Tab Content */}
      {isAdmin && activeCategory === 'university' ? (
        <UniversityProfilePage />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Category Switcher (horizontal pills on mobile, vertical sub-tabs on desktop) */}
          <nav aria-label="Settings categories" className="lg:col-span-3">
            <div className="flex gap-1.5 overflow-x-auto rounded-xl border border-border bg-card p-2 shadow-xs lg:flex-col">
              {categories.map((cat) => {
                const isActive = activeCategory === cat.key;
                const Icon = cat.Icon;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => handleSelectTab(cat.key)}
                    className={cn(
                      'flex shrink-0 items-center justify-between gap-2.5 rounded-lg px-3.5 py-2.5 text-xs font-semibold transition-colors cursor-pointer',
                      isActive
                        ? 'bg-main text-white shadow-xs'
                        : 'text-text hover:bg-bg hover:text-heading'
                    )}
                  >
                    <span className="flex items-center gap-2.5 whitespace-nowrap">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{cat.label}</span>
                    </span>

                    {typeof cat.badgeCount === 'number' && (
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-[10px] font-bold leading-none',
                          isActive ? 'bg-white/20 text-white' : 'bg-bg text-heading'
                        )}
                      >
                        {cat.badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Active Category Content Card */}
          <div className="lg:col-span-9">
            {activeCategory === 'account' && (
              <div className="rounded-xl border border-border bg-card p-6 shadow-xs">
                <div className="flex items-center gap-2 border-b border-border pb-3">
                  <UserIcon className="h-4 w-4 text-main" />
                  <h2 className="text-base font-bold text-heading">Account Information</h2>
                </div>

                <div className="mt-4 space-y-3 text-sm">
                  <div className="flex items-center justify-between rounded-lg bg-bg px-3.5 py-2.5">
                    <span className="text-xs font-medium text-text">Full Name</span>
                    <span className="font-semibold text-heading">
                      {user?.firstName} {user?.lastName}
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-lg bg-bg px-3.5 py-2.5">
                    <span className="flex items-center gap-1.5 text-xs font-medium text-text">
                      <Mail className="h-3.5 w-3.5" /> Email
                    </span>
                    <span className="font-mono text-xs font-semibold text-heading">
                      {user?.email}
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-lg bg-bg px-3.5 py-2.5">
                    <span className="flex items-center gap-1.5 text-xs font-medium text-text">
                      <Shield className="h-3.5 w-3.5" /> Role
                    </span>
                    <span className="rounded-full bg-main/10 px-2.5 py-0.5 text-xs font-bold text-main">
                      {user?.role}
                    </span>
                  </div>

                  {user?.identifier && (
                    <div className="flex items-center justify-between rounded-lg bg-bg px-3.5 py-2.5">
                      <span className="text-xs font-medium text-text">Institutional ID</span>
                      <span className="font-mono text-xs font-semibold text-heading">
                        {user.identifier}
                      </span>
                    </div>
                  )}

                  {user?.role === 'STUDENT' && (
                    <div className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-bg/50 p-3.5 sm:flex-row sm:items-center">
                      <div className="space-y-0.5">
                        <p className="text-xs font-bold text-heading">Locked Identity Details</p>
                        <p className="text-[11px] text-text">
                          Need to update your Name, Roll Number, Department, or Program?
                        </p>
                      </div>
                      <Link
                        to="/student/support/new?category=Profile+Update"
                        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-main px-3 text-xs font-semibold text-white transition-colors hover:bg-main-hover self-start sm:self-auto"
                      >
                        <LifeBuoy className="h-3.5 w-3.5" />
                        <span>Request Profile Change</span>
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeCategory === 'security' && (
              <div className="rounded-xl border border-border bg-card p-6 shadow-xs">
                <div className="flex items-center gap-2 border-b border-border pb-3">
                  <Lock className="h-4 w-4 text-main" />
                  <h2 className="text-base font-bold text-heading">Security &amp; Password</h2>
                </div>

                <form onSubmit={handlePasswordSubmit} className="mt-4 max-w-xl space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-heading">
                      Current Password
                    </label>
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter current password"
                      className="h-10 w-full rounded-lg border border-border px-3 text-sm text-heading"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-heading">
                      New Password
                    </label>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="h-10 w-full rounded-lg border border-border px-3 text-sm text-heading"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-heading">
                      Confirm New Password
                    </label>
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="h-10 w-full rounded-lg border border-border px-3 text-sm text-heading"
                    />
                  </div>

                  {passwordFeedback && (
                    <FeedbackBanner
                      type={passwordFeedback.type}
                      message={passwordFeedback.message}
                      onDismiss={() => setPasswordFeedback(null)}
                    />
                  )}

                  <button
                    type="submit"
                    disabled={changePasswordMutation.isPending}
                    className="inline-flex h-10 items-center justify-center rounded-lg bg-main px-5 text-xs font-semibold text-white transition-colors hover:bg-main-hover cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700"
                  >
                    {changePasswordMutation.isPending ? 'Updating...' : 'Update Password'}
                  </button>
                </form>
              </div>
            )}

            {activeCategory === 'privacy' && isStudent && (
              <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-4">
                <div className="flex items-center gap-2 border-b border-border pb-3">
                  <EyeOff className="h-4 w-4 text-main" />
                  <h2 className="text-base font-bold text-heading">Forum Privacy</h2>
                </div>

                <label className="flex items-center justify-between gap-4 rounded-lg border border-border bg-bg/40 px-4 py-3 cursor-pointer">
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-heading">
                      Hide my name on Forum posts &amp; replies
                    </p>
                    <p className="text-[11px] text-text">
                      Show only my Roll Number in Forum (hide my name) — your identity remains verified with your institutional Roll No. ({user?.identifier || 'Student'}).
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    aria-label="Hide my name on Forum posts and replies"
                    disabled={forumPrivacyMutation.isPending}
                    checked={Boolean(user?.hideNameInForum)}
                    onChange={(e) => forumPrivacyMutation.mutate(e.target.checked)}
                    className="h-4 w-4 shrink-0 accent-main cursor-pointer"
                  />
                </label>

                {forumPrivacyFeedback && (
                  <FeedbackBanner
                    type="success"
                    message={forumPrivacyFeedback}
                    onDismiss={() => setForumPrivacyFeedback(null)}
                  />
                )}
              </div>
            )}

            {activeCategory === 'blocked' && (
              <div className="rounded-xl border border-border bg-card p-6 shadow-xs">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div className="flex items-center gap-2">
                    <ShieldBan className="h-4 w-4 text-danger" />
                    <h2 className="text-base font-bold text-heading">Blocked Users</h2>
                  </div>
                  <span className="rounded-full bg-bg px-2.5 py-0.5 text-xs font-semibold text-text">
                    {blockedUsers.length}
                  </span>
                </div>

                <div className="mt-4">
                  {loadingBlocked ? (
                    <p className="text-xs text-text">Loading blocked users...</p>
                  ) : blockedUsers.length === 0 ? (
                    <p className="text-xs text-text">
                      You have not blocked any users. Blocked teachers or students will appear here.
                    </p>
                  ) : (
                    <div className="divide-y divide-border">
                      {blockedUsers.map((entry) => (
                        <div
                          key={entry.blockId}
                          className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-heading">
                              {entry.firstName} {entry.lastName}{' '}
                              <span className="text-[10px] font-medium text-text">
                                ({entry.role})
                              </span>
                            </p>
                            <p className="truncate text-[11px] text-text">{entry.email}</p>
                          </div>

                          <button
                            type="button"
                            disabled={unblockMutation.isPending}
                            onClick={() => unblockMutation.mutate(entry.userId)}
                            className="h-8 shrink-0 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-heading transition-colors hover:bg-bg cursor-pointer"
                          >
                            Unblock
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeCategory === 'preferences' && (
              <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-5">
                <div className="border-b border-border pb-3">
                  <h2 className="text-base font-bold text-heading">Preferences</h2>
                  <p className="text-xs text-text">
                    Customize theme appearance and portal notifications.
                  </p>
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold text-heading">Color Theme</p>
                  <div className="grid grid-cols-2 gap-3 sm:max-w-md">
                    <button
                      type="button"
                      onClick={() => setTheme('light')}
                      className={cn(
                        'flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-all cursor-pointer',
                        theme === 'light'
                          ? 'border-main bg-main/10 text-main'
                          : 'border-border bg-card text-text hover:text-heading'
                      )}
                    >
                      <Sun className="h-4 w-4" />
                      <span>Light Mode</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTheme('dark')}
                      className={cn(
                        'flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-all cursor-pointer',
                        theme === 'dark'
                          ? 'border-main bg-main/10 text-main'
                          : 'border-border bg-card text-text hover:text-heading'
                      )}
                    >
                      <Moon className="h-4 w-4" />
                      <span>Dark Mode</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-3 pt-1">
                  <label className="flex items-center justify-between rounded-lg border border-border px-3.5 py-2.5 cursor-pointer">
                    <div>
                      <p className="text-xs font-semibold text-heading">Email Notifications</p>
                      <p className="text-[11px] text-text">
                        Receive alerts for approvals and proposal updates
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={emailNotifications}
                      onChange={(e) =>
                        handleTogglePreference(
                          'smartuni-pref-email-notif',
                          e.target.checked,
                          setEmailNotifications
                        )
                      }
                      className="h-4 w-4 accent-main cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between rounded-lg border border-border px-3.5 py-2.5 cursor-pointer">
                    <div>
                      <p className="text-xs font-semibold text-heading">Deadline Reminders</p>
                      <p className="text-[11px] text-text">
                        Highlight upcoming schedule tasks and milestones
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={deadlineReminders}
                      onChange={(e) =>
                        handleTogglePreference(
                          'smartuni-pref-deadlines',
                          e.target.checked,
                          setDeadlineReminders
                        )
                      }
                      className="h-4 w-4 accent-main cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
