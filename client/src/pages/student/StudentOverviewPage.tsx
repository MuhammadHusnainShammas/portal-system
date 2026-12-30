import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Calendar,
  FileText,
  FolderGit2,
  MessagesSquare,
  Plus,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore.js';
import { isStudentSemester7 } from '../../utils/studentSemester.js';
import { proposalService } from '../../services/proposalService.js';
import { workspaceService } from '../../services/workspaceService.js';
import { lmsService } from '../../services/lmsService.js';
import { examinationService } from '../../services/examinationService.js';
import { calendarService } from '../../services/calendarService.js';
import { Button } from '../../components/ui/button.js';
import { DashboardHeader } from '../../components/shared/DashboardHeader.js';
import { DashboardStatCard } from '../../components/shared/DashboardStatCard.js';
import { DashboardActionCard } from '../../components/shared/DashboardActionCard.js';

const PROPOSAL_STATUS_LABELS: Record<string, string> = {
  ACCEPTED: 'Approved',
  PENDING: 'Under Review',
  REVISION_REQUESTED: 'Revision Needed',
  AWAITING_TEAM_APPROVAL: 'Awaiting Team',
  DRAFT: 'Draft',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
  COMPLETED: 'Completed',
};

export const StudentOverviewPage: React.FC = () => {
  const { user } = useAuthStore();

  const { data: proposals = [], isLoading: isLoadingProposals } = useQuery({
    queryKey: ['studentOverviewProposals'],
    queryFn: proposalService.getMyProposals,
  });

  const { data: workspaceData, isLoading: isLoadingWorkspace } = useQuery({
    queryKey: ['myStudentWorkspace'],
    queryFn: workspaceService.getMyStudentWorkspace,
  });

  const { data: enrollments = [], isLoading: isLoadingEnrollments } = useQuery({
    queryKey: ['studentOverviewEnrollments'],
    queryFn: lmsService.getMyEnrollments,
  });

  const { data: transcript, isLoading: isLoadingTranscript } = useQuery({
    queryKey: ['studentOverviewTranscript'],
    queryFn: examinationService.getMyTranscript,
  });

  const { data: pendingCalendarEvents = [], isLoading: isLoadingCalendar } = useQuery({
    queryKey: ['studentOverviewUpcomingEvents'],
    queryFn: () => calendarService.getEvents({ isCompleted: false }),
  });

  const proposalSummary = useMemo(() => {
    if (proposals.length === 0) return { label: 'None', meta: 'No proposals yet' };
    const priorityOrder = ['ACCEPTED', 'PENDING', 'AWAITING_TEAM_APPROVAL', 'REVISION_REQUESTED', 'DRAFT'];
    const featured =
      priorityOrder
        .map((st) => proposals.find((p) => p.status === st))
        .find(Boolean) || proposals[0];

    return {
      label: PROPOSAL_STATUS_LABELS[featured.status] || featured.status,
      meta: `${proposals.length} proposal${proposals.length === 1 ? '' : 's'}`,
    };
  }, [proposals]);

  const activeEnrollmentsCount = useMemo(
    () => enrollments.filter((e) => e.status === 'ENROLLED').length,
    [enrollments]
  );

  const cgpaValue = transcript?.overallCgpa ?? transcript?.cgpa ?? 0;
  const upcomingDeadlineCount = useMemo(() => {
    const now = Date.now();
    return pendingCalendarEvents.filter(
      (ev) => !ev.eventDate || new Date(ev.eventDate).getTime() >= now - 86_400_000
    ).length;
  }, [pendingCalendarEvents]);

  const fullName = `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || 'Student';
  const milestoneStats = workspaceData?.milestoneStats;

  const isInActiveProject = useMemo(
    () =>
      Boolean(workspaceData?.workspace) ||
      proposals.some((p) => p.status === 'ACCEPTED' || p.status === 'COMPLETED'),
    [workspaceData?.workspace, proposals]
  );

  const isEligibleForFyp =
    !isInActiveProject &&
    user?.isApproved !== false &&
    user?.status === 'ACTIVE' &&
    isStudentSemester7(user);

  const isCheckingHeaderAction = isLoadingWorkspace || isLoadingProposals;

  return (
    <div className="mx-auto max-w-6xl space-y-6 animate-fade-in">
      <DashboardHeader
        title={`Welcome back, ${fullName}`}
        subtitle={`${user?.identifier || 'Student'} • Student Portal`}
        actions={
          isCheckingHeaderAction ? null : isInActiveProject ? (
            <Link to="/student/project">
              <Button size="sm" className="text-xs gap-1.5">
                <FolderGit2 className="h-3.5 w-3.5" />
                Project Workspace
              </Button>
            </Link>
          ) : isEligibleForFyp ? (
            <Link to="/student/proposals/new">
              <Button size="sm" className="text-xs gap-1.5">
                <Plus className="h-3.5 w-3.5" />
                New Proposal
              </Button>
            </Link>
          ) : null
        }
      />

      {/* Row 1: Compact KPI Cards (4) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DashboardStatCard
          label="Active Proposal"
          value={proposalSummary.label}
          icon={FileText}
          tone="blue"
          meta={proposalSummary.meta}
          to="/student/proposals"
          linkLabel="View"
          isLoading={isLoadingProposals}
        />

        <DashboardStatCard
          label="Project Progress"
          value={workspaceData?.workspace ? `${milestoneStats?.progressPercentage ?? 0}%` : 'No Project'}
          icon={FolderGit2}
          tone="emerald"
          meta={
            workspaceData?.workspace
              ? `${milestoneStats?.approved ?? 0}/${milestoneStats?.total ?? 0} milestones`
              : 'Submit & approve FYP'
          }
          to="/student/project"
          linkLabel="Open"
          isLoading={isLoadingWorkspace}
        />

        <DashboardStatCard
          label="Registered Courses"
          value={activeEnrollmentsCount}
          icon={BookOpen}
          tone="purple"
          meta="Enrolled this term"
          to="/student/courses"
          linkLabel="Courses"
          isLoading={isLoadingEnrollments}
        />

        <DashboardStatCard
          label="CGPA / Deadlines"
          value={cgpaValue > 0 ? `${cgpaValue.toFixed(2)} / 4.0` : `${upcomingDeadlineCount} Due`}
          icon={TrendingUp}
          tone="amber"
          meta={
            cgpaValue > 0
              ? `${upcomingDeadlineCount} upcoming task${upcomingDeadlineCount === 1 ? '' : 's'}`
              : 'Track CGPA & tasks'
          }
          to="/student/cgpa-tracking"
          linkLabel="CGPA"
          isLoading={isLoadingTranscript || isLoadingCalendar}
        />
      </div>

      {/* Row 2: Quick Actions Grid (2 columns) */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-heading">Quick Actions</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <DashboardActionCard
            variant="quick"
            title="Proposals"
            description="Create FYP proposals, manage team invites, and track review status."
            icon={FileText}
            tone="blue"
            to="/student/proposals"
          />
          <DashboardActionCard
            variant="quick"
            title="Project Workspace"
            description="Update milestones and organize sprints on the Kanban board."
            icon={FolderGit2}
            tone="emerald"
            to="/student/project"
          />
          <DashboardActionCard
            variant="quick"
            title="Find Supervisors"
            description="Browse faculty profiles, expertise, and open FYP slots."
            icon={Users}
            tone="purple"
            to="/student/teachers"
          />
          <DashboardActionCard
            variant="quick"
            title="Academic Programs"
            description="Browse degree programs and semester-wise schemes of studies."
            icon={BookOpen}
            tone="blue"
            to="/student/academic-programs"
          />
          <DashboardActionCard
            variant="quick"
            title="CGPA Tracking"
            description="Record semester grades, credit hours, and cumulative GPA."
            icon={TrendingUp}
            tone="amber"
            to="/student/cgpa-tracking"
          />
          <DashboardActionCard
            variant="quick"
            title="Forum"
            description="Ask academic questions and join peer FYP discussions."
            icon={MessagesSquare}
            tone="neutral"
            to="/student/forum"
          />
          <DashboardActionCard
            variant="quick"
            title="Todo Calendar"
            description="Manage upcoming deadlines, exams, and meeting dates."
            icon={Calendar}
            tone="rose"
            to="/student/todo-calendar"
          />
        </div>
      </div>
    </div>
  );
};
