import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  Check,
  ExternalLink,
  Layers,
  Plus,
  Save,
  Send,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { proposalService } from '../../services/proposalService.js';
import { facultyService } from '../../services/facultyService.js';
import { InviteStudentOption, userService } from '../../services/userService.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { getStudentSemesterNumber } from '../../utils/studentSemester.js';
import { SemesterEligibilityBanner } from '../../components/student/SemesterEligibilityBanner.js';
import { UserAvatar } from '../../components/shared/UserAvatar.js';
import { SearchInput } from '../../components/shared/SearchInput.js';
import {
  SupervisorSlotBadge,
  computeSupervisorSlots,
} from '../../components/student/SupervisorSlotBadge.js';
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
  { num: 1, title: 'Select Supervisor', desc: 'Choose faculty mentor' },
  { num: 2, title: 'Proposal Count', desc: '1, 2, or 3 proposals' },
  { num: 3, title: 'Fill Proposals', desc: 'Titles, summaries & tech' },
  { num: 4, title: 'Invite Team', desc: 'Search & manage invites' },
  { num: 5, title: 'Review & Submit', desc: 'Final check & submit' },
];

const DISABLED_BTN_CLASSES =
  'disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700';

interface DraftProposalItem {
  id?: string;
  title: string;
  category: string;
  summary: string;
  technologies: string[];
}

interface WizardInvitedStudent extends InviteStudentOption {
  inviteStatus?: 'PENDING' | 'ACCEPTED' | 'REJECTED';
}

const createEmptyProposalItem = (): DraftProposalItem => ({
  title: '',
  category: 'Web Development',
  summary: '',
  technologies: [],
});

const extractRefId = (ref: unknown): string => {
  if (!ref) return '';
  if (typeof ref === 'string') return ref;
  if (typeof ref === 'object') {
    const obj = ref as { id?: string; _id?: string };
    return obj.id || obj._id || '';
  }
  return '';
};

const isProposalItemComplete = (item: DraftProposalItem): boolean =>
  item.title.trim().length >= 5 &&
  item.summary.trim().length >= 10 &&
  item.technologies.length >= 1;

