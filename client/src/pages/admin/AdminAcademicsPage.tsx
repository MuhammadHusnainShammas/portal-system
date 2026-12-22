import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { GraduationCap, Layers } from 'lucide-react';
import { DepartmentManagementPage } from './DepartmentManagementPage.js';
import { ProgramManagementPage } from './ProgramManagementPage.js';
import { cn } from '../../utils/cn.js';

export const AdminAcademicsPage: React.FC = () => {
  const location = useLocation();
  const initialTab =
    (location.state as { tab?: string } | null)?.tab === 'programs'
      ? 'programs'
      : 'departments';

  const [activeTab, setActiveTab] = useState<'departments' | 'programs'>(initialTab);

  useEffect(() => {
    const requested = (location.state as { tab?: string } | null)?.tab;
    if (requested === 'programs' || requested === 'departments') {
      setActiveTab(requested);
    }
  }, [location.state]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Top Pill Tab Switcher */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-heading">
            Academic Structure Management
          </h1>
          <p className="text-xs text-text">
            Manage university academic departments and degree programs from one unified workspace.
          </p>
        </div>

        <div className="grid grid-cols-2 rounded-xl border border-border bg-bg p-1 sm:w-80">
          <button
            type="button"
            onClick={() => setActiveTab('departments')}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer',
              activeTab === 'departments'
                ? 'bg-card text-heading shadow-xs'
                : 'text-text hover:text-heading'
            )}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Departments</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('programs')}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer',
              activeTab === 'programs'
                ? 'bg-card text-heading shadow-xs'
                : 'text-text hover:text-heading'
            )}
          >
            <GraduationCap className="h-3.5 w-3.5" />
            <span>Degree Programs</span>
          </button>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'departments' ? (
        <DepartmentManagementPage />
      ) : (
        <ProgramManagementPage />
      )}
    </div>
  );
};
