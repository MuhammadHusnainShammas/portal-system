import React, { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { alumniService } from '../../services/alumniService.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { IAlumniProfile, UpsertAlumniProfilePayload } from '../../types/alumni.js';
import { Card, CardContent } from '../../components/ui/card.js';
import { Button } from '../../components/ui/button.js';
import { Badge } from '../../components/ui/badge.js';
import { UserAvatar } from '../../components/shared/UserAvatar.js';
import { FeedbackBanner } from '../../components/shared/FeedbackBanner.js';
import { FormModal } from '../../components/shared/FormModal.js';
import {
  Briefcase,
  Edit,
  Github,
  Globe,
  GraduationCap,
  Handshake,
  Linkedin,
  Mail,
  MapPin,
  Search,
  Users,
} from 'lucide-react';

const sanitizeExternalUrl = (raw?: string): string | undefined => {
  if (!raw || !raw.trim()) return undefined;
  const trimmed = raw.trim();
  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
};

export const AlumniDirectoryPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();

  const [search, setSearch] = useState('');
  const [cohortYear, setCohortYear] = useState<number | ''>('');
  const [selectedAlumni, setSelectedAlumni] = useState<IAlumniProfile | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Edit Profile Form State (for graduated alumni accounts)
  const [profileForm, setProfileForm] = useState<UpsertAlumniProfilePayload>({
    graduationYear: new Date().getFullYear(),
    degreeCompleted: '',
    currentCompany: '',
    currentRole: '',
    city: '',
    linkedInUrl: '',
    githubUrl: '',
    portfolioUrl: '',
    isAvailableForMentorship: false,
    isPublic: true,
    bio: '',
    skills: [],
  });
  const [skillsInput, setSkillsInput] = useState('');

  // Fetch public graduated alumni directory (limit 100 for instant real-time client filtering)
  const {
    data: directoryResponse,
    isLoading,
    isRefetching,
  } = useQuery({
    queryKey: ['alumniDirectory'],
    queryFn: () => alumniService.listAlumni({ limit: 100 }),
  });

  // Fetch personal alumni profile if user is GRADUATED
  const isGraduatedAccount = user?.status === 'GRADUATED';
  const { data: myProfile, refetch: refetchMyProfile } = useQuery({
    queryKey: ['myAlumniProfile'],
    queryFn: () => alumniService.getMyProfile(),
    enabled: Boolean(user && isGraduatedAccount),
  });

  // Upsert profile mutation
  const upsertMutation = useMutation({
    mutationFn: (payload: UpsertAlumniProfilePayload) => alumniService.upsertProfile(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alumniDirectory'] });
      refetchMyProfile();
      setIsEditModalOpen(false);
      setFeedback({ type: 'success', message: 'Alumni profile updated successfully!' });
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || err.message || 'Failed to save alumni profile',
      });
    },
  });

  const openEditModal = () => {
    if (myProfile) {
      setProfileForm({
        graduationYear: myProfile.graduationYear,
        degreeCompleted: myProfile.degreeCompleted,
        currentCompany: myProfile.currentCompany,
        currentRole: myProfile.currentRole,
        city: myProfile.city || '',
        linkedInUrl: myProfile.linkedInUrl || '',
        githubUrl: myProfile.githubUrl || '',
        portfolioUrl: myProfile.portfolioUrl || '',
        isAvailableForMentorship: Boolean(myProfile.isAvailableForMentorship),
        isPublic: myProfile.isPublic,
        bio: myProfile.bio || '',
        skills: myProfile.skills || [],
      });
      setSkillsInput(myProfile.skills?.join(', ') || '');
    } else {
      setProfileForm({
        graduationYear: new Date().getFullYear(),
        degreeCompleted: 'BS Computer Science',
        currentCompany: '',
        currentRole: '',
        city: '',
        linkedInUrl: '',
        githubUrl: '',
        portfolioUrl: '',
        isAvailableForMentorship: false,
        isPublic: true,
        bio: '',
        skills: [],
      });
      setSkillsInput('');
    }
    setIsEditModalOpen(true);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedSkills = skillsInput
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    upsertMutation.mutate({
      ...profileForm,
      skills: parsedSkills,
      graduationYear: Number(profileForm.graduationYear),
    });
  };

  // Defense-in-depth UI guard: strictly exclude non-graduated or non-public records
  const verifiedAlumni = useMemo(() => {
    const rawList = directoryResponse?.alumni || [];
    return rawList.filter((item) => {
      if (!item.isPublic) return false;
      const student = typeof item.studentId === 'object' ? item.studentId : null;
      if (!student) return false;
      if (student.status && student.status !== 'GRADUATED') return false;
      if (student.isProfilePublic === false) return false;
      return true;
    });
  }, [directoryResponse?.alumni]);

  // Dynamic cohort years sorted newest first (e.g., 2026, 2025, 2024)
  const cohortYearOptions = useMemo(() => {
    const fromBackend = directoryResponse?.availableCohortYears || [];
    const fromList = verifiedAlumni.map((a) => Number(a.graduationYear)).filter((y) => !Number.isNaN(y));
    const unique = Array.from(new Set([...fromBackend, ...fromList]));
    return unique.sort((a, b) => b - a);
  }, [directoryResponse?.availableCohortYears, verifiedAlumni]);

  // Real-time search & cohort year filtering
  const filteredAlumni = useMemo(() => {
    const q = search.trim().toLowerCase();
    return verifiedAlumni.filter((alumni) => {
      if (cohortYear && Number(alumni.graduationYear) !== Number(cohortYear)) {
        return false;
      }
      if (!q) return true;

      const student = typeof alumni.studentId === 'object' ? alumni.studentId : null;
      const fullName = student ? `${student.firstName} ${student.lastName}`.toLowerCase() : '';
      const haystack = [
        fullName,
        alumni.currentCompany || '',
        alumni.currentRole || '',
        alumni.degreeCompleted || '',
        alumni.city || '',
        ...(alumni.skills || []),
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [verifiedAlumni, cohortYear, search]);

  const selectedStudent =
    selectedAlumni && typeof selectedAlumni.studentId === 'object' ? selectedAlumni.studentId : null;

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-heading">
              Alumni Network &amp; Directory
            </h1>
            <span className="rounded-full border border-border bg-bg px-2.5 py-0.5 text-xs font-semibold text-heading">
              {filteredAlumni.length} {filteredAlumni.length === 1 ? 'Graduate' : 'Graduates'}
            </span>
          </div>
          <p className="mt-1 max-w-2xl text-xs sm:text-sm text-text">
            Explore graduated Riphah alumni career paths, mentorship availability, and industry connections across cohorts.
          </p>
        </div>

        {isGraduatedAccount && (
          <Button
            onClick={openEditModal}
            className="bg-main hover:bg-main-hover text-white font-semibold flex items-center gap-2 text-xs h-10 px-4 rounded-xl self-start sm:self-auto"
          >
            <Edit className="h-4 w-4" />
            {myProfile ? 'Update My Alumni Profile' : 'Create Alumni Profile'}
          </Button>
        )}
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Search & Cohort Year Filter Bar */}
      <div className="rounded-xl border border-border bg-card p-4 shadow-xs flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-text" />
          <input
            type="text"
            aria-label="Search alumni"
            placeholder="Search alumni by name, company, role, degree, city, or skill..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-border bg-card dark:bg-bg pl-9 pr-3 py-2 text-xs sm:text-sm text-heading placeholder:text-text focus:outline-none focus:ring-2 focus:ring-main/30 focus:border-main"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            aria-label="Filter by Cohort Year"
            value={cohortYear}
            onChange={(e) => setCohortYear(e.target.value ? Number(e.target.value) : '')}
            className="w-full sm:w-48 rounded-lg border border-border bg-card dark:bg-bg py-2 px-3 text-xs sm:text-sm font-medium text-heading focus:outline-none focus:ring-2 focus:ring-main/30 focus:border-main"
          >
            <option value="">All Cohort Years</option>
            {cohortYearOptions.map((yr) => (
              <option key={yr} value={yr}>
                Class of {yr}
              </option>
            ))}
          </select>

          {isRefetching && (
            <span className="text-xs text-main animate-pulse font-medium">Updating...</span>
          )}
        </div>
      </div>

      {/* Alumni Directory Table */}
      <Card className="border-border shadow-xs overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-bg text-[11px] font-semibold uppercase tracking-wider text-text">
                <tr>
                  <th className="py-3 px-4">Alumni</th>
                  <th className="py-3 px-4">Cohort</th>
                  <th className="py-3 px-4">Current Role &amp; Company</th>
                  <th className="py-3 px-4">Skills</th>
                  <th className="py-3 px-4">Mentorship</th>
                  <th className="py-3 px-4 text-right">Links &amp; Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-text">
                      Loading graduated alumni directory...
                    </td>
                  </tr>
                ) : filteredAlumni.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-text">
                      <Users className="mx-auto mb-2.5 h-8 w-8 text-text/50" />
                      <p className="text-sm font-bold text-heading">No Graduated Alumni Found</p>
                      <p className="mx-auto mt-1 max-w-md text-xs text-text">
                        {search || cohortYear
                          ? 'Try adjusting your search query or cohort year filter to discover other graduates.'
                          : 'No graduated alumni have published their public directory profiles yet.'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredAlumni.map((alumni) => {
                    const student = typeof alumni.studentId === 'object' ? alumni.studentId : null;
                    const firstName = student?.firstName || 'Alumni';
                    const lastName = student?.lastName || 'Member';
                    const fullName = `${firstName} ${lastName}`.trim();
                    const email = student?.email;

                    const linkedIn = sanitizeExternalUrl(alumni.linkedInUrl);
                    const github = sanitizeExternalUrl(alumni.githubUrl);
                    const portfolio = sanitizeExternalUrl(alumni.portfolioUrl);

                    const visibleSkills = (alumni.skills || []).slice(0, 3);
                    const extraSkillsCount = Math.max(0, (alumni.skills || []).length - visibleSkills.length);

                    return (
                      <tr
                        key={alumni._id}
                        className="transition-colors hover:bg-bg/50 dark:hover:bg-[#171717]"
                      >
                        {/* Alumni: Avatar + Name + Degree */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3 min-w-[200px]">
                            <UserAvatar
                              src={student?.avatarUrl}
                              firstName={firstName}
                              lastName={lastName}
                              name={fullName}
                              fallbackInitials="AL"
                              size="md"
                              className="border border-main/20"
                              fallbackClassName="bg-main/15 text-main font-bold"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-heading">{fullName}</p>
                              <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] font-medium text-text">
                                <GraduationCap className="h-3 w-3 shrink-0" />
                                <span className="truncate">{alumni.degreeCompleted}</span>
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Cohort Badge */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <Badge className="border border-main/20 bg-main/10 text-[10px] font-bold text-main">
                            Class of {alumni.graduationYear}
                          </Badge>
                        </td>

                        {/* Current Role & Company + City */}
                        <td className="py-3.5 px-4 min-w-[220px]">
                          <p className="flex items-center gap-1.5 font-semibold text-heading">
                            <Briefcase className="h-3.5 w-3.5 shrink-0 text-main" />
                            <span className="truncate">
                              {alumni.currentRole} &bull; {alumni.currentCompany}
                            </span>
                          </p>
                          {alumni.city && (
                            <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-text">
                              <MapPin className="h-3 w-3 shrink-0" />
                              <span className="truncate">{alumni.city}</span>
                            </p>
                          )}
                        </td>

                        {/* Compact Skills (max 3 + +N) */}
                        <td className="py-3.5 px-4">
                          {visibleSkills.length > 0 ? (
                            <div className="flex flex-wrap items-center gap-1 max-w-[220px]">
                              {visibleSkills.map((skill, idx) => (
                                <span
                                  key={`${skill}-${idx}`}
                                  className="rounded-md border border-border bg-bg px-2 py-0.5 text-[11px] font-medium text-heading/85 whitespace-nowrap"
                                >
                                  {skill}
                                </span>
                              ))}
                              {extraSkillsCount > 0 && (
                                <span className="rounded-md border border-border bg-card px-1.5 py-0.5 text-[10px] font-bold text-text">
                                  +{extraSkillsCount}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-text">—</span>
                          )}
                        </td>

                        {/* Mentorship Status */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {alumni.isAvailableForMentorship ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300">
                              <Handshake className="h-3 w-3" />
                              Available
                            </span>
                          ) : (
                            <span className="text-[11px] text-text">—</span>
                          )}
                        </td>

                        {/* Links & View Details */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                            {linkedIn && (
                              <a
                                href={linkedIn}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`${fullName} LinkedIn`}
                                title="LinkedIn Profile"
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-bg/70 text-main transition-colors hover:bg-main/10"
                              >
                                <Linkedin className="h-3.5 w-3.5" />
                              </a>
                            )}
                            {github && (
                              <a
                                href={github}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`${fullName} GitHub`}
                                title="GitHub Profile"
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-bg/70 text-heading transition-colors hover:bg-bg"
                              >
                                <Github className="h-3.5 w-3.5" />
                              </a>
                            )}
                            {portfolio && (
                              <a
                                href={portfolio}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`${fullName} Portfolio`}
                                title="Portfolio Website"
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-bg/70 text-heading transition-colors hover:bg-bg"
                              >
                                <Globe className="h-3.5 w-3.5" />
                              </a>
                            )}
                            {email && (
                              <a
                                href={`mailto:${email}`}
                                aria-label={`Email ${fullName}`}
                                title={`Email: ${email}`}
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-bg/70 text-text transition-colors hover:text-heading hover:bg-bg"
                              >
                                <Mail className="h-3.5 w-3.5" />
                              </a>
                            )}
                            <Button
                              variant="outline"
                              size="sm"
                              className="ml-1 h-8 text-xs font-semibold"
                              onClick={() => setSelectedAlumni(alumni)}
                            >
                              View Details
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Alumni Details Modal */}
      <FormModal
        isOpen={Boolean(selectedAlumni)}
        title={
          selectedStudent
            ? `${selectedStudent.firstName} ${selectedStudent.lastName}`
            : 'Alumni Profile'
        }
        subtitle={
          selectedAlumni
            ? `Class of ${selectedAlumni.graduationYear} • ${selectedAlumni.degreeCompleted}`
            : undefined
        }
        icon={<GraduationCap className="h-4 w-4 text-main" />}
        onClose={() => setSelectedAlumni(null)}
        maxWidthClass="max-w-xl"
      >
        {selectedAlumni && (
          <div className="space-y-4 text-xs sm:text-sm">
            {selectedAlumni.isAvailableForMentorship && (
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <Handshake className="h-3.5 w-3.5" />
                  Available for Student Mentorship
                </span>
              </div>
            )}

            <div className="rounded-xl border border-border bg-bg/60 p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-heading">
                <Briefcase className="h-4 w-4 shrink-0 text-main" />
                <span>
                  {selectedAlumni.currentRole} &bull; {selectedAlumni.currentCompany}
                </span>
              </div>
              {selectedAlumni.city && (
                <div className="flex items-center gap-2 text-text text-xs">
                  <MapPin className="h-4 w-4 shrink-0" />
                  <span>{selectedAlumni.city}</span>
                </div>
              )}
            </div>

            {selectedAlumni.bio && (
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-text">
                  About &amp; Experience
                </h4>
                <p className="rounded-lg border border-border bg-bg/40 p-3 text-xs leading-relaxed text-heading">
                  {selectedAlumni.bio}
                </p>
              </div>
            )}

            {selectedAlumni.skills && selectedAlumni.skills.length > 0 && (
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-text">
                  Skills &amp; Expertise
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {selectedAlumni.skills.map((skill, idx) => (
                    <span
                      key={`${skill}-${idx}`}
                      className="rounded-md border border-border bg-bg px-2.5 py-1 text-xs font-medium text-heading"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
              {sanitizeExternalUrl(selectedAlumni.linkedInUrl) && (
                <a
                  href={sanitizeExternalUrl(selectedAlumni.linkedInUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-main px-3.5 text-xs font-semibold text-white transition-colors hover:bg-main-hover"
                >
                  <Linkedin className="h-3.5 w-3.5" />
                  <span>LinkedIn</span>
                </a>
              )}
              {sanitizeExternalUrl(selectedAlumni.githubUrl) && (
                <a
                  href={sanitizeExternalUrl(selectedAlumni.githubUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-heading transition-colors hover:bg-bg"
                >
                  <Github className="h-3.5 w-3.5" />
                  <span>GitHub</span>
                </a>
              )}
              {sanitizeExternalUrl(selectedAlumni.portfolioUrl) && (
                <a
                  href={sanitizeExternalUrl(selectedAlumni.portfolioUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-heading transition-colors hover:bg-bg"
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>Portfolio</span>
                </a>
              )}
              {selectedStudent?.email && (
                <a
                  href={`mailto:${selectedStudent.email}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-heading transition-colors hover:bg-bg"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>Email</span>
                </a>
              )}
            </div>
          </div>
        )}
      </FormModal>

      {/* Edit Profile Modal (Graduated Alumni Only) */}
      <FormModal
        isOpen={isEditModalOpen}
        title={myProfile ? 'Update Alumni Profile' : 'Setup Alumni Profile'}
        subtitle="Share your career milestones and mentorship availability"
        icon={<GraduationCap className="h-4 w-4 text-main" />}
        onClose={() => setIsEditModalOpen(false)}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-heading mb-1">Graduation Year *</label>
              <input
                type="number"
                min="1970"
                max="2050"
                required
                value={profileForm.graduationYear}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, graduationYear: Number(e.target.value) })
                }
                className="w-full p-2 border border-border bg-card dark:bg-bg text-heading rounded-lg"
              />
            </div>

            <div>
              <label className="block font-semibold text-heading mb-1">Degree Completed *</label>
              <input
                type="text"
                required
                placeholder="e.g. BS Software Engineering"
                value={profileForm.degreeCompleted}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, degreeCompleted: e.target.value })
                }
                className="w-full p-2 border border-border bg-card dark:bg-bg text-heading rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-heading mb-1">Current Company *</label>
              <input
                type="text"
                required
                placeholder="e.g. Systems Limited"
                value={profileForm.currentCompany}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, currentCompany: e.target.value })
                }
                className="w-full p-2 border border-border bg-card dark:bg-bg text-heading rounded-lg"
              />
            </div>

            <div>
              <label className="block font-semibold text-heading mb-1">Current Role *</label>
              <input
                type="text"
                required
                placeholder="e.g. Software Engineer"
                value={profileForm.currentRole}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, currentRole: e.target.value })
                }
                className="w-full p-2 border border-border bg-card dark:bg-bg text-heading rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-heading mb-1">City / Location</label>
            <input
              type="text"
              placeholder="e.g. Lahore, Pakistan"
              value={profileForm.city || ''}
              onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
              className="w-full p-2 border border-border bg-card dark:bg-bg text-heading rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-heading mb-1">LinkedIn URL</label>
              <input
                type="url"
                placeholder="https://linkedin.com/in/..."
                value={profileForm.linkedInUrl || ''}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, linkedInUrl: e.target.value })
                }
                className="w-full p-2 border border-border bg-card dark:bg-bg text-heading rounded-lg"
              />
            </div>

            <div>
              <label className="block font-semibold text-heading mb-1">GitHub URL</label>
              <input
                type="url"
                placeholder="https://github.com/..."
                value={profileForm.githubUrl || ''}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, githubUrl: e.target.value })
                }
                className="w-full p-2 border border-border bg-card dark:bg-bg text-heading rounded-lg"
              />
            </div>

            <div>
              <label className="block font-semibold text-heading mb-1">Portfolio URL</label>
              <input
                type="url"
                placeholder="https://..."
                value={profileForm.portfolioUrl || ''}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, portfolioUrl: e.target.value })
                }
                className="w-full p-2 border border-border bg-card dark:bg-bg text-heading rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-heading mb-1">
              Skills &amp; Technologies (comma-separated)
            </label>
            <input
              type="text"
              placeholder="e.g. React, Node.js, Flutter, Python, AI/ML"
              value={skillsInput}
              onChange={(e) => setSkillsInput(e.target.value)}
              className="w-full p-2 border border-border bg-card dark:bg-bg text-heading rounded-lg"
            />
          </div>

          <div>
            <label className="block font-semibold text-heading mb-1">Bio &amp; Career Journey</label>
            <textarea
              rows={3}
              maxLength={1000}
              placeholder="Brief summary of your professional work..."
              value={profileForm.bio || ''}
              onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
              className="w-full p-2 border border-border bg-card dark:bg-bg text-heading rounded-lg"
            />
          </div>

          <div className="space-y-2 rounded-lg border border-border bg-bg/50 p-3">
            <label className="flex items-center gap-2 font-semibold text-heading cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(profileForm.isAvailableForMentorship)}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, isAvailableForMentorship: e.target.checked })
                }
                className="h-4 w-4 rounded text-main"
              />
              <span>Available for Student Mentorship</span>
            </label>

            <label className="flex items-center gap-2 font-semibold text-heading cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(profileForm.isPublic)}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, isPublic: e.target.checked })
                }
                className="h-4 w-4 rounded text-main"
              />
              <span>Publicly visible in university alumni directory</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsEditModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={upsertMutation.isPending}
              className="bg-main hover:bg-main-hover text-white"
            >
              {upsertMutation.isPending ? 'Saving...' : 'Save Profile'}
            </Button>
          </div>
        </form>
      </FormModal>
    </div>
  );
};
