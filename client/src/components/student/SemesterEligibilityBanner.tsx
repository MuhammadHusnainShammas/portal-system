import React from 'react';
import { Link } from 'react-router-dom';
import { FolderGit2, Info } from 'lucide-react';

interface SemesterEligibilityBannerProps {
  semesterNumber: number | null;
  className?: string;
}

export const SemesterEligibilityBanner: React.FC<SemesterEligibilityBannerProps> = ({
  semesterNumber,
  className = '',
}) => {
  if (semesterNumber === 7) return null;

  const isSemester8OrHigher = semesterNumber !== null && semesterNumber >= 8;

  return (
    <div
      className={`flex flex-col justify-between gap-3 rounded-xl border border-main/25 bg-main/5 p-4 sm:flex-row sm:items-center ${className}`}
    >
      <div className="flex items-start gap-3">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-main" />
        <div className="text-xs">
          <p className="font-bold text-heading">
            {isSemester8OrHigher
              ? 'Proposal Phase Completed (8th Semester)'
              : 'Proposal Creation Restricted to 7th Semester'}
          </p>
          <p className="mt-0.5 text-text">
            {isSemester8OrHigher
              ? 'You have completed the proposal phase. Continue working on your active project in the Project Workspace.'
              : 'FYP proposals are only open to 7th Semester students.'}
          </p>
        </div>
      </div>

      {isSemester8OrHigher && (
        <Link
          to="/student/project"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-main px-4 text-xs font-semibold text-white transition-colors hover:bg-main-hover"
        >
          <FolderGit2 className="h-3.5 w-3.5" />
          <span>Project Workspace</span>
        </Link>
      )}
    </div>
  );
};
