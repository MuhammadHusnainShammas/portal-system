import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Plus,
  Save,
  Search,
  Send,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { proposalService } from '../../services/proposalService.js';
import { facultyService } from '../../services/facultyService.js';
import { InviteStudentOption, userService } from '../../services/userService.js';
import { cn } from '../../utils/cn.js';

const PRESET_TECHNOLOGIES = [
  'Python',
  'JavaScript',
  'TypeScript',
  'React',
  'Node.js',
  'Express',
  'MongoDB',
  'Machine Learning',
  'Flutter',
  'PostgreSQL',
  'Docker',
  'Firebase',
  'PyTorch',
  'Tailwind CSS',
  'Linux',
];

const CATEGORIES = [
  'Web Development',
  'Artificial Intelligence',
  'Cybersecurity',
  'Mobile Development',
  'Data Science',
  'Cloud & DevOps',
  'Software Engineering',
  'IoT & Embedded',
];

const STEPS = [
  { num: 1, title: 'Project Details', desc: 'Title, summary, technologies' },
  { num: 2, title: 'Select Supervisor', desc: 'AI-matched faculty' },
  { num: 3, title: 'Invite Students', desc: 'Build your team' },
  { num: 4, title: 'Review & Send', desc: 'Check everything first' },
];

const getInitials = (first?: string, last?: string): string => {
  const f = (first || '').trim()[0] || '';
  const l = (last || '').trim()[0] || '';
  return (f + l).toUpperCase() || 'TR';
};

