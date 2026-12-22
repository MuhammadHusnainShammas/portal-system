import React from 'react';
import { Outlet } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore.js';
import { Header } from '../shared/Header.js';
import { Sidebar } from '../shared/Sidebar.js';

interface DashboardsLayoutProps {
  children?: React.ReactNode;
}

export const DashboardsLayout: React.FC<DashboardsLayoutProps> = ({ children }) => {
  const { user } = useAuthStore();

  if (!user) {
    return null;
  }

  return (
    <div className="flex min-h-screen bg-bg-whole text-text">
      <Sidebar role={user.role} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header />
        <main className="flex-1 bg-bg-whole p-4 sm:p-8 print:bg-white print:p-0">
          {children ?? <Outlet />}
        </main>
      </div>
    </div>
  );
};
