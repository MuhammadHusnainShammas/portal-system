import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  FolderGit2,
  Search,
  Users,
} from 'lucide-react';
import { workspaceService } from '../../services/workspaceService.js';
import { WorkspaceUserRef } from '../../types/workspace.js';

const getInitials = (u?: WorkspaceUserRef): string => {
  if (!u) return 'ST';
  const f = (u.firstName || '').trim()[0] || '';
  const l = (u.lastName || '').trim()[0] || '';
  return (f + l).toUpperCase() || 'ST';
};

export const SupervisionWorkspacePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');

  const { data: items = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['supervisorWorkspaces'],
    queryFn: () => workspaceService.getSupervisorWorkspaces(),
  });

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return items;

    return items.filter(({ workspace }) => {
      const title = (workspace.title || workspace.proposalId?.title || '').toLowerCase();
      const cat = (workspace.category || workspace.proposalId?.category || '').toLowerCase();
      const techs = (workspace.technologies || workspace.proposalId?.technologies || [])
        .join(' ')
        .toLowerCase();
      const leaderName = `${workspace.studentId?.firstName || ''} ${workspace.studentId?.lastName || ''}`.toLowerCase();
      return title.includes(q) || cat.includes(q) || techs.includes(q) || leaderName.includes(q);
    });
  }, [items, searchTerm]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-8">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-heading">Supervised Projects</h1>
          <p className="mt-1 text-sm text-text">
            Monitor accepted FYP student teams, milestone progress, and Kanban project boards.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-text sm:self-auto">
          <Eye className="h-3.5 w-3.5 text-main" />
          <span>{items.length} Active Project{items.length === 1 ? '' : 's'}</span>
        </span>
      </div>

      {/* Search Bar */}
      <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search supervised projects by title, student name, category, or technology..."
            className="h-10 w-full rounded-lg border border-border bg-card pl-10 pr-3 text-sm text-heading placeholder:text-text"
          />
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-xl border-2 border-border bg-card" />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-danger/30 bg-card p-10 text-center space-y-3">
          <h2 className="text-base font-bold text-heading">Unable to Load Supervised Projects</h2>
          <button
            type="button"
            onClick={() => refetch()}
            className="h-9 rounded-lg bg-main px-4 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-border bg-card p-12 text-center space-y-3">
          <FolderGit2 className="mx-auto h-10 w-10 text-text/40" />
          <h2 className="text-base font-bold text-heading">
            {items.length === 0 ? 'No Supervised Projects Yet' : 'No Matching Projects'}
          </h2>
          <p className="mx-auto max-w-md text-xs text-text">
            {items.length === 0
              ? 'Once you accept a student FYP proposal in Proposal Reviews, the shared project workspace will automatically appear here.'
              : 'Try clearing your search query to see all supervised projects.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map(({ workspace, stats }) => {
            const title = workspace.title || workspace.proposalId?.title || 'Untitled Project';
            const category =
              workspace.category || workspace.proposalId?.category || 'Software Engineering';
            const technologies =
              workspace.technologies && workspace.technologies.length > 0
                ? workspace.technologies
                : workspace.proposalId?.technologies || [];

            const teamList: WorkspaceUserRef[] = [];
            if (workspace.studentId) teamList.push(workspace.studentId);
            (workspace.members || []).forEach((m) => {
              const mId = m?.id || m?._id;
              if (mId && !teamList.some((x) => (x.id || x._id) === mId)) {
                teamList.push(m);
              }
            });

            const pct = stats?.progressPercentage ?? 0;
            const totalMs = stats?.totalMilestones ?? workspace.projectMilestones?.length ?? 0;
            const doneMs = stats?.approvedMilestones ?? 0;

            return (
              <div
                key={workspace.id}
                className="flex flex-col justify-between rounded-xl border-2 border-border bg-card p-5 shadow-xs transition-shadow hover:shadow-md space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-main/10 px-2.5 py-0.5 text-[11px] font-semibold text-main">
                      {category}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-text">
                      <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                      {doneMs}/{totalMs} Milestones
                    </span>
                  </div>

                  <h2 className="line-clamp-2 text-base font-bold text-heading">{title}</h2>

                  {technologies.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {technologies.slice(0, 4).map((tech) => (
                        <span
                          key={tech}
                          className="rounded-full bg-bg px-2.5 py-0.5 text-[11px] font-medium text-heading/80"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-4 border-t border-border pt-3.5">
                  {/* Team Avatars */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex -space-x-2">
                        {teamList.slice(0, 4).map((member, idx) => (
                          <div
                            key={member.id || member._id || idx}
                            title={`${member.firstName} ${member.lastName}`}
                            className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-card bg-main text-[10px] font-bold text-white"
                          >
                            {getInitials(member)}
                          </div>
                        ))}
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs text-text">
                        <Users className="h-3.5 w-3.5" />
                        {teamList.length} member{teamList.length === 1 ? '' : 's'}
                      </span>
                    </div>
                  </div>

                  {/* Overall Progress */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-text">Overall Progress</span>
                      <span className="font-bold text-heading">{pct}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-bg">
                      <div
                        className="h-full rounded-full bg-main transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate(`/teacher/projects/${workspace.id}`)}
                    className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-main px-4 text-xs font-semibold text-white transition-colors hover:bg-main-hover cursor-pointer"
                  >
                    <span>View Project</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
