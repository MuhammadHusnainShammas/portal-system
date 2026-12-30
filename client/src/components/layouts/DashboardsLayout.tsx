import React, { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore.js';
import { authService } from '../../services/authService.js';
import { socketClient } from '../../services/socketClient.js';
import { Header } from '../shared/Header.js';
import { Sidebar } from '../shared/Sidebar.js';

interface DashboardsLayoutProps {
  children?: React.ReactNode;
}

export const DashboardsLayout: React.FC<DashboardsLayoutProps> = ({ children }) => {
  const { user, accessToken, updateUser } = useAuthStore();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const { data: freshMeData } = useQuery({
    queryKey: ['authMe', user?.id],
    queryFn: () => authService.getMe(),
    enabled: Boolean(user?.id && accessToken),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (freshMeData?.user) {
      updateUser(freshMeData.user);
    }
  }, [freshMeData, updateUser]);

  useEffect(() => {
    if (user && accessToken) {
      socketClient.connect();
    }
  }, [user, accessToken]);

  // Close mobile drawer automatically on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  // Close mobile drawer on Escape key
  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  if (!user) {
    return null;
  }

  return (
    <div className="flex min-h-screen bg-[#fdfaf6] dark:bg-bg-whole text-text">
      <Sidebar
        role={user.role}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header onOpenMobileMenu={() => setMobileOpen(true)} />
        <main className="flex-1 bg-[#fdfaf6] dark:bg-bg-whole p-4 sm:p-8 print:bg-white print:p-0">
          {children ?? <Outlet />}
        </main>
      </div>

      {/* Persistent Red Floating Profile Reminder (Strictly for Teacher role until profileCompleted === true) */}
      {user.role === 'TEACHER' && user.profileCompleted === false && (
        <div
          role="alert"
          className="fixed bottom-4 left-4 right-4 z-40 sm:left-auto sm:bottom-5 sm:right-5 sm:max-w-sm rounded-xl border border-rose-300 bg-rose-50/95 p-4 shadow-xl backdrop-blur-md dark:border-rose-500/35 dark:bg-rose-950/95 print:hidden"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400">
              <AlertCircle className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1 space-y-2.5">
              <p className="text-xs font-medium leading-relaxed text-rose-900 dark:text-rose-200">
                Please complete your profile setup to unlock all faculty features.
              </p>
              <Link
                to="/teacher/profile/edit"
                className="inline-flex h-8 items-center justify-center rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-rose-700"
              >
                Set Up Profile
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
