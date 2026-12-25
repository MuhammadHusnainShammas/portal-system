import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowBigUp,
  ArrowLeft,
  BookOpen,
  Building2,
  Calendar,
  Clock,
  Edit3,
  ExternalLink,
  Github,
  Globe,
  GraduationCap,
  Hash,
  Linkedin,
  Lock,
  Mail,
  MessageSquare,
  MessagesSquare,
  Phone,
  User,
} from 'lucide-react';
import { studentService } from '../../services/studentService.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { FLAIR_BADGE_CLASSES, formatRelativeTime, getForumBasePath } from '../../components/forum/forumUi.js';
import { UserAvatar } from '../../components/shared/UserAvatar.js';
import { StudentBlockToggle } from '../../components/shared/StudentBlockToggle.js';
import { FeedbackBanner } from '../../components/shared/FeedbackBanner.js';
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

export const StudentProfilePage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { user: currentUser } = useAuthStore();
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const targetId = id || currentUser?.id || '';
  const isViewingRouteParam = Boolean(id);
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
    queryKey: ['studentProfile', targetId],
    queryFn: () => studentService.getStudentProfile(targetId),
    enabled: Boolean(targetId),
    retry: false,
  });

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
  const errCode = (error as any)?.response?.data?.code;
  const isPrivateBlocked = errStatus === 403 || errCode === 'PROFILE_PRIVATE';

  if (isPrivateBlocked) {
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

        <div className="rounded-xl border-2 border-border bg-card p-12 text-center shadow-xs space-y-3">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-bg text-heading">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold text-heading">Private Student Profile</h2>
          <p className="mx-auto max-w-md text-sm text-text">
            This profile is private — only faculty members and the student can view it.
          </p>
        </div>
      </div>
    );
  }

  if (isError || !profile) {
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

        <div className="rounded-xl border border-danger/30 bg-card p-10 text-center">
          <AlertCircle className="mx-auto mb-3 h-10 w-10 text-danger" />
          <h2 className="text-lg font-semibold text-heading">Student Profile Unavailable</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-text">
            {(error as any)?.response?.data?.message ||
              (error as Error)?.message ||
              'The requested student profile could not be loaded.'}
          </p>
        </div>
      </div>
    );
  }

  const displayName = profile.name || profile.rollNo || 'Student';
  const nameParts = displayName.trim().split(/\s+/).filter(Boolean);
  const avatarFirst = nameParts[0] || '';
  const avatarLast = nameParts.length > 1 ? nameParts[nameParts.length - 1] : '';

  const githubUrl = isSafeExternalUrl(profile.socialLinks?.github)
    ? profile.socialLinks.github
    : undefined;
  const linkedInUrl = isSafeExternalUrl(profile.socialLinks?.linkedin)
    ? profile.socialLinks.linkedin
    : undefined;
  const portfolioUrl = isSafeExternalUrl(profile.socialLinks?.portfolio)
    ? profile.socialLinks.portfolio
    : undefined;
  const hasSocialLinks = Boolean(githubUrl || linkedInUrl || portfolioUrl);

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      {/* Subtle Top-Left Back Link when viewing another student */}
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

      {toast && (
        <FeedbackBanner
          type={toast.type}
          message={toast.message}
          onDismiss={() => setToast(null)}
        />
      )}

      {/* Hero Card (strictly matching TeacherDetailPage / image_863243.png layout) */}
      <div className="rounded-xl border-2 border-border bg-card p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center min-w-0">
            <UserAvatar
              src={profile.avatarUrl}
              firstName={avatarFirst}
              lastName={avatarLast}
              name={displayName}
              fallbackInitials="ST"
              size="2xl"
            />

            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold tracking-tight text-heading sm:text-3xl">
                  {displayName}
                </h1>
              </div>

              <p className="text-sm font-medium text-text sm:text-base">
                {profile.rollNo} &bull; {profile.department} &bull; {profile.semester}
              </p>
            </div>
          </div>

          {profile.isOwnProfile ? (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start sm:self-center">
              <Link
                to="/student/profile/edit"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-heading transition-colors hover:bg-bg"
              >
                <Edit3 className="h-3.5 w-3.5 text-main" />
                <span>Update Profile</span>
              </Link>
            </div>
          ) : (
            (currentUser?.role === 'TEACHER' || currentUser?.role === 'ADMIN') && (
              <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start sm:self-center">
                <StudentBlockToggle
                  studentId={profile.id}
                  studentName={displayName}
                  initialBlocked={profile.isBlockedByViewer}
                  reason="Blocked from student profile"
                  onStatusChange={(_blocked, message) =>
                    setToast({ type: 'success', message })
                  }
                />
              </div>
            )
          )}
        </div>
      </div>

      {/* Two-Column Content Layout (~65% Left / ~35% Right) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN (~65% -> 8 cols on lg) */}
        <div className="space-y-6 lg:col-span-8">
          {/* 1. About Card */}
          <div className="rounded-xl border border-border bg-card p-6 shadow-xs">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-main" />
              <h2 className="text-base font-bold text-heading">About</h2>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-text">
              {profile.bio?.trim() || 'This student has not added a biography yet.'}
            </p>

            <hr className="my-5 border-border" />

            <div>
              <h3 className="text-sm font-semibold text-heading">Skills &amp; Interests</h3>
              {profile.skills && profile.skills.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {profile.skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full bg-bg px-3 py-1 text-xs font-medium text-heading/80"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs text-text">No skills or interests listed yet.</p>
              )}
            </div>
          </div>

          {/* 2. Forum Posts Card */}
          <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessagesSquare className="h-4 w-4 text-main" />
                <h2 className="text-base font-bold text-heading">Forum Posts</h2>
              </div>
              <span className="rounded-full bg-bg px-2.5 py-0.5 text-xs font-semibold text-text">
                {profile.forumPosts?.length || 0}
              </span>
            </div>

            {!profile.forumPosts || profile.forumPosts.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border bg-bg/50 p-8 text-center">
                <BookOpen className="mx-auto mb-2 h-8 w-8 text-text/50" />
                <p className="text-sm font-medium text-heading">No Forum Posts Yet</p>
                <p className="mt-1 text-xs text-text">
                  Discussions started by this student in the campus forum will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {profile.forumPosts.map((post) => (
                  <Link
                    key={post.id}
                    to={`${forumBase}/${post.id}`}
                    className="block rounded-xl border-2 border-border bg-card p-4 transition-colors hover:border-main/50"
                  >
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span
                        className={cn(
                          'rounded-full border px-2.5 py-0.5 text-[10px] font-bold',
                          FLAIR_BADGE_CLASSES[post.flair]
                        )}
                      >
                        {post.flair}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-heading hover:text-main">
                      {post.title}
                    </h3>
                    <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-text">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <ArrowBigUp className="h-3.5 w-3.5 text-main" />
                        {post.score} score
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MessageSquare className="h-3.5 w-3.5" />
                        {post.replyCount} {post.replyCount === 1 ? 'reply' : 'replies'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {formatRelativeTime(post.createdAt)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (~35% -> 4 cols on lg) */}
        <div className="space-y-6 lg:col-span-4">
          {/* 1. Academic Info Card (NO CGPA exposed) */}
          <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-heading">Academic Info</h2>

            <div className="space-y-3.5 text-xs">
              <div className="flex items-start gap-2.5">
                <Hash className="mt-0.5 h-4 w-4 shrink-0 text-text" />
                <div>
                  <p className="font-medium text-text">Roll Number</p>
                  <p className="font-mono text-sm font-semibold text-heading">{profile.rollNo}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-text" />
                <div>
                  <p className="font-medium text-text">Department</p>
                  <p className="text-sm font-semibold text-heading">{profile.department}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-text" />
                <div>
                  <p className="font-medium text-text">Program / Degree</p>
                  <p className="text-sm font-semibold text-heading">{profile.program}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-text" />
                <div>
                  <p className="font-medium text-text">Current Semester</p>
                  <p className="text-sm font-semibold text-heading">{profile.semester}</p>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Contact & Links Card */}
          <div className="rounded-xl border border-border bg-card p-6 shadow-xs">
            <h2 className="text-base font-bold text-heading">Contact &amp; Links</h2>

            <div className="mt-4 space-y-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-text" />
                <p className="truncate text-sm font-medium text-heading">
                  {profile.email || 'Hidden by privacy settings'}
                </p>
              </div>

              {profile.phone?.trim() && (
                <div className="flex min-w-0 items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-text" />
                  <p className="truncate text-sm font-medium text-heading">{profile.phone}</p>
                </div>
              )}
            </div>

            {hasSocialLinks && (
              <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
                {githubUrl && (
                  <a
                    href={githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-heading transition-colors hover:bg-bg"
                  >
                    <Github className="h-3.5 w-3.5 text-text" />
                    <span>GitHub</span>
                    <ExternalLink className="h-3 w-3 text-text" />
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
                    <ExternalLink className="h-3 w-3 text-text" />
                  </a>
                )}

                {portfolioUrl && (
                  <a
                    href={portfolioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-heading transition-colors hover:bg-bg"
                  >
                    <Globe className="h-3.5 w-3.5 text-text" />
                    <span>Portfolio</span>
                    <ExternalLink className="h-3 w-3 text-text" />
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
