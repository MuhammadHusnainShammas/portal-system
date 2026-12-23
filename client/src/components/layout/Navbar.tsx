import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, LogOut, Moon, Sun, UserPlus } from 'lucide-react';
import { useThemeStore } from '../../store/themeStore.js';
import { useAuthStore, getRoleDashboardPath } from '../../store/useAuthStore.js';
import { authService } from '../../services/authService.js';
import { Logo } from '../shared/Logo.js';

export const Navbar: React.FC = () => {
  const { theme, toggleTheme } = useThemeStore();
  const { user, isAuthenticated, clearAuth } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      clearAuth();
      navigate('/login');
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-16.5 w-full items-center justify-between border-b-2 border-border bg-card px-4 sm:px-8 print:hidden">
      {/* Left: Clean Brand Logo matching Dashboard */}
      <Link to="/" className="flex items-center hover:opacity-95 transition-opacity">
        <Logo />
      </Link>

      {/* Right: Theme Toggle + Auth Actions */}
      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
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

        {isAuthenticated && user ? (
          <div className="flex items-center gap-2 border-l border-border pl-3">
            <Link
              to={getRoleDashboardPath(user.role)}
              className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-heading transition-colors hover:bg-bg"
            >
              Dashboard
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-danger/30 bg-card px-3 text-xs font-semibold text-danger transition-colors hover:bg-danger/10 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Link
              to="/login"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-heading transition-colors hover:bg-bg"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Sign In</span>
            </Link>
            <Link
              to="/register"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-main px-3.5 text-xs font-semibold text-white transition-colors hover:bg-main-hover"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Register</span>
            </Link>
          </div>
        )}
      </div>
    </header>
  );
};
