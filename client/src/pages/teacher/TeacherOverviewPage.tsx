import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  FileText,
  FolderGit2,
  GraduationCap,
  Lightbulb,
  UserCheck2,
  UserCog,
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore.js';
import { facultyService } from '../../services/facultyService.js';
import { Button } from '../../components/ui/button.js';
import { VerificationStatusBadge } from '../../components/teacher/VerificationStatusBadge.js';
import { DashboardHeader } from '../../components/shared/DashboardHeader.js';
import { DashboardStatCard } from '../../components/shared/DashboardStatCard.js';
import { DashboardActionCard } from '../../components/shared/DashboardActionCard.js';

export const TeacherOverviewPage: React.FC = () => {
  const { user } = useAuthStore();

  const { data, isLoading } = useQuery({
    queryKey: ['myTeacherProfile'],
    queryFn: facultyService.getMyTeacherProfile,
  });

  const profile = data?.profile;
  const supervisor = data?.supervisor;
  const dept = profile?.departmentId as { name?: string } | undefined;

  const fullName = `${profile?.designation ? `${profile.designation} ` : ''}${user?.firstName || ''} ${user?.lastName || ''}`.trim();
  const employeeCode = profile?.employeeId || user?.identifier || 'Faculty';
  const departmentName = dept?.name || 'Academic Faculty';

  const currentLoad = supervisor?.currentSupervisionLoad ?? 0;
  const maxCapacity = supervisor?.maximumSupervisionCapacity ?? 5;
  const openSlots = Math.max(0, maxCapacity - currentLoad);

  return (
    <div className="mx-auto max-w-6xl space-y-6 animate-fade-in">
      <DashboardHeader
        title={`Welcome back, ${fullName || 'Faculty Member'}`}
        subtitle={`${employeeCode} • ${departmentName} • Teacher Portal`}
        badge={
          <VerificationStatusBadge
            status={profile?.verificationStatus}
            verifiedLabel="Verified"
            rejectedLabel="Rejected"
            pendingLabel="Pending"
          />
        }
        actions={
          <>
            <Link to="/teacher/proposals">
              <Button size="sm" className="text-xs gap-1.5">
                <FileText className="h-3.5 w-3.5" />
                Review Proposals
              </Button>
            </Link>
            <Link to="/teacher/profile">
              <Button size="sm" variant="outline" className="text-xs gap-1.5">
                <UserCog className="h-3.5 w-3.5" />
                Update Profile
              </Button>
            </Link>
          </>
        }
      />

      {/* Row 1: Compact KPI Cards (4) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DashboardStatCard
          label="Qualifications"
          value={profile?.academicQualifications?.length ?? 0}
          icon={GraduationCap}
          tone="emerald"
          meta="Degrees listed"
          to="/teacher/profile"
          linkLabel="Manage"
          isLoading={isLoading}
        />

        <DashboardStatCard
          label="Expertise & Interests"
          value={data?.expertiseCount ?? 0}
          icon={Lightbulb}
          tone="amber"
          meta="Research domains"
          to="/teacher/research"
          linkState={{ tab: 'expertise' }}
          linkLabel="Manage"
          isLoading={isLoading}
        />

        <DashboardStatCard
          label="Publications"
          value={data?.publicationsCount ?? 0}
          icon={BookOpen}
          tone="blue"
          meta="Papers & books"
          to="/teacher/research"
          linkState={{ tab: 'publications' }}
          linkLabel="Manage"
          isLoading={isLoading}
        />

        <DashboardStatCard
          label="Supervisor Capacity"
          value={`${currentLoad} / ${maxCapacity}`}
          icon={UserCheck2}
          tone="purple"
          meta={supervisor?.isAvailableForSupervision ? `${openSlots} slots open` : 'Intake closed'}
          to="/teacher/supervisor-intake"
          linkLabel="Settings"
          isLoading={isLoading}
        />
      </div>

      {/* Row 2: Action Grid (3 columns) */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-heading">Faculty Modules</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <DashboardActionCard
            title="Academic Profile"
            description="Manage designation, experience, and degree qualifications."
            icon={UserCog}
            tone="emerald"
            stat={`${profile?.academicQualifications?.length ?? 0} degrees`}
            to="/teacher/profile"
          />
          <DashboardActionCard
            title="Expertise"
            description="Maintain research interests, categories, and proficiency levels."
            icon={Lightbulb}
            tone="amber"
            stat={`${data?.expertiseCount ?? 0} areas`}
            to="/teacher/research"
            linkState={{ tab: 'expertise' }}
          />
          <DashboardActionCard
            title="Publications"
            description="Submit journals, DOIs, and track admin verification status."
            icon={BookOpen}
            tone="blue"
            stat={`${data?.publicationsCount ?? 0} entries`}
            to="/teacher/research"
            linkState={{ tab: 'publications' }}
          />
          <DashboardActionCard
            title="Supervisor Intake"
            description="Configure FYP supervision availability, slots, and topics."
            icon={UserCheck2}
            tone="purple"
            stat={supervisor?.isAvailableForSupervision ? `${openSlots} open` : 'Closed'}
            to="/teacher/supervisor-intake"
          />
          <DashboardActionCard
            title="FYP Proposals"
            description="Review student submissions with AI compatibility insights."
            icon={FileText}
            tone="blue"
            stat="Proposal Inbox"
            actionLabel="Review"
            to="/teacher/proposals"
          />
          <DashboardActionCard
            title="Supervised Projects"
            description="Monitor student project milestones and Kanban progress."
            icon={FolderGit2}
            tone="neutral"
            stat="Workspaces"
            actionLabel="Open"
            to="/teacher/projects"
          />
        </div>
      </div>
    </div>
  );
};