export const ProposalWizardPage: React.FC = () => {
  const { id: editingId } = useParams<{ id: string }>();
  const isEditMode = Boolean(editingId);
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const preselectedSupervisorId =
    (location.state as { supervisorId?: string } | null)?.supervisorId || '';

  const [step, setStep] = useState<number>(1);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Web Development');
  const [summary, setSummary] = useState('');
  const [technologies, setTechnologies] = useState<string[]>([]);
  const [customTechInput, setCustomTechInput] = useState('');
  const [targetTeacherId, setTargetTeacherId] = useState<string>(preselectedSupervisorId);
  const [invitedStudents, setInvitedStudents] = useState<InviteStudentOption[]>([]);

  const [supervisorSearch, setSupervisorSearch] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [loadedProposalStatus, setLoadedProposalStatus] = useState<string | null>(null);
  const [revisionFeedback, setRevisionFeedback] = useState<string | null>(null);

  // Fetch existing proposal if editing a DRAFT or REVISION_REQUESTED
  const { data: existingProposal, isLoading: loadingExisting } = useQuery({
    queryKey: ['proposalDetail', editingId],
    queryFn: () => proposalService.getProposalById(editingId!),
    enabled: Boolean(editingId),
  });

  useEffect(() => {
    if (!existingProposal) return;
    setTitle(existingProposal.title || '');
    setCategory(existingProposal.category || 'Web Development');
    setSummary((existingProposal.summary || existingProposal.abstract || '').slice(0, 500));
    setTechnologies(existingProposal.technologies || []);
    const tId = existingProposal.targetTeacherId?.id || existingProposal.targetTeacherId?._id || '';
    if (tId) setTargetTeacherId(tId);
    setLoadedProposalStatus(existingProposal.status);
    setRevisionFeedback(existingProposal.revisionFeedback || null);

    if (existingProposal.invitedStudents && existingProposal.invitedStudents.length > 0) {
      const mapped: InviteStudentOption[] = existingProposal.invitedStudents
        .filter((inv) => inv.studentId)
        .map((inv) => ({
          id: inv.studentId.id || inv.studentId._id || '',
          firstName: inv.studentId.firstName,
          lastName: inv.studentId.lastName,
          email: inv.studentId.email,
          identifier: inv.studentId.identifier,
          isBusyInActiveFyp: false,
        }))
        .filter((s) => Boolean(s.id));
      setInvitedStudents(mapped);
    }
  }, [existingProposal]);

  // Check student's proposals for Single Active Proposal Lock
  const { data: myProposals = [] } = useQuery({
    queryKey: ['myProposals'],
    queryFn: () => proposalService.getMyProposals(),
  });

  const activeBlockingProposal = useMemo(
    () =>
      myProposals.find(
        (p) =>
          p.id !== editingId &&
          (p.status === 'AWAITING_TEAM_APPROVAL' ||
            p.status === 'PENDING' ||
            p.status === 'REVISION_REQUESTED' ||
            p.status === 'ACCEPTED')
      ),
    [myProposals, editingId]
  );

  // Fetch supervisors (backend automatically filters out teachers who blocked this student)
  const { data: supervisorsData, isLoading: loadingSupervisors } = useQuery({
    queryKey: ['wizardSupervisors', supervisorSearch],
    queryFn: () =>
      facultyService.listSupervisors({
        isAvailable: true,
        search: supervisorSearch.trim() || undefined,
        limit: 50,
      }),
  });

  const supervisors = supervisorsData?.supervisors || [];

  // Fetch students for Step 3 teammate search
  const { data: searchedStudents = [], isLoading: loadingStudents } = useQuery({
    queryKey: ['wizardStudentsSearch', studentSearch],
    queryFn: () => userService.searchStudentsForInvite(studentSearch.trim() || undefined),
    enabled: step === 3,
  });

  const selectedSupervisorObj = useMemo(
    () =>
      supervisors.find(
        (s) => (s.userId?.id || s.userId?._id) === targetTeacherId
      ) || null,
    [supervisors, targetTeacherId]
  );

  const toggleTechnology = (tech: string) => {
    setTechnologies((prev) =>
      prev.includes(tech) ? prev.filter((item) => item !== tech) : [...prev, tech]
    );
  };

  const handleAddCustomTech = () => {
    const cleaned = customTechInput.trim();
    if (!cleaned) return;
    if (!technologies.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      setTechnologies((prev) => [...prev, cleaned]);
    }
    setCustomTechInput('');
  };

  const toggleInviteStudent = (student: InviteStudentOption) => {
    if (student.isBusyInActiveFyp) return;
    setInvitedStudents((prev) => {
      const exists = prev.some((s) => s.id === student.id);
      return exists ? prev.filter((s) => s.id !== student.id) : [...prev, student];
    });
  };

  const saveOrSendMutation = useMutation({
    mutationFn: async (mode: 'DRAFT' | 'SEND') => {
      const invitedIds = invitedStudents.map((s) => s.id);
      const projectType = invitedIds.length > 0 ? 'Team FYP' : 'Individual FYP';

      if (isEditMode && editingId) {
        return proposalService.updateProposal(editingId, {
          action: mode === 'SEND' ? 'SEND' : 'SAVE_DRAFT',
          title: title.trim(),
          summary: summary.trim(),
          abstract: summary.trim(),
          category,
          projectType,
          technologies,
          targetTeacherId: targetTeacherId || null,
          invitedStudentIds: invitedIds,
        });
      }

      return proposalService.submitProposal({
        status: mode === 'SEND' ? 'PENDING' : 'DRAFT',
        title: title.trim(),
        summary: summary.trim(),
        abstract: summary.trim(),
        category,
        projectType,
        technologies,
        targetTeacherId: targetTeacherId || undefined,
        invitedStudentIds: invitedIds,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myProposals'] });
      queryClient.invalidateQueries({ queryKey: ['myTeamInvites'] });
      navigate('/student/proposals');
    },
    onError: (err: any) => {
      setFormError(
        err?.response?.data?.message || err?.message || 'Unable to save or submit proposal.'
      );
    },
  });

  const validateStep = (currentStep: number): boolean => {
    setFormError(null);
    if (currentStep === 1) {
      if (title.trim().length < 5) {
        setFormError('Project title must be at least 5 characters long.');
        return false;
      }
      if (summary.trim().length < 10) {
        setFormError('Please enter a short summary of at least 10 characters.');
        return false;
      }
      if (technologies.length === 0) {
        setFormError('Please select or add at least one technology.');
        return false;
      }
    } else if (currentStep === 2) {
      if (!targetTeacherId) {
        setFormError('Please select a target faculty supervisor to continue.');
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateStep(step)) return;
    if (step < 4) {
      setStep((s) => s + 1);
    } else {
      if (activeBlockingProposal) {
        setFormError(
          `You already have an active proposal ("${activeBlockingProposal.title}"). You can still Save as Draft.`
        );
        return;
      }
      saveOrSendMutation.mutate('SEND');
    }
  };

  const handleSaveDraft = () => {
    setFormError(null);
    if (title.trim().length < 5) {
      setFormError('Please enter a project title (at least 5 characters) to save a draft.');
      return;
    }
    saveOrSendMutation.mutate('DRAFT');
  };

  if (loadingExisting) {
    return (
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="h-24 animate-pulse rounded-xl border border-border bg-card" />
        <div className="h-96 animate-pulse rounded-xl border-2 border-border bg-card" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      {/* Revision Banner when editing REVISION_REQUESTED proposal */}
      {loadedProposalStatus === 'REVISION_REQUESTED' && revisionFeedback && (
        <div className="flex items-start gap-3 rounded-xl border border-main/30 bg-main/5 p-4 text-xs">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-main" />
          <div>
            <p className="font-bold text-main">Supervisor Requested Revisions</p>
            <p className="mt-1 text-heading leading-relaxed">{revisionFeedback}</p>
          </div>
        </div>
      )}

      {/* Post-Acceptance Lock Banner across all wizard steps */}
      {activeBlockingProposal?.status === 'ACCEPTED' && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-danger/30 bg-danger/10 p-4 text-xs sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
            <div>
              <p className="font-bold text-danger">Proposal Creation Locked (Accepted Project)</p>
              <p className="mt-0.5 text-heading">
                You are already part of an accepted FYP project (&ldquo;{activeBlockingProposal.title}&rdquo;).
                Creating or submitting new proposals is locked.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/student/project')}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-main px-4 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer"
          >
            <span>Go to Project Workspace</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Top 4-Step Stepper Card */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          {STEPS.map((s, idx) => {
            const isActive = step === s.num;
            const isCompleted = step > s.num;
            const canJump = isCompleted || s.num <= step;

            return (
              <button
                key={s.num}
                type="button"
                disabled={!canJump}
                onClick={() => canJump && setStep(s.num)}
                className={cn(
                  'relative flex items-center gap-3 text-left transition-opacity',
                  canJump ? 'cursor-pointer' : 'cursor-default opacity-60'
                )}
              >
                <div
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors',
                    isActive
                      ? 'bg-main text-white shadow-xs'
                      : isCompleted
                        ? 'bg-success text-white'
                        : 'border border-border bg-bg text-text'
                  )}
                >
                  {isCompleted ? <Check className="h-4 w-4" /> : s.num}
                </div>

                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      'truncate text-xs font-bold',
                      isActive ? 'text-main' : 'text-heading'
                    )}
                  >
                    {s.title}
                  </p>
                  <p className="truncate text-[11px] text-text">{s.desc}</p>
                </div>

                {idx < STEPS.length - 1 && (
                  <div className="hidden h-0.5 w-6 bg-border xl:block" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Step Content Card */}
      <div className="rounded-xl border-2 border-border bg-card p-6 sm:p-8 shadow-xs">
        {/* Error Alert */}
        {formError && (
          <div className="mb-5 flex items-center gap-2.5 rounded-lg border border-danger/30 bg-danger/10 p-3 text-xs font-medium text-danger">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        {/* STEP 1 OF 4 — Project details */}
        {step === 1 && (
          <div className="space-y-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-main">
                Step 1 of 4
              </p>
              <h2 className="mt-1 text-xl font-bold text-heading">Project details</h2>
              <p className="mt-1 text-xs text-text">
                Provide a clear project title, concise summary, and the core technologies you plan to use.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="sm:col-span-8">
                <label className="mb-1.5 block text-xs font-semibold text-heading">
                  Project title <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. AI-Powered Smart Campus Navigation & Scheduling System"
                  className="h-10 w-full rounded-lg border border-border px-3.5 text-sm text-heading"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="mb-1.5 block text-xs font-semibold text-heading">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border px-3 text-sm text-heading"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-heading">
                Small summary <span className="text-danger">*</span>
              </label>
              <textarea
                rows={4}
                maxLength={500}
                value={summary}
                onChange={(e) => setSummary(e.target.value.slice(0, 500))}
                placeholder="Briefly describe the problem your FYP solves, key features, and expected outcome..."
                className="w-full rounded-lg border border-border p-3.5 text-sm text-heading"
              />
              <div className="mt-1 flex justify-end">
                <span className="text-[11px] font-medium text-text">
                  {summary.length} / 500 characters
                </span>
              </div>
            </div>

            <div className="space-y-3">
              <label className="block text-xs font-semibold text-heading">
                Technologies <span className="text-danger">*</span>
              </label>

              {/* Quick-select toggle pills */}
              <div className="flex flex-wrap gap-2">
                {PRESET_TECHNOLOGIES.map((tech) => {
                  const selected = technologies.includes(tech);
                  return (
                    <button
                      key={tech}
                      type="button"
                      onClick={() => toggleTechnology(tech)}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                        selected
                          ? 'bg-main text-white shadow-xs'
                          : 'border border-border bg-card text-text hover:border-main hover:text-heading'
                      )}
                    >
                      <span>{selected ? '✓' : '+'}</span>
                      <span>{tech}</span>
                    </button>
                  );
                })}
              </div>

              {/* Custom technology input */}
              <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                <input
                  type="text"
                  value={customTechInput}
                  onChange={(e) => setCustomTechInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomTech();
                    }
                  }}
                  placeholder="Another technology? e.g. Biopython, Laravel, Unity"
                  className="h-10 flex-1 rounded-lg border border-border px-3.5 text-xs text-heading"
                />
                <button
                  type="button"
                  onClick={handleAddCustomTech}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading transition-colors hover:bg-bg cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add technology</span>
                </button>
              </div>

              {/* Selected technologies preview box */}
              <div className="rounded-xl border border-border bg-bg p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-text">
                  SELECTED TECHNOLOGIES &middot; {technologies.length}
                </p>

                {technologies.length === 0 ? (
                  <p className="mt-2 text-xs italic text-text">Nothing selected yet.</p>
                ) : (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {technologies.map((tech) => (
                      <span
                        key={tech}
                        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold text-heading"
                      >
                        <span>{tech}</span>
                        <button
                          type="button"
                          onClick={() => toggleTechnology(tech)}
                          aria-label={`Remove ${tech}`}
                          className="text-text hover:text-danger cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* STEP 2 OF 4 — Select Supervisor */}
        {step === 2 && (
          <div className="space-y-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-main">
                Step 2 of 4
              </p>
              <h2 className="mt-1 text-xl font-bold text-heading">Select Supervisor</h2>
              <p className="mt-1 text-xs text-text">
                Choose one available faculty supervisor to review and mentor your project proposal.
              </p>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text" />
              <input
                type="text"
                value={supervisorSearch}
                onChange={(e) => setSupervisorSearch(e.target.value)}
                placeholder="Search teachers by name, department, or research area..."
                className="h-10 w-full rounded-lg border border-border pl-10 pr-3 text-sm text-heading"
              />
            </div>

            {loadingSupervisors ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-28 animate-pulse rounded-xl border border-border bg-bg" />
                ))}
              </div>
            ) : supervisors.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-bg/50 p-10 text-center">
                <Users className="mx-auto mb-2 h-8 w-8 text-text/40" />
                <p className="text-sm font-semibold text-heading">No Available Supervisors Found</p>
                <p className="mt-1 text-xs text-text">
                  Try adjusting your search or verify available supervisors in the Teachers directory.
                </p>
              </div>
            ) : (
              <div className="grid max-h-[26rem] grid-cols-1 gap-3 overflow-y-auto pr-1 md:grid-cols-2">
                {supervisors.map((sup) => {
                  const teacherUserId = sup.userId?.id || sup.userId?._id || '';
                  const isSelected = targetTeacherId === teacherUserId;
                  const maxCap = sup.maximumSupervisionCapacity ?? 5;
                  const remaining =
                    sup.availableSlots ??
                    (sup.isAvailableForSupervision
                      ? Math.max(0, maxCap - (sup.currentSupervisionLoad || 0))
                      : 0);
                  const isFull = !sup.isAvailableForSupervision || remaining <= 0;
                  const isLimited = !isFull && remaining <= 2;

                  return (
                    <button
                      key={sup.id}
                      type="button"
                      disabled={isFull}
                      onClick={() => !isFull && setTargetTeacherId(teacherUserId)}
                      className={cn(
                        'flex flex-col justify-between rounded-xl p-4 text-left transition-all',
                        isFull
                          ? 'cursor-not-allowed border border-border bg-bg/50 opacity-65'
                          : isSelected
                            ? 'cursor-pointer border-2 border-main bg-main/5 ring-2 ring-main/15'
                            : 'cursor-pointer border border-border bg-card hover:border-main/50'
                      )}
                    >
                      <div className="flex w-full items-start justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-bg text-xs font-bold text-heading">
                            {getInitials(sup.userId?.firstName, sup.userId?.lastName)}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-heading">
                              {sup.userId?.firstName} {sup.userId?.lastName}
                            </p>
                            <p className="text-xs font-medium text-main">
                              {sup.teacherProfileId?.designation || 'Faculty Supervisor'}
                            </p>
                            <p className="text-[11px] text-text">
                              {sup.departmentId?.name || 'Academic Department'}
                            </p>
                          </div>
                        </div>

                        <span
                          className={cn(
                            'shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                            isFull
                              ? 'bg-danger/10 text-danger'
                              : isLimited
                                ? 'bg-pending/10 text-pending'
                                : 'bg-success/10 text-success'
                          )}
                        >
                          {isFull ? `Full · 0/${maxCap}` : `${remaining}/${maxCap} Slots`}
                        </span>
                      </div>

                      {sup.supervisionAreas && sup.supervisionAreas.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {sup.supervisionAreas.slice(0, 3).map((area) => (
                            <span
                              key={area}
                              className="rounded-full bg-bg px-2 py-0.5 text-[10px] font-medium text-heading/80"
                            >
                              {area}
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* STEP 3 OF 4 — Invite Students (Optional) */}
        {step === 3 && (
          <div className="space-y-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-main">
                Step 3 of 4
              </p>
              <h2 className="mt-1 text-xl font-bold text-heading">
                Invite Students (Optional)
              </h2>
              <p className="mt-1 text-xs text-text">
                Search classmates by name, email, or roll number to form a team. Students already in an active FYP cannot be invited.
              </p>
            </div>

            {/* Selected teammates chips */}
            {invitedStudents.length > 0 && (
              <div className="rounded-xl border border-border bg-bg p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-text">
                  INVITED TEAMMATES &middot; {invitedStudents.length}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {invitedStudents.map((st) => (
                    <span
                      key={st.id}
                      className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold text-heading"
                    >
                      <span>
                        {st.firstName} {st.lastName}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleInviteStudent(st)}
                        className="text-text hover:text-danger cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Search students by name, email, or roll number..."
                className="h-10 w-full rounded-lg border border-border pl-10 pr-3 text-sm text-heading"
              />
            </div>

            {loadingStudents ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-14 animate-pulse rounded-xl bg-bg" />
                ))}
              </div>
            ) : searchedStudents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-bg/50 p-8 text-center">
                <Users className="mx-auto mb-2 h-8 w-8 text-text/40" />
                <p className="text-xs font-medium text-text">
                  No eligible students match your search. You can skip this step for an individual FYP.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border rounded-xl border border-border bg-card max-h-80 overflow-y-auto">
                {searchedStudents.map((st) => {
                  const isInvited = invitedStudents.some((item) => item.id === st.id);
                  return (
                    <div
                      key={st.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-bg text-xs font-bold text-heading">
                          {getInitials(st.firstName, st.lastName)}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-heading">
                            {st.firstName} {st.lastName}
                          </p>
                          <p className="truncate text-xs text-text">
                            {st.email}
                            {st.identifier ? ` • ${st.identifier}` : ''}
                          </p>
                        </div>
                      </div>

                      {st.isBusyInActiveFyp ? (
                        <span className="shrink-0 rounded-full bg-pending/10 px-3 py-1 text-[11px] font-semibold text-pending">
                          Already in active FYP
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleInviteStudent(st)}
                          className={cn(
                            'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer',
                            isInvited
                              ? 'border border-border bg-bg text-heading hover:bg-danger/10 hover:text-danger'
                              : 'bg-main text-white hover:bg-main-hover'
                          )}
                        >
                          {isInvited ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>Invited</span>
                            </>
                          ) : (
                            <>
                              <UserPlus className="h-3.5 w-3.5" />
                              <span>Invite</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* STEP 4 OF 4 — Review & Send */}
        {step === 4 && (
          <div className="space-y-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-main">
                Step 4 of 4
              </p>
              <h2 className="mt-1 text-xl font-bold text-heading">Review &amp; Send</h2>
              <p className="mt-1 text-xs text-text">
                Confirm your project details, chosen supervisor, and invited teammates before submitting.
              </p>
            </div>

            {invitedStudents.length > 0 && (
              <div className="flex items-start gap-2.5 rounded-xl border border-main/30 bg-main/5 p-4 text-xs text-heading">
                <Users className="mt-0.5 h-4 w-4 shrink-0 text-main" />
                <div>
                  <p className="font-bold text-main">Team Approval Gate Before Supervisor</p>
                  <p className="mt-0.5 text-text">
                    Because you invited {invitedStudents.length} teammate
                    {invitedStudents.length === 1 ? '' : 's'}, this proposal will enter{' '}
                    <strong className="text-heading">Awaiting Team Approval</strong> first. Your
                    teammates must accept their invites before you can click{' '}
                    <strong className="text-heading">Send to Supervisor</strong>.
                  </p>
                </div>
              </div>
            )}

            {activeBlockingProposal && (
              <div className="flex items-start gap-2.5 rounded-xl border border-pending/30 bg-pending/10 p-4 text-xs text-heading">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-pending" />
                <div>
                  <p className="font-bold">Single Active Proposal Policy</p>
                  <p className="mt-0.5 text-text">
                    You already have an active proposal (&ldquo;{activeBlockingProposal.title}&rdquo; in{' '}
                    <strong>{activeBlockingProposal.status}</strong> status). You can save this as a draft,
                    or withdraw/await conclusion before sending.
                  </p>
                </div>
              </div>
            )}

            <div className="space-y-4 rounded-xl border border-border bg-bg/50 p-5 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-text">
                    Project Title
                  </p>
                  <h3 className="mt-0.5 text-base font-bold text-heading">{title}</h3>
                </div>
                <span className="rounded-full bg-card px-3 py-1 text-xs font-semibold text-heading border border-border">
                  {category}
                </span>
              </div>

              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-text">
                  Summary
                </p>
                <p className="mt-1 text-xs leading-relaxed text-heading">{summary}</p>
              </div>

              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-text">
                  Technologies ({technologies.length})
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {technologies.map((tech) => (
                    <span
                      key={tech}
                      className="rounded-full border border-border bg-card px-2.5 py-0.5 text-xs font-medium text-heading"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 border-t border-border pt-3 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-text">
                    Selected Supervisor
                  </p>
                  <p className="mt-1 text-xs font-bold text-heading">
                    {selectedSupervisorObj
                      ? `${selectedSupervisorObj.userId?.firstName} ${selectedSupervisorObj.userId?.lastName}`
                      : existingProposal?.targetTeacherId
                        ? `${existingProposal.targetTeacherId.firstName} ${existingProposal.targetTeacherId.lastName}`
                        : 'Selected'}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-text">
                    Team Members
                  </p>
                  <p className="mt-1 text-xs font-medium text-heading">
                    {invitedStudents.length > 0
                      ? invitedStudents.map((s) => `${s.firstName} ${s.lastName}`).join(', ')
                      : 'Individual FYP (No teammates invited)'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action Bar Card */}
      <div className="sticky bottom-4 z-20 flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-md sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={() => navigate('/student/proposals')}
          className="h-10 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading transition-colors hover:bg-bg cursor-pointer"
        >
          Cancel
        </button>

        <div className="flex flex-wrap items-center justify-end gap-2.5">
          {step > 1 && (
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setStep((s) => Math.max(1, s - 1));
              }}
              className="h-10 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading transition-colors hover:bg-bg cursor-pointer"
            >
              Back
            </button>
          )}

          <button
            type="button"
            disabled={
              saveOrSendMutation.isPending || activeBlockingProposal?.status === 'ACCEPTED'
            }
            onClick={handleSaveDraft}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading transition-colors hover:bg-bg disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saveOrSendMutation.isPending ? 'Saving...' : 'Save as Draft'}</span>
          </button>

          <button
            type="button"
            disabled={
              saveOrSendMutation.isPending || (step === 4 && Boolean(activeBlockingProposal))
            }
            onClick={handleNext}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-main px-5 text-xs font-semibold text-white transition-colors hover:bg-main-hover disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            {step < 4 ? (
              <>
                <span>Continue</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5" />
                <span>
                  {saveOrSendMutation.isPending
                    ? 'Submitting...'
                    : invitedStudents.length > 0
                      ? 'Submit for Team Approval'
                      : 'Send Proposal'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