export const ProposalWizardPage: React.FC = () => {
  const { id: editingId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuthStore();
  const studentSemesterNumber = getStudentSemesterNumber(currentUser);
  const isSemester7 = studentSemesterNumber === 7;

  const preselectedSupervisorId =
    (location.state as { supervisorId?: string } | null)?.supervisorId || '';

  const [step, setStep] = useState<number>(1);
  const [maxReachedStep, setMaxReachedStep] = useState<number>(1);
  const [targetTeacherId, setTargetTeacherId] = useState<string>(preselectedSupervisorId);
  const [plannedCount, setPlannedCount] = useState<1 | 2 | 3>(1);
  const [draftItems, setDraftItems] = useState<DraftProposalItem[]>([createEmptyProposalItem()]);
  const [activeProposalIdx, setActiveProposalIdx] = useState<number>(0);
  const [customTechInput, setCustomTechInput] = useState('');
  const [invitedStudents, setInvitedStudents] = useState<WizardInvitedStudent[]>([]);

  const [batchGroupId, setBatchGroupId] = useState<string | null>(null);
  const [supervisorSearch, setSupervisorSearch] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [loadedProposalStatus, setLoadedProposalStatus] = useState<string | null>(null);
  const [revisionNotes, setRevisionNotes] = useState<string | null>(null);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');

  const hydratedRef = useRef<string | null>(null);
  const autoSaveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) {
        window.clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, []);

  // Load proposal when editing an existing draft, awaiting-team batch, or REVISION_REQUESTED proposal
  const { data: existingProposal, isLoading: loadingExisting } = useQuery({
    queryKey: ['proposalDetail', editingId],
    queryFn: () => proposalService.getProposalById(editingId!),
    enabled: Boolean(editingId) && hydratedRef.current !== editingId,
  });

  const existingGroupId = existingProposal?.submissionGroupId;
  const isSingleRevisionMode = existingProposal?.status === 'REVISION_REQUESTED';

  const { data: existingBatchProposals = [], isLoading: loadingBatch } = useQuery({
    queryKey: ['proposalBatchDetail', existingGroupId],
    queryFn: () => proposalService.getBatchProposals(existingGroupId!),
    enabled: Boolean(existingGroupId) && !isSingleRevisionMode,
  });

  useEffect(() => {
    if (!existingProposal || hydratedRef.current === existingProposal.id) return;

    if (existingProposal.submissionGroupId && !isSingleRevisionMode && loadingBatch) {
      return;
    }

    hydratedRef.current = existingProposal.id;
    setFormError(null);
    setLoadedProposalStatus(existingProposal.status);
    setRevisionNotes(existingProposal.revisionNotes || existingProposal.revisionFeedback || null);
    setBatchGroupId(existingProposal.submissionGroupId || null);

    const tId = extractRefId(existingProposal.targetTeacherId);
    setTargetTeacherId(tId || preselectedSupervisorId || '');

    if (existingProposal.invitedStudents && existingProposal.invitedStudents.length > 0) {
      const mappedInvites: WizardInvitedStudent[] = existingProposal.invitedStudents
        .filter((inv) => inv.studentId)
        .map((inv) => ({
          id: extractRefId(inv.studentId),
          firstName: inv.studentId.firstName,
          lastName: inv.studentId.lastName,
          email: inv.studentId.email,
          identifier: inv.studentId.identifier,
          isBusyInActiveFyp: false,
          inviteStatus: inv.status,
        }))
        .filter((s) => Boolean(s.id));
      setInvitedStudents(mappedInvites);
    } else {
      setInvitedStudents([]);
    }

    if (isSingleRevisionMode) {
      setDraftItems([
        {
          id: existingProposal.id,
          title: existingProposal.title || '',
          category: existingProposal.category || 'Web Development',
          summary: (existingProposal.summary || existingProposal.abstract || '').slice(0, 500),
          technologies: existingProposal.technologies || [],
        },
      ]);
      setActiveProposalIdx(0);
      setStep(3);
      setMaxReachedStep(3);
      return;
    }

    const sourceDocs =
      existingBatchProposals.length > 0 ? existingBatchProposals : [existingProposal];
    const mappedItems: DraftProposalItem[] = sourceDocs.slice(0, 3).map((doc) => ({
      id: doc.id,
      title: /^Draft Proposal \d+$/i.test(doc.title || '') ? '' : doc.title || '',
      category: doc.category || 'Web Development',
      summary: (doc.summary || doc.abstract || '').slice(0, 500),
      technologies: doc.technologies || [],
    }));

    const desiredCount: 1 | 2 | 3 =
      existingProposal.batchSize === 3 || mappedItems.length === 3
        ? 3
        : existingProposal.batchSize === 2 || mappedItems.length === 2
          ? 2
          : 1;
    while (mappedItems.length < desiredCount) {
      mappedItems.push(createEmptyProposalItem());
    }

    setPlannedCount(desiredCount);
    setDraftItems(mappedItems);
    setActiveProposalIdx(0);

    const resumedStep = Math.min(5, Math.max(1, Number(existingProposal.currentStep) || 1));
    setStep(resumedStep);
    setMaxReachedStep(resumedStep);
  }, [existingProposal, existingBatchProposals, isSingleRevisionMode, loadingBatch, preselectedSupervisorId]);

  // Check student's proposals for active batch / project locks
  const { data: myProposals = [] } = useQuery({
    queryKey: ['myProposals'],
    queryFn: () => proposalService.getMyProposals(),
  });

  const activeBlockingProposal = useMemo(
    () =>
      myProposals.find((p) => {
        if (p.id === editingId) return false;
        if (batchGroupId && p.submissionGroupId === batchGroupId) return false;
        return (
          p.status === 'AWAITING_TEAM_APPROVAL' ||
          p.status === 'PENDING' ||
          p.status === 'REVISION_REQUESTED' ||
          p.status === 'ACCEPTED'
        );
      }),
    [myProposals, editingId, batchGroupId]
  );

  // Fetch supervisors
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

  // Fetch students for teammate search in Step 4
  const { data: searchedStudents = [], isLoading: loadingStudents } = useQuery({
    queryKey: ['wizardStudentsSearch', studentSearch],
    queryFn: () => userService.searchStudentsForInvite(studentSearch.trim() || undefined),
    enabled: step === 4 && !isSingleRevisionMode,
  });

  const selectedSupervisorObj = useMemo(
    () =>
      supervisors.find((s) => (s.userId?.id || s.userId?._id) === targetTeacherId) || null,
    [supervisors, targetTeacherId]
  );

  const currentProposal = draftItems[activeProposalIdx] || draftItems[0];

  const updateCurrentProposal = (patch: Partial<DraftProposalItem>) => {
    setDraftItems((prev) =>
      prev.map((item, idx) => (idx === activeProposalIdx ? { ...item, ...patch } : item))
    );
  };

  const toggleTechnology = (tech: string) => {
    const existing = currentProposal?.technologies || [];
    const next = existing.includes(tech)
      ? existing.filter((t) => t !== tech)
      : [...existing, tech];
    updateCurrentProposal({ technologies: next });
  };

  const handleAddCustomTech = () => {
    const cleaned = customTechInput.trim();
    if (!cleaned || !currentProposal) return;
    if (!currentProposal.technologies.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      updateCurrentProposal({ technologies: [...currentProposal.technologies, cleaned] });
    }
    setCustomTechInput('');
  };

  const handleSelectCount = (count: 1 | 2 | 3) => {
    setPlannedCount(count);
    setDraftItems((prev) => {
      if (prev.length === count) return prev;
      if (prev.length < count) {
        const copy = [...prev];
        while (copy.length < count) copy.push(createEmptyProposalItem());
        return copy;
      }
      return prev.slice(0, count);
    });
    if (activeProposalIdx >= count) {
      setActiveProposalIdx(count - 1);
    }
  };

  const handleAddProposalSlot = () => {
    if (draftItems.length >= 3) return;
    const nextCount = Math.min(3, draftItems.length + 1) as 1 | 2 | 3;
    setPlannedCount(nextCount);
    setDraftItems((prev) => [...prev, createEmptyProposalItem()]);
    setActiveProposalIdx(draftItems.length);
  };

  const handleRemoveProposalAt = (removeIdx: number) => {
    if (removeIdx === 0 || draftItems.length <= 1) return;
    const nextLength = Math.max(1, draftItems.length - 1) as 1 | 2 | 3;
    setPlannedCount(nextLength);
    setDraftItems((prev) => prev.filter((_, idx) => idx !== removeIdx));
    setActiveProposalIdx((curr) => {
      if (curr >= nextLength) return nextLength - 1;
      if (curr > removeIdx) return curr - 1;
      return curr;
    });
  };

  const cancelInviteMutation = useMutation({
    mutationFn: (studentId: string) => {
      if (batchGroupId) {
        return proposalService.cancelBatchInvite(batchGroupId, studentId);
      }
      return proposalService.cancelTeamInvite(editingId!, studentId);
    },
    onSuccess: (_res, studentId) => {
      setInvitedStudents((prev) => prev.filter((s) => s.id !== studentId));
      queryClient.invalidateQueries({ queryKey: ['myProposals'] });
      queryClient.invalidateQueries({ queryKey: ['proposalBatchDetail'] });
      queryClient.invalidateQueries({ queryKey: ['proposalDetail', editingId] });
    },
    onError: (err: any) => {
      setFormError(err?.response?.data?.message || 'Unable to cancel invitation.');
    },
  });

  const handleInviteStudent = (student: InviteStudentOption) => {
    if (student.isBusyInActiveFyp) return;
    setFormError(null);
    const existing = invitedStudents.find((s) => s.id === student.id);
    if (existing) {
      handleCancelInvite(existing);
      return;
    }
    setInvitedStudents((prev) => [...prev, { ...student, inviteStatus: 'PENDING' }]);
  };

  const handleCancelInvite = (student: WizardInvitedStudent) => {
    setFormError(null);
    if (student.inviteStatus === 'ACCEPTED') {
      setFormError('Cannot cancel an invitation that has already been accepted.');
      return;
    }
    if (
      loadedProposalStatus === 'AWAITING_TEAM_APPROVAL' &&
      (batchGroupId || editingId)
    ) {
      cancelInviteMutation.mutate(student.id);
      return;
    }
    setInvitedStudents((prev) => prev.filter((s) => s.id !== student.id));
  };

  const buildBatchPayload = (action: 'SAVE_DRAFT' | 'SEND', targetStep: number) => {
    const itemsToSend =
      action === 'SEND'
        ? draftItems
        : draftItems.filter(
            (item, idx) =>
              idx === 0 ||
              item.title.trim() ||
              item.summary.trim() ||
              item.technologies.length > 0 ||
              item.id
          );

    const resolvedItems = (itemsToSend.length > 0 ? itemsToSend : [draftItems[0]]).map((item) => {
      const trimmedSummary = item.summary.trim();
      return {
        ...(item.id ? { id: item.id } : {}),
        title: item.title.trim(),
        category: item.category,
        summary: trimmedSummary,
        abstract: trimmedSummary.length >= 20 ? trimmedSummary : undefined,
        technologies: item.technologies,
      };
    });

    return {
      action,
      targetTeacherId: targetTeacherId || null,
      invitedStudentIds: invitedStudents.map((s) => s.id),
      plannedCount,
      currentStep: targetStep,
      proposals: resolvedItems,
    };
  };

  const markAutoSavedBanner = () => {
    setAutoSaveStatus('saved');
    if (autoSaveTimerRef.current) {
      window.clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = window.setTimeout(() => {
      setAutoSaveStatus('idle');
    }, 3000);
  };

  const autoSaveBatchMutation = useMutation({
    mutationFn: async (vars: { nextStep?: number; nextTabIdx?: number }) => {
      const nextStep = vars.nextStep ?? step;
      const targetStep = Math.max(nextStep, maxReachedStep);
      const payload = buildBatchPayload('SAVE_DRAFT', targetStep);

      if (batchGroupId) {
        return proposalService.updateBatch(batchGroupId, payload);
      }
      return proposalService.createBatch(payload);
    },
    onMutate: () => {
      setAutoSaveStatus('saving');
    },
    onSuccess: (res, vars) => {
      setBatchGroupId(res.submissionGroupId);
      setDraftItems((prev) =>
        prev.map((item, idx) => ({
          ...item,
          id: res.proposals[idx]?.id || item.id,
        }))
      );
      if (res.proposals[0]) {
        hydratedRef.current = res.proposals[0].id;
        if (editingId !== res.proposals[0].id) {
          navigate(`/student/proposals/${res.proposals[0].id}/edit`, { replace: true });
        }
      }
      if (vars.nextStep !== undefined) {
        setMaxReachedStep((prev) => Math.max(prev, vars.nextStep!));
        setStep(vars.nextStep);
      }
      if (vars.nextTabIdx !== undefined) {
        setActiveProposalIdx(vars.nextTabIdx);
      }
      markAutoSavedBanner();
      queryClient.invalidateQueries({ queryKey: ['myProposals'] });
    },
    onError: (err: any) => {
      setAutoSaveStatus('idle');
      setFormError(
        err?.response?.data?.message || err?.message || 'Unable to auto-save draft batch.'
      );
    },
  });

  const submitBatchMutation = useMutation({
    mutationFn: async (mode: 'SAVE_DRAFT' | 'SEND') => {
      if (isSingleRevisionMode && existingProposal) {
        const item = draftItems[0];
        const trimmedSummary = item.summary.trim();
        return proposalService.updateProposal(existingProposal.id, {
          action: 'SEND',
          title: item.title.trim(),
          category: item.category,
          summary: trimmedSummary,
          abstract: trimmedSummary.length >= 20 ? trimmedSummary : undefined,
          technologies: item.technologies,
        });
      }

      const targetStep = mode === 'SEND' ? 5 : Math.max(step, maxReachedStep);
      const payload = buildBatchPayload(mode, targetStep);
      if (batchGroupId) {
        return proposalService.updateBatch(batchGroupId, payload);
      }
      return proposalService.createBatch(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myProposals'] });
      queryClient.invalidateQueries({ queryKey: ['myTeamInvites'] });
      queryClient.invalidateQueries({ queryKey: ['proposalBatchDetail'] });
      navigate('/student/proposals');
    },
    onError: (err: any) => {
      setFormError(
        err?.response?.data?.message || err?.message || 'Unable to save or submit proposals.'
      );
    },
  });

  const completeProposalsCount = useMemo(
    () => draftItems.filter(isProposalItemComplete).length,
    [draftItems]
  );

  const isBatchReadyToSubmit =
    Boolean(targetTeacherId) &&
    draftItems.length >= 1 &&
    draftItems.length <= 3 &&
    completeProposalsCount === draftItems.length &&
    !activeBlockingProposal;

  const validateCurrentStep = (): boolean => {
    setFormError(null);
    if (isSingleRevisionMode) {
      if (!isProposalItemComplete(draftItems[0])) {
        setFormError(
          'Please ensure the title (min 5 chars), summary (min 10 chars), and at least 1 technology are filled.'
        );
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return false;
      }
      return true;
    }

    if (step === 1) {
      if (!targetTeacherId) {
        setFormError('Please select a target faculty supervisor first.');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return false;
      }
    } else if (step === 2) {
      if (plannedCount !== 1 && plannedCount !== 2 && plannedCount !== 3) {
        setFormError('Please choose 1, 2, or 3 proposals for this submission.');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return false;
      }
    } else if (step === 3) {
      const incompleteIndex = draftItems.findIndex((item) => !isProposalItemComplete(item));
      if (incompleteIndex !== -1) {
        setActiveProposalIdx(incompleteIndex);
        setFormError(
          `Please complete Proposal ${incompleteIndex + 1} (title min 5 chars, summary min 10 chars, and at least 1 technology) before continuing.`
        );
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;

    if (isSingleRevisionMode) {
      submitBatchMutation.mutate('SEND');
      return;
    }

    if (step < 5) {
      const nextStep = step + 1;
      const canAutoSave =
        isSemester7 &&
        (!loadedProposalStatus || loadedProposalStatus === 'DRAFT') &&
        activeBlockingProposal?.status !== 'ACCEPTED';

      if (canAutoSave) {
        autoSaveBatchMutation.mutate({ nextStep });
      } else {
        setMaxReachedStep((prev) => Math.max(prev, nextStep));
        setStep(nextStep);
      }
      return;
    }

    if (!isBatchReadyToSubmit) {
      setFormError('Between 1 and 3 complete proposals are required before submitting.');
      return;
    }
    submitBatchMutation.mutate('SEND');
  };

  const handleSwitchProposalTab = (targetIdx: number) => {
    if (targetIdx === activeProposalIdx) return;
    setFormError(null);
    const canAutoSave =
      isSemester7 &&
      !isSingleRevisionMode &&
      (!loadedProposalStatus || loadedProposalStatus === 'DRAFT') &&
      activeBlockingProposal?.status !== 'ACCEPTED';

    if (canAutoSave) {
      autoSaveBatchMutation.mutate({ nextTabIdx: targetIdx });
    } else {
      setActiveProposalIdx(targetIdx);
    }
  };

  const handleSaveDraft = () => {
    setFormError(null);
    submitBatchMutation.mutate('SAVE_DRAFT');
  };

  const pendingOrRejectedInvitesCount = invitedStudents.filter(
    (s) => s.inviteStatus !== 'ACCEPTED'
  ).length;

  if (loadingExisting || (Boolean(existingGroupId) && !isSingleRevisionMode && loadingBatch)) {
    return (
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="h-24 animate-pulse rounded-xl border border-border bg-card" />
        <div className="h-96 animate-pulse rounded-xl border-2 border-border bg-card" />
      </div>
    );
  }

  if (!isSemester7) {
    return (
      <div className="mx-auto max-w-3xl space-y-5 pb-10">
        <SemesterEligibilityBanner semesterNumber={studentSemesterNumber} />
        <div>
          <button
            type="button"
            onClick={() => navigate('/student/proposals')}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
          >
            Back to My Proposals
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      {/* Revision Banner when editing & resubmitting a REVISION_REQUESTED proposal */}
      {isSingleRevisionMode && revisionNotes && (
        <div className="flex items-start gap-3 rounded-xl border border-main/30 bg-main/5 p-4 text-xs">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-main" />
          <div>
            <p className="font-bold text-main">
              Supervisor Revision Notes
              {existingProposal?.batchOrder && existingProposal?.batchSize
                ? ` — Proposal ${existingProposal.batchOrder} of ${existingProposal.batchSize}`
                : ''}
            </p>
            <p className="mt-1 text-heading leading-relaxed">{revisionNotes}</p>
          </div>
        </div>
      )}

      {/* Post-Acceptance Lock Banner */}
      {activeBlockingProposal?.status === 'ACCEPTED' && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-danger/30 bg-danger/10 p-4 text-xs sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
            <div>
              <p className="font-bold text-danger">Proposal Creation Locked (Accepted Project)</p>
              <p className="mt-0.5 text-heading">
                You are already part of an accepted FYP project (&ldquo;{activeBlockingProposal.title}&rdquo;).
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

      {/* Top 5-Step Stepper Card */}
      {!isSingleRevisionMode && (
        <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {STEPS.map((s) => {
              const isActive = step === s.num;
              const isCompleted = s.num < step || (s.num <= maxReachedStep && s.num !== step);
              const canJump = s.num <= Math.max(step, maxReachedStep);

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
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors',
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
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Content Card */}
      <div className="rounded-xl border-2 border-border bg-card p-6 sm:p-8 shadow-xs">
        {formError && (
          <div className="mb-5 flex items-center gap-2.5 rounded-lg border border-danger/30 bg-danger/10 p-3 text-xs font-medium text-danger">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        {/* STEP 1 — SELECT SUPERVISOR (TEACHER) */}
        {!isSingleRevisionMode && step === 1 && (
          <div className="space-y-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-main">
                Step 1 of 5
              </p>
              <h2 className="mt-1 text-xl font-bold text-heading">Select Supervisor</h2>
              <p className="mt-1 text-xs text-text">
                Choose the faculty supervisor who will receive your proposal submission.
              </p>
            </div>

            <SearchInput
              value={supervisorSearch}
              onChange={setSupervisorSearch}
              placeholder="Search teachers by name, department, or research area..."
            />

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
                  Try clearing your search or browse available faculty in Teachers.
                </p>
              </div>
            ) : (
              <div className="grid max-h-[26rem] grid-cols-1 gap-3 overflow-y-auto pr-1 md:grid-cols-2">
                {supervisors.map((sup) => {
                  const teacherUserId = sup.userId?.id || sup.userId?._id || '';
                  const profileRouteId = sup.id || sup._id || teacherUserId;
                  const profileHref = `/student/teachers/${profileRouteId}`;
                  const isSelected = targetTeacherId === teacherUserId;
                  const maxCap = sup.maximumSupervisionCapacity ?? 5;
                  const currentLoad = sup.currentSupervisionLoad || 0;
                  const { isFull } = computeSupervisorSlots(
                    Boolean(sup.isAvailableForSupervision),
                    currentLoad,
                    maxCap,
                    sup.availableSlots
                  );

                  return (
                    <div
                      key={sup.id}
                      role="button"
                      tabIndex={isFull ? -1 : 0}
                      aria-disabled={isFull}
                      aria-pressed={isSelected}
                      onClick={() => !isFull && setTargetTeacherId(teacherUserId)}
                      onKeyDown={(e) => {
                        if (!isFull && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          setTargetTeacherId(teacherUserId);
                        }
                      }}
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
                        <div className="flex items-center gap-3 min-w-0">
                          <a
                            href={profileHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            title="View teacher profile in new tab"
                            className="shrink-0 rounded-full transition-opacity hover:opacity-85"
                          >
                            <UserAvatar
                              src={sup.teacherProfileId?.profilePhoto}
                              firstName={sup.userId?.firstName}
                              lastName={sup.userId?.lastName}
                              fallbackInitials="TR"
                              size="md"
                            />
                          </a>
                          <div className="min-w-0">
                            <a
                              href={profileHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-block max-w-full truncate text-sm font-bold text-heading hover:text-main hover:underline"
                            >
                              {sup.userId?.firstName} {sup.userId?.lastName}
                            </a>
                            <p className="truncate text-xs font-medium text-main">
                              {sup.teacherProfileId?.designation || 'Faculty Supervisor'}
                            </p>
                            <p className="truncate text-[11px] text-text">
                              {sup.departmentId?.name || 'Academic Department'}
                            </p>
                          </div>
                        </div>

                        <SupervisorSlotBadge
                          isAvailable={Boolean(sup.isAvailableForSupervision)}
                          currentLoad={currentLoad}
                          maxCapacity={maxCap}
                          availableSlots={sup.availableSlots}
                          compactLabel
                        />
                      </div>

                      <div className="mt-3 flex items-end justify-between gap-2">
                        <div className="flex flex-wrap gap-1.5">
                          {(sup.supervisionAreas || []).slice(0, 3).map((area) => (
                            <span
                              key={area}
                              className="rounded-full bg-bg px-2 py-0.5 text-[10px] font-medium text-heading/80"
                            >
                              {area}
                            </span>
                          ))}
                        </div>

                        <a
                          href={profileHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-main hover:underline"
                        >
                          <span>View Profile</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* STEP 2 — CHOOSE PROPOSAL COUNT (1, 2, OR 3) */}
        {!isSingleRevisionMode && step === 2 && (
          <div className="space-y-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-main">
                Step 2 of 5
              </p>
              <h2 className="mt-1 text-xl font-bold text-heading">Choose Proposal Count</h2>
              <p className="mt-1 text-xs text-text">
                Submit 1 to 3 proposals to your supervisor. Only one proposal from a batch can be accepted.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {(
                [
                  {
                    count: 1 as const,
                    badge: 'Single (1)',
                    title: '1 Proposal',
                    desc: 'Submit a single focused FYP proposal directly to your chosen supervisor.',
                  },
                  {
                    count: 2 as const,
                    badge: 'Batch (2)',
                    title: '2 Proposals Batch',
                    desc: 'Propose two distinct FYP ideas for your supervisor to evaluate and pick one.',
                  },
                  {
                    count: 3 as const,
                    badge: 'Maximum (3)',
                    title: '3 Proposals Batch',
                    desc: 'Give your supervisor three distinct project options to choose from.',
                  },
                ]
              ).map((opt) => {
                const isSelected = plannedCount === opt.count;
                return (
                  <button
                    key={opt.count}
                    type="button"
                    onClick={() => handleSelectCount(opt.count)}
                    className={cn(
                      'flex flex-col items-start justify-between gap-3 rounded-xl p-5 text-left transition-all cursor-pointer',
                      isSelected
                        ? 'border-2 border-main bg-main/5 ring-2 ring-main/15'
                        : 'border border-border bg-card hover:border-main/50'
                    )}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-main/10 text-main">
                        <Layers className="h-5 w-5" />
                      </span>
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                          isSelected ? 'bg-main text-white' : 'bg-bg text-text'
                        )}
                      >
                        {opt.badge}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-heading">{opt.title}</h3>
                      <p className="mt-1 text-xs text-text leading-relaxed">{opt.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 3 (OR REVISION MODE) — FILL PROPOSALS (INLINE TAB HEADER ACTIONS) */}
        {(step === 3 || isSingleRevisionMode) && currentProposal && (
          <div className="space-y-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-main">
                  {isSingleRevisionMode ? 'Revision Resubmission' : 'Step 3 of 5'}
                </p>
                <h2 className="mt-1 text-xl font-bold text-heading">
                  {isSingleRevisionMode
                    ? 'Revise & Resubmit Proposal'
                    : `Fill Proposals (${completeProposalsCount}/${draftItems.length} Ready)`}
                </h2>
                <p className="mt-1 text-xs text-text">
                  {isSingleRevisionMode
                    ? 'Address your supervisor’s revision notes below and resubmit this proposal.'
                    : 'Complete the details for each proposal. Drafts auto-save as you switch tabs or steps.'}
                </p>
              </div>
            </div>

            {/* Inline Proposal Tabs + Right-Aligned Add / Remove Actions */}
            {!isSingleRevisionMode && (
              <div className="flex items-center justify-between gap-2 flex-wrap rounded-xl border border-border bg-bg/50 p-2">
                <div className="flex flex-wrap items-center gap-2">
                  {draftItems.map((item, idx) => {
                    const isCurrent = idx === activeProposalIdx;
                    const ready = isProposalItemComplete(item);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSwitchProposalTab(idx)}
                        className={cn(
                          'inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer',
                          isCurrent
                            ? 'bg-main text-white shadow-xs'
                            : 'bg-card text-heading border border-border hover:bg-bg'
                        )}
                      >
                        <span
                          className={cn(
                            'flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold',
                            ready
                              ? isCurrent
                                ? 'bg-white/25 text-white'
                                : 'bg-success/15 text-success'
                              : isCurrent
                                ? 'bg-white/20 text-white'
                                : 'bg-bg text-text'
                          )}
                        >
                          {ready ? <Check className="h-3 w-3" /> : idx + 1}
                        </span>
                        <span>Proposal {idx + 1}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {draftItems.length < 3 && (
                    <button
                      type="button"
                      onClick={handleAddProposalSlot}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-main/50 bg-main/5 px-3 py-1.5 text-xs font-semibold text-main transition-colors hover:bg-main/10 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>+ Add New Proposal</span>
                    </button>
                  )}

                  {activeProposalIdx > 0 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveProposalAt(activeProposalIdx)}
                      className="inline-flex items-center gap-1 rounded-lg border border-danger/30 bg-card px-2.5 py-1.5 text-xs font-semibold text-danger hover:bg-danger/10 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remove Proposal</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Active Proposal Form Fields */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="sm:col-span-8">
                <label className="mb-1.5 block text-xs font-semibold text-heading">
                  Project title <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  value={currentProposal.title}
                  onChange={(e) => updateCurrentProposal({ title: e.target.value })}
                  placeholder="e.g. AI-Powered Smart Campus Navigation & Scheduling System"
                  className="h-10 w-full rounded-lg border border-border px-3.5 text-sm text-heading"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="mb-1.5 block text-xs font-semibold text-heading">
                  Category
                </label>
                <select
                  value={currentProposal.category}
                  onChange={(e) => updateCurrentProposal({ category: e.target.value })}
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
                Short summary <span className="text-danger">*</span>
              </label>
              <textarea
                rows={4}
                maxLength={500}
                value={currentProposal.summary}
                onChange={(e) =>
                  updateCurrentProposal({ summary: e.target.value.slice(0, 500) })
                }
                placeholder="Briefly describe the problem this FYP solves, key features, and expected outcome..."
                className="w-full rounded-lg border border-border p-3.5 text-sm text-heading"
              />
              <div className="mt-1 flex justify-end">
                <span className="text-[11px] font-medium text-text">
                  {currentProposal.summary.length} / 500 characters
                </span>
              </div>
            </div>

            <div className="space-y-3">
              <label className="block text-xs font-semibold text-heading">
                Technologies <span className="text-danger">*</span>
              </label>

              <div className="flex flex-wrap gap-2">
                {PRESET_TECHNOLOGIES.map((tech) => {
                  const selected = currentProposal.technologies.includes(tech);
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

              <div className="rounded-xl border border-border bg-bg p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-text">
                  SELECTED TECHNOLOGIES &middot; {currentProposal.technologies.length}
                </p>

                {currentProposal.technologies.length === 0 ? (
                  <p className="mt-2 text-xs italic text-text">Nothing selected yet.</p>
                ) : (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {currentProposal.technologies.map((tech) => (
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

        {/* STEP 4 — INVITE TEAM (DEDICATED TEAM SEARCH, INVITE & CANCEL INVITE STEP) */}
        {!isSingleRevisionMode && step === 4 && (
          <div className="space-y-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-main">
                Step 4 of 5
              </p>
              <h2 className="mt-1 text-xl font-bold text-heading">Invite Team</h2>
              <p className="mt-1 text-xs text-text">
                Optionally invite classmates to your FYP team, or cancel pending invitations before submitting.
              </p>
            </div>

            <div className="space-y-4 rounded-xl border border-border bg-bg/40 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-heading">
                  Group Teammates (Optional)
                </h3>
                <span className="text-[11px] font-medium text-text">
                  {invitedStudents.length} selected
                </span>
              </div>

              {invitedStudents.length > 0 && (
                <div className="space-y-2">
                  {invitedStudents.map((st) => {
                    const statusLabel =
                      st.inviteStatus === 'ACCEPTED'
                        ? 'Accepted'
                        : st.inviteStatus === 'REJECTED'
                          ? 'Declined'
                          : 'Pending';
                    return (
                      <div
                        key={st.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3.5 py-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <UserAvatar
                            firstName={st.firstName}
                            lastName={st.lastName}
                            fallbackInitials="ST"
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-heading">
                              {st.firstName} {st.lastName}
                            </p>
                            <p className="truncate text-[11px] text-text">
                              {st.email}
                              {st.identifier ? ` • ${st.identifier}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              'rounded-full px-2.5 py-0.5 text-[10px] font-semibold',
                              st.inviteStatus === 'ACCEPTED'
                                ? 'bg-success/10 text-success'
                                : st.inviteStatus === 'REJECTED'
                                  ? 'bg-danger/10 text-danger'
                                  : 'bg-pending/10 text-pending'
                            )}
                          >
                            {statusLabel}
                          </span>

                          {st.inviteStatus !== 'ACCEPTED' && (
                            <button
                              type="button"
                              disabled={cancelInviteMutation.isPending}
                              onClick={() => handleCancelInvite(st)}
                              className="inline-flex h-7 items-center gap-1 rounded-lg border border-danger/30 bg-card px-2.5 text-[11px] font-semibold text-danger hover:bg-danger/10 cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                              <span>Cancel Invite</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <SearchInput
                value={studentSearch}
                onChange={setStudentSearch}
                placeholder="Search classmates by name, email, or roll number..."
              />

              {loadingStudents ? (
                <div className="h-20 animate-pulse rounded-lg bg-bg" />
              ) : searchedStudents.length === 0 ? (
                <p className="text-xs text-text text-center py-3">
                  No matching classmates found. Skip to proceed as an individual FYP.
                </p>
              ) : (
                <div className="divide-y divide-border rounded-xl border border-border bg-card max-h-60 overflow-y-auto">
                  {searchedStudents.map((st) => {
                    const existingInvite = invitedStudents.find((item) => item.id === st.id);
                    const isInvited = Boolean(existingInvite);
                    return (
                      <div
                        key={st.id}
                        className="flex items-center justify-between gap-3 px-4 py-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <UserAvatar
                            firstName={st.firstName}
                            lastName={st.lastName}
                            fallbackInitials="ST"
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-heading">
                              {st.firstName} {st.lastName}
                            </p>
                            <p className="truncate text-[11px] text-text">
                              {st.email}
                              {st.identifier ? ` • ${st.identifier}` : ''}
                            </p>
                          </div>
                        </div>

                        {st.isBusyInActiveFyp ? (
                          <span className="shrink-0 rounded-full bg-pending/10 px-2.5 py-0.5 text-[10px] font-semibold text-pending">
                            In active FYP
                          </span>
                        ) : st.isEligibleSemester7 === false ? (
                          <span className="shrink-0 rounded-full bg-bg px-2.5 py-0.5 text-[10px] font-semibold text-text">
                            {st.semesterLabel || 'Not Sem 7'}
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={
                              existingInvite?.inviteStatus === 'ACCEPTED' ||
                              cancelInviteMutation.isPending
                            }
                            onClick={() => handleInviteStudent(st)}
                            className={cn(
                              'inline-flex h-7 shrink-0 items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold transition-colors cursor-pointer',
                              isInvited
                                ? 'border border-danger/30 bg-card text-danger hover:bg-danger/10'
                                : 'bg-main text-white hover:bg-main-hover',
                              DISABLED_BTN_CLASSES
                            )}
                          >
                            {isInvited ? (
                              <>
                                <X className="h-3 w-3" />
                                <span>
                                  {existingInvite?.inviteStatus === 'ACCEPTED'
                                    ? 'Accepted'
                                    : 'Cancel Invite'}
                                </span>
                              </>
                            ) : (
                              <>
                                <UserPlus className="h-3 w-3" />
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

            {invitedStudents.length > 0 && (
              <div className="flex items-start gap-2.5 rounded-xl border border-main/30 bg-main/5 p-4 text-xs text-heading">
                <Users className="mt-0.5 h-4 w-4 shrink-0 text-main" />
                <div>
                  <p className="font-bold text-main">Team Approval Gate Before Supervisor</p>
                  <p className="mt-0.5 text-text">
                    Invited teammates must accept before this submission is forwarded to your selected supervisor.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 5 — REVIEW & SUBMIT (READ-ONLY SUMMARY) */}
        {!isSingleRevisionMode && step === 5 && (
          <div className="space-y-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-main">
                Step 5 of 5
              </p>
              <h2 className="mt-1 text-xl font-bold text-heading">Review &amp; Submit</h2>
              <p className="mt-1 text-xs text-text">
                Verify your selected supervisor, team members, and all {draftItems.length} proposal
                {draftItems.length === 1 ? '' : 's'} before submitting.
              </p>
            </div>

            {activeBlockingProposal && (
              <div className="flex items-start gap-2.5 rounded-xl border border-pending/30 bg-pending/10 p-4 text-xs text-heading">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-pending" />
                <div>
                  <p className="font-bold">Single Active Batch Policy</p>
                  <p className="mt-0.5 text-text">
                    You already have an active proposal (&ldquo;{activeBlockingProposal.title}&rdquo;). Save as draft or resolve it first.
                  </p>
                </div>
              </div>
            )}

            {/* Selected Supervisor & Team Summary */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
              <div className="flex items-start justify-between gap-3 rounded-xl border border-border bg-bg/40 p-4">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-text">
                    Selected Supervisor
                  </p>
                  <p className="mt-1 font-bold text-heading">
                    {selectedSupervisorObj
                      ? `${selectedSupervisorObj.userId?.firstName} ${selectedSupervisorObj.userId?.lastName}`
                      : existingProposal?.targetTeacherId
                        ? `${existingProposal.targetTeacherId.firstName} ${existingProposal.targetTeacherId.lastName}`
                        : 'Not selected'}
                  </p>
                  {selectedSupervisorObj?.departmentId?.name && (
                    <p className="mt-0.5 text-text">{selectedSupervisorObj.departmentId.name}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="shrink-0 font-semibold text-main hover:underline cursor-pointer"
                >
                  Change
                </button>
              </div>

              <div className="flex items-start justify-between gap-3 rounded-xl border border-border bg-bg/40 p-4">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-text">
                    Team &amp; Batch Size
                  </p>
                  <p className="mt-1 font-bold text-heading">
                    {draftItems.length} Proposal{draftItems.length === 1 ? '' : 's'} &bull;{' '}
                    {invitedStudents.length > 0 ? 'Team FYP' : 'Individual FYP'}
                  </p>
                  <p className="mt-0.5 text-text">
                    {invitedStudents.length > 0
                      ? invitedStudents.map((s) => `${s.firstName} ${s.lastName}`).join(', ')
                      : 'Solo student submission'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="shrink-0 font-semibold text-main hover:underline cursor-pointer"
                >
                  Edit Team
                </button>
              </div>
            </div>

            {invitedStudents.length > 0 && pendingOrRejectedInvitesCount > 0 && (
              <div className="flex items-start gap-2.5 rounded-xl border border-main/30 bg-main/5 p-4 text-xs text-heading">
                <Users className="mt-0.5 h-4 w-4 shrink-0 text-main" />
                <div>
                  <p className="font-bold text-main">Team Invitations Will Be Sent First</p>
                  <p className="mt-0.5 text-text">
                    Submitting will move this batch to Awaiting Team Approval until all invited teammates accept.
                  </p>
                </div>
              </div>
            )}

            {/* Proposals Read-Only Summary */}
            <div className="space-y-3">
              {draftItems.map((item, idx) => {
                const ready = isProposalItemComplete(item);
                return (
                  <div
                    key={idx}
                    className="rounded-xl border border-border bg-card p-4 space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-bold text-main">
                            Proposal {idx + 1} of {draftItems.length}
                          </span>
                          <span className="rounded-full bg-bg px-2 py-0.5 text-[10px] font-semibold text-text">
                            {item.category}
                          </span>
                          <span
                            className={cn(
                              'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                              ready
                                ? 'bg-success/10 text-success'
                                : 'bg-danger/10 text-danger'
                            )}
                          >
                            {ready ? 'Complete' : 'Incomplete'}
                          </span>
                        </div>
                        <h4 className="mt-1 text-sm font-bold text-heading">
                          {item.title.trim() || 'Untitled Proposal'}
                        </h4>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setActiveProposalIdx(idx);
                          setStep(3);
                        }}
                        className="shrink-0 text-xs font-semibold text-main hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                    </div>

                    <p className="text-text leading-relaxed">
                      {item.summary.trim() || 'No summary provided.'}
                    </p>

                    {item.technologies.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {item.technologies.map((tech) => (
                          <span
                            key={tech}
                            className="rounded-full border border-border bg-bg px-2 py-0.5 text-[11px] font-medium text-heading"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Sticky Footer Actions */}
      <div className="sticky bottom-4 z-20 flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-md sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/student/proposals')}
            className="h-10 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading transition-colors hover:bg-bg cursor-pointer"
          >
            Cancel
          </button>

          {autoSaveStatus === 'saving' && (
            <span className="text-xs font-medium text-text">Auto-saving draft...</span>
          )}
          {autoSaveStatus === 'saved' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2.5 py-1 text-[11px] font-semibold text-success">
              <Check className="h-3 w-3" />
              <span>Draft auto-saved</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5">
          {!isSingleRevisionMode && step > 1 && (
            <button
              type="button"
              disabled={autoSaveBatchMutation.isPending}
              onClick={() => {
                setFormError(null);
                setStep((s) => Math.max(1, s - 1));
              }}
              className={cn(
                'h-10 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading transition-colors hover:bg-bg cursor-pointer',
                DISABLED_BTN_CLASSES
              )}
            >
              Back
            </button>
          )}

          {!isSingleRevisionMode && (
            <button
              type="button"
              disabled={
                submitBatchMutation.isPending ||
                autoSaveBatchMutation.isPending ||
                activeBlockingProposal?.status === 'ACCEPTED'
              }
              onClick={handleSaveDraft}
              className={cn(
                'inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading transition-colors hover:bg-bg cursor-pointer',
                DISABLED_BTN_CLASSES
              )}
            >
              <Save className="h-3.5 w-3.5" />
              <span>{submitBatchMutation.isPending ? 'Saving...' : 'Save as Draft'}</span>
            </button>
          )}

          <button
            type="button"
            disabled={
              submitBatchMutation.isPending ||
              autoSaveBatchMutation.isPending ||
              (!isSingleRevisionMode && step === 5 && !isBatchReadyToSubmit)
            }
            onClick={handleNext}
            className={cn(
              'inline-flex h-10 items-center gap-1.5 rounded-lg bg-main px-5 text-xs font-semibold text-white transition-colors hover:bg-main-hover cursor-pointer',
              DISABLED_BTN_CLASSES
            )}
          >
            {isSingleRevisionMode ? (
              <>
                <Send className="h-3.5 w-3.5" />
                <span>
                  {submitBatchMutation.isPending ? 'Resubmitting...' : 'Resubmit Proposal'}
                </span>
              </>
            ) : step < 5 ? (
              <>
                <span>{autoSaveBatchMutation.isPending ? 'Saving...' : 'Continue'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5" />
                <span>
                  {submitBatchMutation.isPending
                    ? 'Submitting...'
                    : invitedStudents.length > 0 && pendingOrRejectedInvitesCount > 0
                      ? 'Submit Batch for Team Approval'
                      : 'Submit Proposals'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
