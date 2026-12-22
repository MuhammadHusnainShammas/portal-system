import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { BookOpen, Lightbulb } from 'lucide-react';
import { TeacherExpertisePage } from './TeacherExpertisePage.js';
import { TeacherPublicationsPage } from './TeacherPublicationsPage.js';
import { cn } from '../../utils/cn.js';

export const TeacherResearchPage: React.FC = () => {
  const location = useLocation();
  const initialTab =
    (location.state as { tab?: string } | null)?.tab === 'publications'
      ? 'publications'
      : 'expertise';

  const [activeTab, setActiveTab] = useState<'expertise' | 'publications'>(initialTab);

  useEffect(() => {
    const requested = (location.state as { tab?: string } | null)?.tab;
    if (requested === 'publications' || requested === 'expertise') {
      setActiveTab(requested);
    }
  }, [location.state]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Top Pill Tab Switcher */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-heading">
            Faculty Research Portfolio
          </h1>
          <p className="text-xs text-text">
            Manage your academic research expertise domains and verified publications.
          </p>
        </div>

        <div className="grid grid-cols-2 rounded-xl border border-border bg-bg p-1 sm:w-80">
          <button
            type="button"
            onClick={() => setActiveTab('expertise')}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer',
              activeTab === 'expertise'
                ? 'bg-card text-heading shadow-xs'
                : 'text-text hover:text-heading'
            )}
          >
            <Lightbulb className="h-3.5 w-3.5" />
            <span>Research Expertise</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('publications')}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer',
              activeTab === 'publications'
                ? 'bg-card text-heading shadow-xs'
                : 'text-text hover:text-heading'
            )}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Publications</span>
          </button>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'expertise' ? (
        <TeacherExpertisePage embedded />
      ) : (
        <TeacherPublicationsPage embedded />
      )}
    </div>
  );
};
