import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ArrowLeftFromLine } from 'lucide-react';
import { navigation } from '../../config/navigation.js';
import { getRoleDashboardPath } from '../../store/useAuthStore.js';
import { UserRole } from '../../types/auth.js';
import { cn } from '../../utils/cn.js';
import { Logo } from './Logo.js';

interface SidebarProps {
  role: UserRole;
}

const SIDEBAR_STORAGE_KEY = 'sidebar-collapsed';

export const Sidebar: React.FC<SidebarProps> = ({ role }) => {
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
    <aside
      className={cn(
        'sticky top-0 z-30 flex h-screen shrink-0 flex-col border-r-2 border-border bg-card transition-all duration-300 print:hidden',
        isCollapsed ? 'w-max' : 'min-w-60'
      )}
    >
      {/* Top Brand & Collapse Toggle */}
      <div
        className={cn(
          'flex h-16.5 items-center border-b-2 border-border px-4',
          isCollapsed ? 'justify-center gap-2' : 'justify-between gap-3'
        )}
      >
        <Link to={getRoleDashboardPath(role)} className="flex items-center">
          <Logo onlyLogo={isCollapsed} />
        </Link>

        <button
          type="button"
          onClick={toggleCollapse}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-text transition-colors hover:bg-border hover:text-heading cursor-pointer"
        >
          <ArrowLeftFromLine
            className={cn(
              'h-4 w-4 transition-transform duration-300',
              isCollapsed && 'rotate-180'
            )}
          />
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
              title={isCollapsed ? item.label : undefined}
              className={({ isActive }) =>
                cn(
                  'flex items-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  isCollapsed ? 'justify-center px-2.5' : 'gap-3',
                  isActive
                    ? 'bg-main text-white shadow-xs'
                    : 'text-text hover:bg-border hover:text-heading'
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!isCollapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
};
