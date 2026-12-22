import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { FileText, FolderGit2, Users } from 'lucide-react';
import { workspaceService } from '../../services/workspaceService.js';
import { SharedProjectWorkspace } from '../../components/workspace/SharedProjectWorkspace.js';

export const MyProjectWorkspacePage: React.FC = () => {
  const navigate = useNavigate();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['myStudentWorkspace'],
    queryFn: () => workspaceService.getMyStudentWorkspace(),
  });

  const workspace = data?.workspace;

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="h-44 animate-pulse rounded-xl border-2 border-border bg-card" />
        <div className="h-48 animate-pulse rounded-xl border-2 border-border bg-card" />
        <div className="h-64 animate-pulse rounded-xl border-2 border-border bg-card" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="mx-auto max-w-3xl rounded-xl border border-danger/30 bg-card p-10 text-center space-y-3">
        <h2 className="text-base font-bold text-heading">Unable to Load Project Workspace</h2>
        <p className="text-xs text-text">
          Please try refreshing or verify your accepted proposal status.
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="h-9 rounded-lg bg-main px-4 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!workspace) {
    return (
      <div className="mx-auto max-w-3xl rounded-xl border-2 border-dashed border-border bg-card p-12 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-main/10 text-main">
          <FolderGit2 className="h-7 w-7" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-bold text-heading">No Active Project Workspace Yet</h2>
          <p className="mx-auto max-w-md text-xs leading-relaxed text-text">
            Your shared FYP workspace, global university milestones timeline, and Kanban project
            board are automatically created as soon as a supervisor accepts your proposal.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => navigate('/student/proposals')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-main px-4 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>View My Proposals</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/student/teachers')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
          >
            <Users className="h-3.5 w-3.5" />
            <span>Browse Supervisors</span>
          </button>
        </div>
      </div>
    );
  }

  return <SharedProjectWorkspace workspace={workspace} readOnly={false} />;
};
