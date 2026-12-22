import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { workspaceService } from '../../services/workspaceService.js';
import { SharedProjectWorkspace } from '../../components/workspace/SharedProjectWorkspace.js';

export const SupervisorProjectDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();

  const {
    data: workspace,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['workspaceDetail', id],
    queryFn: () => workspaceService.getWorkspaceById(id!),
    enabled: Boolean(id),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="h-5 w-36 animate-pulse rounded bg-bg" />
        <div className="h-44 animate-pulse rounded-xl border-2 border-border bg-card" />
        <div className="h-64 animate-pulse rounded-xl border-2 border-border bg-card" />
      </div>
    );
  }

  if (isError || !workspace) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <Link
          to="/teacher/projects"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-text hover:text-heading"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Projects
        </Link>

        <div className="rounded-xl border border-danger/30 bg-card p-10 text-center space-y-2">
          <AlertCircle className="mx-auto h-9 w-9 text-danger" />
          <h2 className="text-base font-bold text-heading">Project Workspace Unavailable</h2>
          <p className="text-xs text-text">
            {(error as any)?.response?.data?.message ||
              'You do not have access to this project workspace.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <Link
        to="/teacher/projects"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-text transition-colors hover:text-heading"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Projects
      </Link>

      <SharedProjectWorkspace workspace={workspace} readOnly={true} />
    </div>
  );
};
