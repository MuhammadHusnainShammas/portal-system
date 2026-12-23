import React, { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore.js';
import { Header } from '../shared/Header.js';
import { Sidebar } from '../shared/Sidebar.js';

interface DashboardsLayoutProps {
  children?: React.ReactNode;
}

export const DashboardsLayout: React.FC<DashboardsLayoutProps> = ({ children }) => {
  const { user } = useAuthStore();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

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
    <div className="flex min-h-screen bg-bg-whole text-text">
      <Sidebar
        role={user.role}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header onOpenMobileMenu={() => setMobileOpen(true)} />
        <main className="flex-1 bg-bg-whole p-4 sm:p-8 print:bg-white print:p-0">
          {children ?? <Outlet />}
        </main>
      </div>
    </div>
  );
};
