import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ArrowLeftFromLine, X } from 'lucide-react';
import { navigation } from '../../config/navigation.js';
import { getRoleDashboardPath } from '../../store/useAuthStore.js';
import { UserRole } from '../../types/auth.js';
import { cn } from '../../utils/cn.js';
import { Logo } from './Logo.js';

interface SidebarProps {
  role: UserRole;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

const SIDEBAR_STORAGE_KEY = 'sidebar-collapsed';

export const Sidebar: React.FC<SidebarProps> = ({
  role,
  mobileOpen = false,
  onCloseMobile,
}) => {
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  };

  const navItems = navigation[role] ?? [];

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-black/40 lg:hidden print:hidden"
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex h-screen shrink-0 flex-col border-r-2 border-border bg-card transition-transform duration-200 print:hidden',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
          'w-64 lg:sticky lg:top-0 lg:z-30 lg:translate-x-0 lg:transition-all lg:duration-300',
          isCollapsed ? 'lg:w-max' : 'lg:w-auto lg:min-w-60'
        )}
      >
        {/* Top Brand, Desktop Collapse Toggle & Mobile Close Button */}
        <div
          className={cn(
            'flex h-16.5 items-center justify-between gap-3 border-b-2 border-border px-4',
            isCollapsed && 'lg:justify-center lg:gap-2'
          )}
        >
          <Link
            to={getRoleDashboardPath(role)}
            onClick={onCloseMobile}
            className="flex items-center"
          >
            <Logo onlyLogo={isCollapsed} className="hidden lg:inline-flex" />
            <Logo onlyLogo={false} className="inline-flex lg:hidden" />
          </Link>

          {/* Desktop Collapse Button */}
          <button
            type="button"
            onClick={toggleCollapse}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:flex h-8 w-8 items-center justify-center rounded-lg text-text transition-colors hover:bg-border hover:text-heading cursor-pointer"
          >
            <ArrowLeftFromLine
              className={cn(
                'h-4 w-4 transition-transform duration-300',
                isCollapsed && 'rotate-180'
              )}
            />
          </button>

          {/* Mobile Drawer Close Button */}
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="flex lg:hidden h-8 w-8 items-center justify-center rounded-lg text-text transition-colors hover:bg-border hover:text-heading cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Role Navigation Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isDashboard = item.path.endsWith('/dashboard');
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={isDashboard}
                onClick={onCloseMobile}
                title={isCollapsed ? item.label : undefined}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                    isCollapsed && 'lg:justify-center lg:gap-0 lg:px-2.5',
                    isActive
                      ? 'bg-main text-white shadow-xs'
                      : 'text-text hover:bg-border hover:text-heading'
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className={cn('truncate', isCollapsed && 'lg:hidden')}>
                  {item.label}
                </span>
              </NavLink>
            );
          })}
        </nav>
      </aside>
    </>
  );
};
