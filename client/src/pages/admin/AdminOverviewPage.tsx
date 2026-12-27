import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  BookCheck,
  BookOpen,
  Building2,
  CalendarRange,
  CheckCircle2,
  GraduationCap,
  Layers,
  MessageSquare,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore.js';
import { organizationService } from '../../services/organizationService.js';
import { analyticsService } from '../../services/analyticsService.js';
import { userService } from '../../services/userService.js';
import { facultyService } from '../../services/facultyService.js';
import { Button } from '../../components/ui/button.js';
import { DashboardHeader } from '../../components/shared/DashboardHeader.js';
import { DashboardStatCard } from '../../components/shared/DashboardStatCard.js';
import { DashboardActionCard } from '../../components/shared/DashboardActionCard.js';

export const AdminOverviewPage: React.FC = () => {
  const { user } = useAuthStore();

  const { data: orgData, isLoading: isLoadingOrg } = useQuery({
    queryKey: ['universityMe'],
    queryFn: organizationService.getUniversityMe,
  });

  const { data: kpi } = useQuery({
    queryKey: ['adminOverviewKpi'],
    queryFn: analyticsService.getKpiMetrics,
  });

  const { data: pendingUsersRes } = useQuery({
    queryKey: ['adminOverviewPendingUsers'],
    queryFn: () => userService.listUsers({ isApproved: 'false', page: 1, limit: 1 }),
  });

  const { data: pendingPubsRes } = useQuery({
    queryKey: ['adminOverviewPendingPubs'],
    queryFn: () => facultyService.listPublications({ verificationStatus: 'PENDING', page: 1, limit: 1 }),
  });

  const university = orgData?.university;
  const stats = orgData?.stats;

  const fullName = `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || 'Administrator';
  const activeTermLabel = stats?.activeSemester
    ? `${stats.activeSemester.name} ${stats.activeSemester.academicYear}`
    : 'No Active Term';

  return (
    <div className="mx-auto max-w-6xl space-y-6 animate-fade-in">
      <DashboardHeader
        title={`Welcome back, ${fullName}`}
        subtitle={`${university?.name || 'Riphah International University'} (${university?.code || 'RIU'}) • ${activeTermLabel}`}
        actions={
          <>
            <Link to="/admin/user-approvals">
              <Button size="sm" className="text-xs gap-1.5">
                <UserCheck className="h-3.5 w-3.5" />
                User Approvals
              </Button>
            </Link>
            <Link to="/admin/support-tickets">
              <Button size="sm" variant="outline" className="text-xs gap-1.5">
                <MessageSquare className="h-3.5 w-3.5" />
                Support Tickets
              </Button>
            </Link>
          </>
        }
      />

      {/* Row 1: Compact KPI Cards (4) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DashboardStatCard
          label="Departments"
          value={stats?.totalDepartments ?? 0}
          icon={Layers}
          tone="purple"
          meta={`${stats?.activeDepartments ?? 0} Active`}
          to="/admin/academics"
          linkState={{ tab: 'departments' }}
          linkLabel="Manage"
          isLoading={isLoadingOrg}
        />

        <DashboardStatCard
          label="Degree Programs"
          value={stats?.totalPrograms ?? 0}
          icon={GraduationCap}
          tone="blue"
          meta={`${stats?.activePrograms ?? 0} Active`}
          to="/admin/academics"
          linkState={{ tab: 'programs' }}
          linkLabel="Manage"
          isLoading={isLoadingOrg}
        />

        <DashboardStatCard
          label="Academic Semesters"
          value={stats?.totalSemesters ?? 0}
          icon={CalendarRange}
          tone="amber"
          meta="Configured terms"
          to="/admin/semesters"
          linkLabel="Manage"
          isLoading={isLoadingOrg}
        />

        <DashboardStatCard
          label="Active Term"
          value={activeTermLabel}
          icon={CheckCircle2}
          tone="emerald"
          meta={stats?.activeSemester ? 'Single active enforced' : 'Activate a semester'}
          to="/admin/semesters"
          linkLabel="View"
          isLoading={isLoadingOrg}
        />
      </div>

      {/* Row 2: Concise Management Grid (3 columns, 9 cards) */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-heading">Administration</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <DashboardActionCard
            title="University Profile"
            description="Tenant identity, verified email domain, and institution settings."
            icon={Building2}
            tone="purple"
            stat={university?.domain || 'riphah.edu.pk'}
            to="/admin/settings"
            linkState={{ tab: 'university' }}
          />
          <DashboardActionCard
            title="Departments"
            description="Academic faculties, unique codes, and departmental hierarchy."
            icon={Layers}
            tone="blue"
            stat={`${stats?.totalDepartments ?? 0} total`}
            to="/admin/academics"
            linkState={{ tab: 'departments' }}
          />
          <DashboardActionCard
            title="Programs"
            description="Undergraduate, graduate, and doctoral degree configurations."
            icon={GraduationCap}
            tone="blue"
            stat={`${stats?.totalPrograms ?? 0} total`}
            to="/admin/academics"
            linkState={{ tab: 'programs' }}
          />
          <DashboardActionCard
            title="Semesters"
            description="Configure academic calendar dates and active term status."
            icon={CalendarRange}
            tone="emerald"
            stat={`${stats?.totalSemesters ?? 0} terms`}
            to="/admin/semesters"
          />
          <DashboardActionCard
            title="Academic Programs"
            description="Manage degree programs, faculties, and semester schemes of studies."
            icon={BookOpen}
            tone="amber"
            stat="Schemes of Studies"
            to="/admin/academic-programs"
          />
          <DashboardActionCard
            title="User Approvals"
            description="Review new registrations and manage account approvals."
            icon={UserCheck}
            tone="rose"
            stat={`${pendingUsersRes?.meta?.total ?? 0} pending`}
            to="/admin/user-approvals"
          />
          <DashboardActionCard
            title="Students"
            description="Browse active students and manage locked academic records."
            icon={Users}
            tone="neutral"
            stat={`${kpi?.academics.totalStudents ?? 0} enrolled`}
            to="/admin/students"
          />
          <DashboardActionCard
            title="Support Tickets"
            description="Resolve student support inquiries and profile update requests."
            icon={MessageSquare}
            tone="amber"
            stat={`${kpi?.support.activeTickets ?? 0} open`}
            to="/admin/support-tickets"
          />
          <DashboardActionCard
            title="Publications"
            description="Verify faculty DOIs, citations, and submitted publications."
            icon={BookCheck}
            tone="emerald"
            stat={`${pendingPubsRes?.meta?.total ?? 0} pending`}
            to="/admin/verify-publications"
          />
        </div>
      </div>
    </div>
  );
};
