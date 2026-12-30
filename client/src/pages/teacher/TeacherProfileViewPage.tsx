import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Briefcase,
  Building2,
  Check,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  FolderGit2,
  Github,
  Globe,
  GraduationCap,
  Hash,
  Linkedin,
  Lock,
  Mail,
  MapPin,
  Phone,
  Send,
  User,
} from 'lucide-react';
import { facultyService } from '../../services/facultyService.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { ResearchProject, ResearchPublication } from '../../types/faculty.js';
import { UserAvatar } from '../../components/shared/UserAvatar.js';
import { ProfileForumPostsCard } from '../../components/shared/ProfileForumPostsCard.js';
import { VerificationStatusBadge } from '../../components/teacher/VerificationStatusBadge.js';
import {
  SupervisorSlotBadge,
  computeSupervisorSlots,
} from '../../components/student/SupervisorSlotBadge.js';
import { getForumBasePath } from '../../components/forum/forumUi.js';
import { cn } from '../../utils/cn.js';

const isSafeExternalUrl = (url?: string): boolean => {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const EMPLOYMENT_LABELS: Record<string, string> = {
  FULL_TIME: 'Full-Time Faculty',
  PART_TIME: 'Part-Time Faculty',
  VISITING: 'Visiting Professor',
  ADJUNCT: 'Adjunct Faculty',
  CONTRACT: 'Contractual',
};

export const TeacherProfileViewPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { user: currentUser } = useAuthStore();

  const [activeTab, setActiveTab] = useState<'publications' | 'projects'>('publications');
  const [copiedEmail, setCopiedEmail] = useState(false);

  const isViewingRouteParam = Boolean(id);
  const targetId = id || currentUser?.id || '';
  const forumBase = getForumBasePath(
    currentUser?.role === 'TEACHER'
      ? '/teacher/forum'
      : currentUser?.role === 'ADMIN'
        ? '/admin/forum'
        : '/student/forum'
  );

  const {
    data: profile,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['teacherProfileView', targetId],
    queryFn: () => facultyService.getTeacherProfileById(targetId),
    enabled: Boolean(targetId),
    retry: false,
  });

  const allInterests = useMemo(() => {
    if (!profile) return [];
    const collected = [
      ...(profile.expertise?.map((e) => e.expertiseName) || []),
      ...(profile.expertise?.flatMap((e) => e.researchKeywords || []) || []),
      ...(profile.supervisor?.supervisionAreas || []),
      ...(profile.supervisor?.preferredResearchTopics || []),
    ]
      .map((item) => item.trim())
      .filter(Boolean);

    return Array.from(new Set(collected));
  }, [profile]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="h-40 animate-pulse rounded-xl border-2 border-border bg-card p-6" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-80 animate-pulse rounded-xl border border-border bg-card lg:col-span-8" />
          <div className="h-80 animate-pulse rounded-xl border border-border bg-card lg:col-span-4" />
        </div>
      </div>
    );
  }

  const errStatus = (error as any)?.response?.status;
  if (isError || !profile) {
    const isOwnTeacherSetupPending =
      !isViewingRouteParam && currentUser?.role === 'TEACHER' && errStatus === 404;

    return (
      <div className="mx-auto max-w-4xl space-y-4">
        {isViewingRouteParam && (
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-text transition-colors hover:text-heading cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
        )}

        <div className="rounded-xl border border-border bg-card p-10 text-center space-y-3 shadow-xs">
          <AlertCircle className="mx-auto h-10 w-10 text-main" />
          <h2 className="text-lg font-semibold text-heading">
            {isOwnTeacherSetupPending ? 'Complete Your Faculty Profile' : 'Teacher Profile Unavailable'}
          </h2>
          <p className="mx-auto max-w-md text-sm text-text">
            {isOwnTeacherSetupPending
              ? 'Your faculty profile has not been set up yet. Click below to add your academic qualifications, research summary, and contact details.'
              : (error as any)?.response?.data?.message ||
                (error as Error)?.message ||
                'The requested teacher profile could not be loaded.'}
          </p>
          {isOwnTeacherSetupPending && (
            <div className="pt-2">
              <Link
                to="/teacher/profile/edit"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Set Up Profile</span>
              </Link>
            </div>
          )}
        </div>
      </div>
    );
  }

  const userObj =
    typeof profile.userId === 'object' && profile.userId !== null ? profile.userId : null;
  const deptObj =
    typeof profile.departmentId === 'object' && profile.departmentId !== null
      ? profile.departmentId
      : null;

  const firstName = userObj?.firstName || (profile.isOwnProfile ? currentUser?.firstName : '') || '';
  const lastName = userObj?.lastName || (profile.isOwnProfile ? currentUser?.lastName : '') || '';
  const fullName = `${firstName} ${lastName}`.trim() || 'Faculty Member';
  const designation = profile.designation || 'Faculty Member';
  const departmentName = deptObj?.name || 'Academic Department';
  const yearsExp = profile.yearsOfExperience ?? 0;

  const targetUserId = userObj?.id || userObj?._id || (typeof profile.userId === 'string' ? profile.userId : '');
  const isOwnProfile = Boolean(
    profile.isOwnProfile ||
      (!isViewingRouteParam && currentUser?.role === 'TEACHER') ||
      (currentUser?.id && targetUserId && currentUser.id === targetUserId)
  );
  const isPrivateRestricted = Boolean(profile.isPrivateRestricted);

  const qualifications = profile.academicQualifications || [];
  const publications: ResearchPublication[] = profile.publications || [];
  const projects: ResearchProject[] = profile.projects || [];
  const supervisor = profile.supervisor;
  const forumPosts = profile.forumPosts || [];

  const maxCapacity = supervisor?.maximumSupervisionCapacity || 0;
  const currentLoad = supervisor?.currentSupervisionLoad || 0;
  const { isFull } = supervisor
    ? computeSupervisorSlots(
        Boolean(supervisor.isAvailableForSupervision),
        currentLoad,
        maxCapacity,
        supervisor.availableSlots
      )
    : { isFull: true };

  const officialEmail = profile.contactEmail || userObj?.email || '';
  const websiteUrl = isSafeExternalUrl(profile.personalWebsite) ? profile.personalWebsite : undefined;
  const scholarUrl = isSafeExternalUrl(profile.googleScholarUrl) ? profile.googleScholarUrl : undefined;
  const githubUrl = isSafeExternalUrl(profile.githubUrl) ? profile.githubUrl : undefined;
  const linkedInUrl = isSafeExternalUrl(profile.linkedInUrl) ? profile.linkedInUrl : undefined;
  const hasSocialLinks = Boolean(websiteUrl || scholarUrl || githubUrl || linkedInUrl);

  const handleCopyEmail = async () => {
    if (!officialEmail) return;
    try {
      await navigator.clipboard.writeText(officialEmail);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      {/* Subtle Top-Left Back Link when viewing another teacher */}
      {isViewingRouteParam && (
        <div>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-text transition-colors hover:text-heading cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
        </div>
      )}

      {/* Hero Card */}
      <div className="rounded-xl border-2 border-border bg-card p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center min-w-0">
            <UserAvatar
              src={profile.profilePhoto || userObj?.avatarUrl}
              firstName={firstName}
              lastName={lastName}
              name={fullName}
              fallbackInitials="TR"
              size="2xl"
            />

            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold tracking-tight text-heading sm:text-3xl">
                  {fullName}
                </h1>
                {isPrivateRestricted && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-border bg-bg px-2.5 py-0.5 text-xs font-semibold text-text">
                    <Lock className="h-3 w-3" />
                    Private Profile
                  </span>
                )}
                {isOwnProfile && (
                  <VerificationStatusBadge
                    status={profile.verificationStatus}
                    verifiedLabel="Verified"
                    rejectedLabel="Rejected"
                    pendingLabel="Pending"
                  />
                )}
              </div>

              <p className="text-sm font-medium text-text sm:text-base">
                {designation} &bull; {departmentName}
                {yearsExp > 0 ? ` • ${yearsExp} ${yearsExp === 1 ? 'yr' : 'yrs'} experience` : ''}
              </p>
            </div>
          </div>

          {isOwnProfile && (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start sm:self-center">
              <Link
                to="/teacher/profile/edit"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-heading transition-colors hover:bg-bg"
              >
                <Edit3 className="h-3.5 w-3.5 text-main" />
                <span>Update Profile</span>
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Main Two-Column Content Layout (~65% Left / ~35% Right) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN (8 cols) */}
        <div className="space-y-6 lg:col-span-8">
          {/* 1. About / Professional Summary (HIDDEN when Private) */}
          {!isPrivateRestricted && (
            <div className="rounded-xl border border-border bg-card p-6 shadow-xs">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-main" />
                <h2 className="text-base font-bold text-heading">About</h2>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-text">
                {profile.professionalSummary?.trim() ||
                  'This faculty member has not added a professional summary yet.'}
              </p>
            </div>
          )}

          {/* 2. Academic Qualifications (ALWAYS VISIBLE) */}
          <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-main" />
                <h2 className="text-base font-bold text-heading">Academic Qualifications</h2>
              </div>
              <span className="rounded-full bg-bg px-2.5 py-0.5 text-xs font-semibold text-text">
                {qualifications.length}
              </span>
            </div>

            {qualifications.length === 0 ? (
              <p className="text-xs text-text">No academic qualifications listed yet.</p>
            ) : (
              <div className="divide-y divide-border">
                {qualifications.map((q, idx) => (
                  <div key={`${q.degreeTitle}-${idx}`} className="py-3 first:pt-0 last:pb-0">
                    <h3 className="text-sm font-bold text-heading">{q.degreeTitle}</h3>
                    <p className="mt-0.5 text-xs text-text">
                      {q.institution} &bull; {q.fieldOfStudy} ({q.graduationYear})
                      {q.country && ` • ${q.country}`}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. Research Interests & Literature / Projects (ALWAYS VISIBLE) */}
          <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-5">
            <div>
              <h2 className="text-base font-bold text-heading">Research Interests</h2>
              {allInterests.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {allInterests.map((interest) => (
                    <span
                      key={interest}
                      className="rounded-full bg-bg px-3 py-1 text-xs font-medium text-heading/80"
                    >
                      {interest}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs text-text">
                  No specific research interests listed yet.
                </p>
              )}
            </div>

            <hr className="border-border" />

            {/* Segmented Pill Tab Switcher */}
            <div className="grid grid-cols-2 rounded-xl bg-bg p-1">
              <button
                type="button"
                onClick={() => setActiveTab('publications')}
                className={cn(
                  'flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all sm:text-sm cursor-pointer',
                  activeTab === 'publications'
                    ? 'bg-card text-heading shadow-xs'
                    : 'text-text hover:text-heading'
                )}
              >
                <BookOpen className="h-4 w-4 shrink-0" />
                <span className="truncate">Published Literature &amp; Research</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('projects')}
                className={cn(
                  'flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all sm:text-sm cursor-pointer',
                  activeTab === 'projects'
                    ? 'bg-card text-heading shadow-xs'
                    : 'text-text hover:text-heading'
                )}
              >
                <FolderGit2 className="h-4 w-4 shrink-0" />
                <span className="truncate">Featured Projects</span>
              </button>
            </div>

            <div>
              {activeTab === 'publications' ? (
                publications.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border bg-bg/50 p-8 text-center">
                    <BookOpen className="mx-auto mb-2 h-8 w-8 text-text/50" />
                    <p className="text-sm font-medium text-heading">
                      No Published Literature Yet
                    </p>
                    <p className="mt-1 text-xs text-text">
                      Verified research papers and journal articles will appear here once published.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {publications.map((pub) => {
                      const pubLink = isSafeExternalUrl(pub.publicationUrl)
                        ? pub.publicationUrl
                        : pub.doi
                          ? `https://doi.org/${pub.doi.replace(/^https?:\/\/doi\.org\//i, '')}`
                          : undefined;

                      return (
                        <div key={pub.id || pub._id} className="py-4 first:pt-0 last:pb-0">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <h3 className="text-sm font-bold text-heading">{pub.title}</h3>
                              <p className="mt-1 text-xs text-text">
                                {pub.journalOrConference} &bull; {pub.publicationYear}
                                {pub.authors?.length > 0 && ` • ${pub.authors.join(', ')}`}
                              </p>
                            </div>

                            {pubLink && (
                              <a
                                href={pubLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Open publication: ${pub.title}`}
                                title="Open Publication"
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-text transition-colors hover:bg-bg hover:text-main"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            )}
                          </div>

                          {pub.abstract && (
                            <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-text">
                              {pub.abstract}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )
              ) : projects.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border bg-bg/50 p-8 text-center">
                  <FolderGit2 className="mx-auto mb-2 h-8 w-8 text-text/50" />
                  <p className="text-sm font-medium text-heading">No Featured Projects Yet</p>
                  <p className="mt-1 text-xs text-text">
                    Ongoing or completed research projects will appear here once added.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {projects.map((proj) => {
                    const projectTags = [
                      proj.researchArea,
                      proj.role,
                      proj.status,
                      proj.fundingOrganization,
                    ].filter((t): t is string => Boolean(t && t.trim()));

                    const validProjUrl = isSafeExternalUrl(proj.projectUrl)
                      ? proj.projectUrl
                      : undefined;

                    return (
                      <div key={proj.id || proj._id} className="py-4 first:pt-0 last:pb-0">
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="text-sm font-bold text-heading">{proj.title}</h3>
                          {validProjUrl && (
                            <a
                              href={validProjUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Open project: ${proj.title}`}
                              title="Open Project Link"
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-text transition-colors hover:bg-bg hover:text-main"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-text">
                          {proj.description}
                        </p>
                        {projectTags.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {projectTags.map((tag) => (
                              <span
                                key={tag}
                                className="rounded-full bg-bg px-2.5 py-0.5 text-[11px] font-medium text-heading/80"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (4 cols) */}
        <div className="space-y-6 lg:col-span-4">
          {/* 1. Faculty & Academic Info Card (ALWAYS VISIBLE) */}
          <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-heading">Faculty &amp; Academic Info</h2>

            <div className="space-y-3.5 text-xs">
              <div className="flex items-start gap-2.5">
                <Hash className="mt-0.5 h-4 w-4 shrink-0 text-text" />
                <div>
                  <p className="font-medium text-text">Employee ID</p>
                  <p className="font-mono text-sm font-semibold text-heading">
                    {profile.employeeId || userObj?.identifier || 'Not Assigned'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-text" />
                <div>
                  <p className="font-medium text-text">Department</p>
                  <p className="text-sm font-semibold text-heading">{departmentName}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-text" />
                <div>
                  <p className="font-medium text-text">Designation &amp; Role</p>
                  <p className="text-sm font-semibold text-heading">
                    {designation} ({EMPLOYMENT_LABELS[profile.employmentType] || 'Faculty'})
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-text" />
                <div>
                  <p className="font-medium text-text">Academic Experience</p>
                  <p className="text-sm font-semibold text-heading">
                    {yearsExp} {yearsExp === 1 ? 'Year' : 'Years'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Supervision Availability Card (ALWAYS VISIBLE) */}
          <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-heading">Supervision Info</h2>

            {supervisor && supervisor.isActive ? (
              <>
                <SupervisorSlotBadge
                  isAvailable={Boolean(supervisor.isAvailableForSupervision)}
                  currentLoad={currentLoad}
                  maxCapacity={maxCapacity}
                  availableSlots={supervisor.availableSlots}
                  showProgressBar
                />

                {supervisor.eligibleDegreeLevels?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {supervisor.eligibleDegreeLevels.map((lvl) => (
                      <span
                        key={lvl}
                        className="rounded-full bg-bg px-2.5 py-0.5 text-[11px] font-medium text-heading/80"
                      >
                        {lvl}
                      </span>
                    ))}
                  </div>
                )}

                {currentUser?.role === 'STUDENT' && targetUserId && (
                  <button
                    type="button"
                    disabled={isFull}
                    onClick={() =>
                      navigate('/student/proposals/new', {
                        state: { supervisorId: targetUserId },
                      })
                    }
                    className="mt-2 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-main px-4 text-xs font-semibold text-white transition-colors hover:bg-main-hover cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Propose FYP to This Supervisor</span>
                  </button>
                )}
              </>
            ) : (
              <p className="text-xs text-text">
                Not currently designated as an FYP Supervisor.
              </p>
            )}
          </div>

          {/* 3. Contact & Links Card (HIDDEN when Private) */}
          {!isPrivateRestricted && (
            <div className="rounded-xl border border-border bg-card p-6 shadow-xs">
              <h2 className="text-base font-bold text-heading">Contact &amp; Links</h2>

              <div className="mt-4 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-text" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-text">Official Email</p>
                      <p className="truncate text-sm font-medium text-heading">
                        {officialEmail || 'Not available'}
                      </p>
                    </div>
                  </div>

                  {officialEmail && (
                    <button
                      type="button"
                      onClick={handleCopyEmail}
                      className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-heading transition-colors hover:bg-bg cursor-pointer"
                    >
                      {copiedEmail ? (
                        <>
                          <Check className="h-3 w-3 text-success" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3 text-text" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {profile.contactNumber?.trim() && (
                  <div className="flex items-start gap-2.5">
                    <Phone className="mt-0.5 h-4 w-4 shrink-0 text-text" />
                    <div>
                      <p className="text-xs font-medium text-text">Contact Number</p>
                      <p className="text-sm font-medium text-heading">{profile.contactNumber}</p>
                    </div>
                  </div>
                )}

                {profile.officeLocation?.trim() && (
                  <div className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-text" />
                    <div>
                      <p className="text-xs font-medium text-text">Office Location</p>
                      <p className="text-sm font-medium text-heading">{profile.officeLocation}</p>
                    </div>
                  </div>
                )}

                <div className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-text" />
                  <div>
                    <p className="text-xs font-medium text-text">Office Hours</p>
                    <p className="text-sm font-medium text-heading">
                      {profile.officeHours?.trim() || 'By appointment via portal'}
                    </p>
                  </div>
                </div>
              </div>

              {hasSocialLinks && (
                <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
                  {websiteUrl && (
                    <a
                      href={websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-heading transition-colors hover:bg-bg"
                    >
                      <Globe className="h-3.5 w-3.5 text-text" />
                      <span>Website</span>
                    </a>
                  )}
                  {scholarUrl && (
                    <a
                      href={scholarUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-heading transition-colors hover:bg-bg"
                    >
                      <GraduationCap className="h-3.5 w-3.5 text-text" />
                      <span>Google Scholar</span>
                    </a>
                  )}
                  {githubUrl && (
                    <a
                      href={githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-heading transition-colors hover:bg-bg"
                    >
                      <Github className="h-3.5 w-3.5 text-text" />
                      <span>GitHub</span>
                    </a>
                  )}
                  {linkedInUrl && (
                    <a
                      href={linkedInUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-heading transition-colors hover:bg-bg"
                    >
                      <Linkedin className="h-3.5 w-3.5 text-text" />
                      <span>LinkedIn</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Forum Posts at the very end/bottom (HIDDEN when Private) */}
      {!isPrivateRestricted && (
        <ProfileForumPostsCard
          posts={forumPosts}
          forumBasePath={forumBase}
          emptyDescription="Discussions started by this faculty member in the campus forum will appear here."
        />
      )}
    </div>
  );
};
