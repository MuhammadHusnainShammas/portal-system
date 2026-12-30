import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Check,
  Clock,
  Copy,
  ExternalLink,
  FolderGit2,
  Github,
  GraduationCap,
  Linkedin,
  Lock,
  Mail,
  Send,
  User,
} from 'lucide-react';
import { facultyService } from '../../services/facultyService.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { isStudentSemester7 } from '../../utils/studentSemester.js';
import { ResearchProject, ResearchPublication } from '../../types/faculty.js';
import { UserAvatar } from '../../components/shared/UserAvatar.js';
import { ProfileForumPostsCard } from '../../components/shared/ProfileForumPostsCard.js';
import {
  SupervisorSlotBadge,
  computeSupervisorSlots,
} from '../../components/student/SupervisorSlotBadge.js';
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

export const TeacherDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const isSemester7 = isStudentSemester7(user);

  const [activeTab, setActiveTab] = useState<'publications' | 'projects'>('publications');
  const [copiedEmail, setCopiedEmail] = useState(false);

  const {
    data: supervisor,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['supervisorDetails', id],
    queryFn: () => facultyService.getSupervisorDetails(id!),
    enabled: Boolean(id),
  });

  const allInterests = useMemo(() => {
    if (!supervisor) return [];
    const collected = [
      ...(supervisor.supervisionAreas || []),
      ...(supervisor.expertise?.map((e) => e.expertiseName) || []),
      ...(supervisor.expertise?.flatMap((e) => e.researchKeywords || []) || []),
      ...(supervisor.preferredResearchTopics || []),
    ]
      .map((item) => item.trim())
      .filter(Boolean);

    return Array.from(new Set(collected));
  }, [supervisor]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="h-5 w-36 animate-pulse rounded bg-bg" />
        <div className="h-40 animate-pulse rounded-xl border-2 border-border bg-card p-6" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-80 animate-pulse rounded-xl border border-border bg-card lg:col-span-8" />
          <div className="h-80 animate-pulse rounded-xl border border-border bg-card lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (isError || !supervisor) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <Link
          to="/student/teachers"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-text transition-colors hover:text-heading"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Teachers
        </Link>

        <div className="rounded-xl border border-danger/30 bg-card p-10 text-center">
          <AlertCircle className="mx-auto mb-3 h-10 w-10 text-danger" />
          <h2 className="text-lg font-semibold text-heading">Teacher Profile Not Available</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-text">
            {(error as any)?.response?.data?.message ||
              (error as Error)?.message ||
              'The requested teacher profile could not be loaded.'}
          </p>
        </div>
      </div>
    );
  }

  const userObj = supervisor.userId;
  const teacher = supervisor.teacherProfileId;
  const firstName = userObj?.firstName || '';
  const lastName = userObj?.lastName || '';
  const fullName = `${firstName} ${lastName}`.trim() || 'Faculty Member';
  const designation = teacher?.designation || 'Faculty Supervisor';
  const departmentName = supervisor.departmentId?.name || 'Academic Department';
  const yearsExp = teacher?.yearsOfExperience ?? 0;
  const qualifications = teacher?.academicQualifications || [];
  const isPrivateRestricted = Boolean(supervisor.isPrivateRestricted);

  const heroTags = allInterests.slice(0, 3);
  const publications: ResearchPublication[] = supervisor.publications || [];
  const projects: ResearchProject[] =
    supervisor.featuredProjects || supervisor.ongoingProjects || [];

  const maxCapacity = supervisor.maximumSupervisionCapacity || 0;
  const currentLoad = supervisor.currentSupervisionLoad || 0;
  const { isFull } = computeSupervisorSlots(
    Boolean(supervisor.isAvailableForSupervision),
    currentLoad,
    maxCapacity,
    supervisor.availableSlots
  );

  const officialEmail = teacher?.contactEmail || userObj?.email || '';
  const teacherUserId = userObj?.id || userObj?._id;

  const scholarUrl = isSafeExternalUrl(teacher?.googleScholarUrl)
    ? teacher.googleScholarUrl
    : undefined;
  const githubUrl = isSafeExternalUrl(teacher?.githubUrl)
    ? teacher.githubUrl
    : undefined;
  const linkedInUrl = isSafeExternalUrl(teacher?.linkedInUrl)
    ? teacher.linkedInUrl
    : undefined;
  const hasSocialLinks = Boolean(scholarUrl || githubUrl || linkedInUrl);

  const handleCopyEmail = async () => {
    if (!officialEmail) return;
    try {
      await navigator.clipboard.writeText(officialEmail);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // Fallback ignored if clipboard permission unavailable
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Subtle Top-Left Back Link */}
      <div>
        <Link
          to="/student/teachers"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-text transition-colors hover:text-heading"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Teachers</span>
        </Link>
      </div>

      {/* Hero Card (Full width, white, rounded-xl, 2px border; no cover, no email, no room) */}
      <div className="rounded-xl border-2 border-border bg-card p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
          <UserAvatar
            src={teacher?.profilePhoto}
            firstName={firstName}
            lastName={lastName}
            name={fullName}
            fallbackInitials="TR"
            size="2xl"
          />

          <div className="min-w-0 flex-1 space-y-2">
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
            </div>
            <p className="text-sm font-medium text-text sm:text-base">
              {designation} &bull; {departmentName}
              {yearsExp > 0 ? ` • ${yearsExp} ${yearsExp === 1 ? 'yr' : 'yrs'} experience` : ''}
            </p>

            {heroTags.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {heroTags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-bg px-3 py-1 text-xs font-medium text-heading/80"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Two-Column Content Layout (~65% Left / ~35% Right) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN (~65% -> 8 cols on lg) */}
        <div className="space-y-6 lg:col-span-8">
          {/* 1. About & Research Interests Card (Bio hidden when Private; Research Interests always visible) */}
          <div className="rounded-xl border border-border bg-card p-6 shadow-xs">
            {!isPrivateRestricted && (
              <>
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-main" />
                  <h2 className="text-base font-bold text-heading">About</h2>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-text">
                  {teacher?.professionalSummary?.trim() ||
                    'This faculty member has not added a detailed biography yet.'}
                </p>

                <hr className="my-5 border-border" />
              </>
            )}

            <div>
              <h3 className="text-sm font-semibold text-heading">Research Interests</h3>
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
          </div>

          {/* 1b. Academic Qualifications (Always Visible) */}
          {qualifications.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-3">
              <div className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-main" />
                <h2 className="text-base font-bold text-heading">Academic Qualifications</h2>
              </div>
              <div className="divide-y divide-border">
                {qualifications.map((q, idx) => (
                  <div key={`${q.degreeTitle}-${idx}`} className="py-2.5 first:pt-0 last:pb-0">
                    <h3 className="text-sm font-bold text-heading">{q.degreeTitle}</h3>
                    <p className="mt-0.5 text-xs text-text">
                      {q.institution} &bull; {q.fieldOfStudy} ({q.graduationYear})
                      {q.country && ` • ${q.country}`}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 2. Tabbed Card: Published Literature & Research | Featured Projects */}
          <div className="rounded-xl border border-border bg-card p-6 shadow-xs">
            {/* Full-Width Segmented Pill Tab Switcher */}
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

            {/* Tab Content */}
            <div className="mt-5">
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
                              <h3 className="text-sm font-bold text-heading">
                                {pub.title}
                              </h3>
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
                  <p className="text-sm font-medium text-heading">
                    No Featured Projects Yet
                  </p>
                  <p className="mt-1 text-xs text-text">
                    Ongoing or completed research projects supervised by this faculty member will appear here.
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

          {/* 1b. Academic Qualifications (Always Visible) */}
          {qualifications.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-3">
              <div className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-main" />
                <h2 className="text-base font-bold text-heading">Academic Qualifications</h2>
              </div>
              <div className="divide-y divide-border">
                {qualifications.map((q, idx) => (
                  <div key={`${q.degreeTitle}-${idx}`} className="py-2.5 first:pt-0 last:pb-0">
                    <h3 className="text-sm font-bold text-heading">{q.degreeTitle}</h3>
                    <p className="mt-0.5 text-xs text-text">
                      {q.institution} &bull; {q.fieldOfStudy} ({q.graduationYear})
                      {q.country && ` • ${q.country}`}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN (~35% -> 4 cols on lg) */}
        <div className="space-y-6 lg:col-span-4">
          {/* 1. Supervision Availability Card */}
          <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-heading">
              Supervision Availability
            </h2>

            <SupervisorSlotBadge
              isAvailable={Boolean(supervisor.isAvailableForSupervision)}
              currentLoad={currentLoad}
              maxCapacity={maxCapacity}
              availableSlots={supervisor.availableSlots}
              showProgressBar
            />

            <button
              type="button"
              disabled={isFull || !teacherUserId || !isSemester7}
              title={!isSemester7 ? 'FYP proposals are only open to 7th Semester students' : undefined}
              onClick={() =>
                navigate('/student/proposals/new', {
                  state: { supervisorId: teacherUserId },
                })
              }
              className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-main px-4 text-xs font-semibold text-white transition-colors hover:bg-main-hover cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Propose FYP to This Supervisor</span>
            </button>
          </div>

          {/* 2. Contact & Office Hours Card (HIDDEN when Private) */}
          {!isPrivateRestricted && (
            <div className="rounded-xl border border-border bg-card p-6 shadow-xs">
            <h2 className="text-base font-bold text-heading">
              Contact &amp; Office Hours
            </h2>

            <div className="mt-4 space-y-4">
              {/* Email Row with Working Copy Button */}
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

              {/* Office Hours Row */}
              <div className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-text" />
                <div>
                  <p className="text-xs font-medium text-text">Office Hours</p>
                  <p className="text-sm font-medium text-heading">
                    {teacher?.officeHours?.trim() || 'By appointment via portal'}
                  </p>
                </div>
              </div>
            </div>

            {/* Bottom Social / Academic Link Buttons (Render ONLY links that exist) */}
            {hasSocialLinks && (
              <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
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

      {/* Forum Posts at bottom (HIDDEN when Private) */}
      {!isPrivateRestricted && (
        <ProfileForumPostsCard
          posts={supervisor.forumPosts || []}
          forumBasePath="/student/forum"
          emptyDescription="Discussions started by this faculty member in the campus forum will appear here."
        />
      )}
    </div>
  );
};
