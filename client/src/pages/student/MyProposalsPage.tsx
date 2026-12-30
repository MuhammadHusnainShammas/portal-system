import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowUpDown,
  CheckCircle2,
  ChevronRight,
  CopyPlus,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { proposalService } from '../../services/proposalService.js';
import { getStudentProfilePath } from '../../services/studentService.js';
import { IFYPProposal, ProposalStatus } from '../../types/proposal.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { getStudentSemesterNumber } from '../../utils/studentSemester.js';
import { SemesterEligibilityBanner } from '../../components/student/SemesterEligibilityBanner.js';
import { SearchInput } from '../../components/shared/SearchInput.js';
import { CountFilterTabs } from '../../components/student/CountFilterTabs.js';
import { FormModal } from '../../components/shared/FormModal.js';
import { ProposalGroupCard } from '../../components/shared/ProposalGroupCard.js';
import { UserAvatar } from '../../components/shared/UserAvatar.js';
import { cn } from '../../utils/cn.js';

type FilterTab =
  | 'ALL'
  | 'DRAFT'
  | 'AWAITING_TEAM_APPROVAL'
  | 'PENDING'
  | 'REVISION_REQUESTED'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'TEAM_INVITES';

type SortMode = 'NEWEST' | 'OLDEST' | 'TITLE_ASC';

const DISABLED_BTN_CLASSES =
  'disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700';

const formatShortDate = (dateStr?: string): string => {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const getTeamGateState = (proposal: IFYPProposal, currentUserId?: string) => {
  const invites = proposal.invitedStudents || [];
  const total = invites.length;
  const accepted = invites.filter((i) => i.status === 'ACCEPTED').length;
  const rejected = invites.filter((i) => i.status === 'REJECTED').length;
  const pending = invites.filter((i) => i.status === 'PENDING').length;
  const ownerId = proposal.studentId?.id || proposal.studentId?._id;
  const isCreator = Boolean(currentUserId && ownerId === currentUserId);
  const allAccepted = total === 0 || accepted === total;
  const waitingHint =
    rejected > 0
      ? `${rejected} teammate${rejected === 1 ? '' : 's'} declined — cancel or update invite`
      : pending > 0
        ? `Waiting for ${pending} teammate${pending === 1 ? '' : 's'} to accept`
        : '';

  return {
    total,
    accepted,
    rejected,
    pending,
    allAccepted,
    isCreator,
    waitingHint,
  };
};

interface GroupedStudentBatch {
  key: string;
  submissionGroupId?: string;
  items: IFYPProposal[];
  primary: IFYPProposal;
  batchStatus: ProposalStatus;
  updatedAt: string;
  isInvitationEntry: boolean;
}

const deriveBatchStatus = (items: IFYPProposal[]): ProposalStatus => {
  if (items.some((i) => i.status === 'ACCEPTED')) return 'ACCEPTED';
  if (items.some((i) => i.status === 'COMPLETED')) return 'COMPLETED';
  if (items.some((i) => i.status === 'REVISION_REQUESTED')) return 'REVISION_REQUESTED';
  if (items.some((i) => i.status === 'PENDING')) return 'PENDING';
  if (items.some((i) => i.status === 'AWAITING_TEAM_APPROVAL')) return 'AWAITING_TEAM_APPROVAL';
  if (items.some((i) => i.status === 'DRAFT')) return 'DRAFT';
  if (items.every((i) => i.status === 'REJECTED')) return 'REJECTED';
  if (items.every((i) => i.status === 'WITHDRAWN')) return 'WITHDRAWN';
  return items[0].status;
};

export const MyProposalsPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuthStore();
  const studentSemesterNumber = getStudentSemesterNumber(currentUser);
  const isSemester7 = studentSemesterNumber === 7;

  const [searchTerm, setSearchTerm] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('NEWEST');
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'SINGLE' | 'BATCH';
    id: string;
    label: string;
  } | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  };

  const {
    data: proposals = [],
    isLoading: loadingProposals,
    isError: isErrorProposals,
    refetch: refetchProposals,
  } = useQuery({
    queryKey: ['myProposals'],
    queryFn: () => proposalService.getMyProposals(),
    refetchInterval: 15000,
  });

  const {
    data: teamInvites = [],
    isLoading: loadingInvites,
    refetch: refetchInvites,
  } = useQuery({
    queryKey: ['myTeamInvites'],
    queryFn: () => proposalService.getMyTeamInvites(),
    refetchInterval: 15000,
  });

  const groupedTeamInvites = useMemo<GroupedStudentBatch[]>(() => {
    const map = new Map<string, IFYPProposal[]>();
    teamInvites.forEach((inv) => {
      const key = inv.submissionGroupId || `single-${inv.id}`;
      const list = map.get(key) || [];
      list.push(inv);
      map.set(key, list);
    });

    return Array.from(map.entries()).map(([key, list]) => {
      const sorted = [...list].sort((a, b) => (a.batchOrder || 0) - (b.batchOrder || 0));
      const primary = sorted[0];
      const latestUpdated = sorted
        .map((i) => i.updatedAt || i.createdAt)
        .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];

      return {
        key,
        submissionGroupId: primary.submissionGroupId,
        items: sorted,
        primary,
        batchStatus: deriveBatchStatus(sorted),
        updatedAt: latestUpdated,
        isInvitationEntry: true,
      };
    });
  }, [teamInvites]);

  const groupedBatches = useMemo<GroupedStudentBatch[]>(() => {
    const map = new Map<string, IFYPProposal[]>();
    proposals.forEach((p) => {
      const key = p.submissionGroupId || `single-${p.id}`;
      const list = map.get(key) || [];
      list.push(p);
      map.set(key, list);
    });

    return Array.from(map.entries()).map(([key, list]) => {
      const sorted = [...list].sort((a, b) => (a.batchOrder || 0) - (b.batchOrder || 0));
      const primary = sorted[0];
      const ownerId = primary.studentId?.id || primary.studentId?._id;
      const isInvitationEntry = Boolean(currentUser?.id && ownerId !== currentUser.id);
      const latestUpdated = sorted
        .map((i) => i.updatedAt || i.createdAt)
        .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];

      return {
        key,
        submissionGroupId: primary.submissionGroupId,
        items: sorted,
        primary,
        batchStatus: deriveBatchStatus(sorted),
        updatedAt: latestUpdated,
        isInvitationEntry,
      };
    });
  }, [proposals, currentUser?.id]);

  // Combine creator batches + all non-duplicate invited batches for the "All" view
  const allCombinedBatches = useMemo<GroupedStudentBatch[]>(() => {
    const existingKeys = new Set(groupedBatches.map((b) => b.key));
    const pendingOrDeclinedInvites = groupedTeamInvites.filter((inv) => !existingKeys.has(inv.key));
    return [...groupedBatches, ...pendingOrDeclinedInvites];
  }, [groupedBatches, groupedTeamInvites]);

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => proposalService.duplicateProposal(id),
    onSuccess: (copy) => {
      queryClient.invalidateQueries({ queryKey: ['myProposals'] });
      showToast('success', `Duplicated "${copy.title}" as a new draft.`);
    },
    onError: (err: any) => {
      showToast('error', err?.response?.data?.message || 'Failed to duplicate proposal.');
    },
  });

  const duplicateBatchMutation = useMutation({
    mutationFn: async (batch: GroupedStudentBatch) => {
      if (batch.submissionGroupId) {
        return proposalService.duplicateBatch(batch.submissionGroupId);
      }
      const copy = await proposalService.duplicateProposal(batch.primary.id);
      return {
        submissionGroupId: copy.submissionGroupId || copy.id,
        proposals: [copy],
      };
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['myProposals'] });
      showToast(
        'success',
        `Duplicated ${res.proposals.length} proposal${res.proposals.length === 1 ? '' : 's'} into a new draft batch.`
      );
    },
    onError: (err: any) => {
      showToast('error', err?.response?.data?.message || 'Failed to duplicate proposal batch.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (target: { type: 'SINGLE' | 'BATCH'; id: string }) => {
      if (target.type === 'BATCH') {
        await proposalService.deleteBatch(target.id);
      } else {
        await proposalService.deleteProposal(target.id);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myProposals'] });
      setDeleteTarget(null);
      showToast('success', 'Deleted successfully.');
    },
    onError: (err: any) => {
      showToast('error', err?.response?.data?.message || 'Failed to delete.');
    },
  });

  const withdrawMutation = useMutation({
    mutationFn: async (vars: { type: 'SINGLE' | 'BATCH'; id: string }) => {
      if (vars.type === 'BATCH') {
        return proposalService.withdrawBatch(vars.id);
      }
      const res = await proposalService.withdrawProposal(vars.id);
      return [res];
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myProposals'] });
      showToast('success', 'Proposal withdrawn successfully.');
    },
    onError: (err: any) => {
      showToast('error', err?.response?.data?.message || 'Failed to withdraw.');
    },
  });

  const sendToSupervisorMutation = useMutation({
    mutationFn: (id: string) => proposalService.sendToSupervisor(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myProposals'] });
      showToast('success', 'Proposal batch sent to supervisor for review!');
    },
    onError: (err: any) => {
      showToast('error', err?.response?.data?.message || 'Failed to send to supervisor.');
    },
  });

  const respondInviteMutation = useMutation({
    mutationFn: ({ proposalId, decision }: { proposalId: string; decision: 'ACCEPT' | 'REJECT' }) =>
      proposalService.respondToInvite(proposalId, decision),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['myTeamInvites'] });
      queryClient.invalidateQueries({ queryKey: ['myProposals'] });
      showToast(
        'success',
        vars.decision === 'ACCEPT' ? 'Team invitation accepted!' : 'Team invitation declined.'
      );
    },
    onError: (err: any) => {
      showToast('error', err?.response?.data?.message || 'Unable to respond to invitation.');
    },
  });

  const cancelInviteMutation = useMutation({
    mutationFn: (vars: {
      submissionGroupId?: string;
      proposalId: string;
      studentId: string;
    }) => {
      if (vars.submissionGroupId) {
        return proposalService.cancelBatchInvite(vars.submissionGroupId, vars.studentId);
      }
      return proposalService.cancelTeamInvite(vars.proposalId, vars.studentId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myProposals'] });
      queryClient.invalidateQueries({ queryKey: ['myTeamInvites'] });
      showToast('success', 'Team invitation cancelled.');
    },
    onError: (err: any) => {
      showToast('error', err?.response?.data?.message || 'Failed to cancel invitation.');
    },
  });

  const tabCounts = useMemo(() => {
    const totalAllCount = allCombinedBatches.reduce((sum, b) => sum + b.items.length, 0);
    const counts: Record<FilterTab, number> = {
      ALL: totalAllCount,
      DRAFT: 0,
      AWAITING_TEAM_APPROVAL: 0,
      PENDING: 0,
      REVISION_REQUESTED: 0,
      ACCEPTED: 0,
      REJECTED: 0,
      WITHDRAWN: 0,
      TEAM_INVITES: groupedTeamInvites.length,
    };

    proposals.forEach((p) => {
      if (p.status === 'DRAFT') counts.DRAFT += 1;
      else if (p.status === 'AWAITING_TEAM_APPROVAL') counts.AWAITING_TEAM_APPROVAL += 1;
      else if (p.status === 'PENDING') counts.PENDING += 1;
      else if (p.status === 'REVISION_REQUESTED') counts.REVISION_REQUESTED += 1;
      else if (p.status === 'ACCEPTED' || p.status === 'COMPLETED') counts.ACCEPTED += 1;
      else if (p.status === 'REJECTED') counts.REJECTED += 1;
      else if (p.status === 'WITHDRAWN') counts.WITHDRAWN += 1;
    });

    return counts;
  }, [allCombinedBatches, proposals, groupedTeamInvites]);

  const readyToSendBatches = useMemo(
    () =>
      groupedBatches.filter((b) => {
        if (!b.items.some((i) => i.status === 'AWAITING_TEAM_APPROVAL')) return false;
        const gate = getTeamGateState(b.primary, currentUser?.id);
        return gate.isCreator && gate.allAccepted;
      }),
    [groupedBatches, currentUser?.id]
  );

  const declinedTeamBatches = useMemo(
    () =>
      groupedBatches.filter((b) => {
        if (!b.items.some((i) => i.status === 'AWAITING_TEAM_APPROVAL')) return false;
        const gate = getTeamGateState(b.primary, currentUser?.id);
        return gate.isCreator && gate.rejected > 0;
      }),
    [groupedBatches, currentUser?.id]
  );

  const acceptedProjectProposal = useMemo(
    () => proposals.find((p) => p.status === 'ACCEPTED' || p.status === 'COMPLETED') || null,
    [proposals]
  );

  const hasActivePendingBatch = useMemo(
    () =>
      proposals.some(
        (p) =>
          p.status === 'AWAITING_TEAM_APPROVAL' ||
          p.status === 'PENDING' ||
          p.status === 'REVISION_REQUESTED' ||
          p.status === 'ACCEPTED'
      ),
    [proposals]
  );

  const filteredAndSortedBatches = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const sourceBatches =
      activeTab === 'ALL'
        ? allCombinedBatches
        : activeTab === 'TEAM_INVITES'
          ? groupedTeamInvites
          : groupedBatches;

    const filtered = sourceBatches
      .map((batch) => {
        const matchingItems = batch.items.filter((p) => {
          if (activeTab !== 'ALL' && activeTab !== 'TEAM_INVITES') {
            if (activeTab === 'ACCEPTED') {
              if (p.status !== 'ACCEPTED' && p.status !== 'COMPLETED') return false;
            } else if (p.status !== activeTab) {
              return false;
            }
          }

          if (!q) return true;
          const supName = p.targetTeacherId
            ? `${p.targetTeacherId.firstName} ${p.targetTeacherId.lastName}`.toLowerCase()
            : '';
          const ownerName = p.studentId
            ? `${p.studentId.firstName} ${p.studentId.lastName}`.toLowerCase()
            : '';
          const code = (p.proposalCode || p.id || '').toLowerCase();
          const cat = (p.category || '').toLowerCase();
          return (
            p.title.toLowerCase().includes(q) ||
            code.includes(q) ||
            cat.includes(q) ||
            supName.includes(q) ||
            ownerName.includes(q)
          );
        });

        return { ...batch, items: matchingItems };
      })
      .filter((b) => b.items.length > 0);

    return filtered.sort((a, b) => {
      if (sortMode === 'TITLE_ASC') {
        return a.primary.title.localeCompare(b.primary.title);
      }
      const timeA = new Date(a.updatedAt).getTime();
      const timeB = new Date(b.updatedAt).getTime();
      return sortMode === 'OLDEST' ? timeA - timeB : timeB - timeA;
    });
  }, [allCombinedBatches, groupedTeamInvites, groupedBatches, activeTab, searchTerm, sortMode]);

  const handleCopyCode = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCodeId(id);
      window.setTimeout(() => setCopiedCodeId(null), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const toggleExpanded = (key: string) => {
    setExpandedKeys((prev) => ({
      ...prev,
      [key]: !(prev[key] ?? true),
    }));
  };

  const tabs: Array<{ key: FilterTab; label: string }> = [
    { key: 'ALL', label: 'All' },
    { key: 'DRAFT', label: 'Drafts' },
    { key: 'AWAITING_TEAM_APPROVAL', label: 'Awaiting Team' },
    { key: 'PENDING', label: 'Submitted' },
    { key: 'REVISION_REQUESTED', label: 'Revision Required' },
    { key: 'ACCEPTED', label: 'Approved' },
    { key: 'REJECTED', label: 'Rejected' },
    { key: 'WITHDRAWN', label: 'Withdrawn' },
    { key: 'TEAM_INVITES', label: 'Team Invites' },
  ];

  const isLoadingView =
    activeTab === 'TEAM_INVITES'
      ? loadingInvites
      : activeTab === 'ALL'
        ? loadingProposals && loadingInvites
        : loadingProposals;

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-8">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-heading">My Proposals</h1>
          <p className="mt-1 text-sm text-text">
            Manage proposal batches (1–3 ideas), supervisor revisions, and teammate invitations.
          </p>
        </div>

        {isSemester7 && (
          <button
            type="button"
            disabled={Boolean(acceptedProjectProposal) || hasActivePendingBatch}
            onClick={() => navigate('/student/proposals/new')}
            title={
              acceptedProjectProposal
                ? 'Locked: you are already part of an accepted FYP project'
                : hasActivePendingBatch
                  ? 'You already have an active proposal batch under review'
                  : 'Create a new FYP proposal batch'
            }
            className={cn(
              'inline-flex h-10 items-center gap-2 rounded-lg bg-main px-4 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-main-hover cursor-pointer self-start sm:self-auto',
              DISABLED_BTN_CLASSES
            )}
          >
            <Plus className="h-4 w-4" />
            <span>Create New Proposal</span>
          </button>
        )}
      </div>

      {/* Semester Eligibility Info Banner (Semesters 1-6 or Semester 8+) */}
      {!isSemester7 && <SemesterEligibilityBanner semesterNumber={studentSemesterNumber} />}

      {/* Post-Acceptance Project Lock Banner */}
      {acceptedProjectProposal && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-success/30 bg-success/10 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
            <div className="text-xs">
              <p className="font-bold text-heading">
                Active FYP Project Locked — &ldquo;{acceptedProjectProposal.title}&rdquo;
              </p>
              <p className="mt-0.5 text-text">
                Your selected proposal was accepted! Manage milestones and tasks inside your shared Project Workspace.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/student/project')}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-main px-4 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer"
          >
            <span>Open Project Workspace</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Ready-to-Send Team Approval Banners */}
      {readyToSendBatches.map((batch) => (
        <div
          key={`ready-${batch.key}`}
          className="flex flex-col justify-between gap-3 rounded-xl border border-success/30 bg-success/10 p-4 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
            <div className="text-xs">
              <p className="font-bold text-heading">
                Ready to submit! Forward your {batch.items.length}-proposal submission to your supervisor.
              </p>
              <p className="mt-0.5 text-text">
                Target Supervisor:{' '}
                <strong className="text-heading">
                  {batch.primary.targetTeacherId
                    ? `${batch.primary.targetTeacherId.firstName} ${batch.primary.targetTeacherId.lastName}`
                    : 'Selected supervisor'}
                </strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!isSemester7 || sendToSupervisorMutation.isPending}
            title={!isSemester7 ? 'FYP proposals are only open to 7th Semester students' : undefined}
            onClick={() => sendToSupervisorMutation.mutate(batch.primary.id)}
            className={cn(
              'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-main px-4 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-main-hover cursor-pointer',
              DISABLED_BTN_CLASSES
            )}
          >
            <Send className="h-3.5 w-3.5" />
            <span>
              {sendToSupervisorMutation.isPending ? 'Sending...' : 'Send to Supervisor'}
            </span>
          </button>
        </div>
      ))}

      {declinedTeamBatches.map((batch) => (
        <div
          key={`declined-${batch.key}`}
          className="flex flex-col justify-between gap-3 rounded-xl border border-danger/30 bg-danger/10 p-4 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
            <div className="text-xs">
              <p className="font-bold text-danger">Team Invitation Declined</p>
              <p className="mt-0.5 text-heading">
                A teammate declined your invite on this batch. Cancel the declined invite or edit your team before sending.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate(`/student/proposals/${batch.primary.id}/edit`)}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-danger/30 bg-card px-4 text-xs font-semibold text-danger hover:bg-danger/10 cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Edit Batch</span>
          </button>
        </div>
      ))}

      {/* Search, Sort & Filter Toolbar */}
      <div className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-xs">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <SearchInput
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder="Search proposals by title, ID, category, or supervisor..."
            className="flex-1"
          />

          <div className="flex items-center gap-2 shrink-0">
            <ArrowUpDown className="h-4 w-4 text-text" />
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="Sort proposals"
              className="h-10 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-heading"
            >
              <option value="NEWEST">Newest First</option>
              <option value="OLDEST">Oldest First</option>
              <option value="TITLE_ASC">Title A–Z</option>
            </select>
          </div>
        </div>

        <CountFilterTabs
          tabs={tabs.map((tab) => ({
            key: tab.key,
            label: tab.label,
            count: tabCounts[tab.key],
          }))}
          activeKey={activeTab}
          onChange={setActiveTab}
        />
      </div>

      {/* Main Content */}
      {isLoadingView ? (
        <div className="rounded-xl border border-border bg-card p-6 space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-lg bg-bg" />
          ))}
        </div>
      ) : isErrorProposals ? (
        <div className="rounded-xl border border-danger/30 bg-card p-10 text-center">
          <AlertCircle className="mx-auto mb-3 h-10 w-10 text-danger" />
          <h2 className="text-base font-bold text-heading">Failed to Load Proposals</h2>
          <button
            type="button"
            onClick={() => {
              refetchProposals();
              refetchInvites();
            }}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-main px-4 py-2 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      ) : filteredAndSortedBatches.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-12 text-center">
          {activeTab === 'TEAM_INVITES' ? (
            <Users className="mx-auto mb-3 h-10 w-10 text-text/40" />
          ) : (
            <FileText className="mx-auto mb-3 h-11 w-11 text-text/40" />
          )}
          <h2 className="text-base font-bold text-heading">
            {activeTab === 'TEAM_INVITES'
              ? 'No Incoming Team Invitations'
              : proposals.length === 0
                ? 'No Proposals Yet'
                : 'No Matching Proposals'}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-text">
            {activeTab === 'TEAM_INVITES'
              ? 'When classmates invite you to join their FYP proposal batch, invitations will appear here.'
              : proposals.length === 0
                ? 'Submit 1–3 FYP proposals to your chosen faculty supervisor.'
                : 'Try clearing your search query or switching filter tabs.'}
          </p>
          {activeTab !== 'TEAM_INVITES' && proposals.length === 0 && isSemester7 && (
            <button
              type="button"
              onClick={() => navigate('/student/proposals/new')}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-main px-4 py-2 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Create New Proposal
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredAndSortedBatches.map((batch) => {
            const firstItem = batch.primary;
            const gate = getTeamGateState(firstItem, currentUser?.id);
            const isExpanded = expandedKeys[batch.key] ?? true;

            const ownerId = firstItem.studentId?.id || firstItem.studentId?._id || '';
            const ownerName = firstItem.studentId
              ? `${firstItem.studentId.firstName} ${firstItem.studentId.lastName}`
              : 'Classmate';
            const supervisorName = firstItem.targetTeacherId
              ? `${firstItem.targetTeacherId.firstName} ${firstItem.targetTeacherId.lastName}`
              : 'Unassigned';

            const isDraftBatch = batch.items.every((i) => i.status === 'DRAFT');
            const isDeletableBatch = batch.items.every(
              (i) => i.status === 'DRAFT' || i.status === 'REJECTED' || i.status === 'WITHDRAWN'
            );
            const canEditBatch =
              gate.isCreator &&
              (isDraftBatch || batch.items.some((i) => i.status === 'AWAITING_TEAM_APPROVAL'));
            const canWithdrawBatch =
              gate.isCreator &&
              batch.items.some(
                (i) => i.status === 'PENDING' || i.status === 'AWAITING_TEAM_APPROVAL'
              ) &&
              !batch.items.some((i) => i.status === 'ACCEPTED');

            const myInvite = (firstItem.invitedStudents || []).find(
              (entry) => (entry.studentId?.id || entry.studentId?._id) === currentUser?.id
            );

            const extraBadges = batch.isInvitationEntry ? (
              <span className="inline-flex items-center rounded-full border border-main/25 bg-main/10 px-2.5 py-0.5 text-[11px] font-semibold text-main">
                Invitation
              </span>
            ) : undefined;

            const headerActions = batch.isInvitationEntry ? (
              myInvite?.status === 'PENDING' ? (
                <>
                  <button
                    type="button"
                    disabled={respondInviteMutation.isPending}
                    onClick={() =>
                      respondInviteMutation.mutate({ proposalId: firstItem.id, decision: 'REJECT' })
                    }
                    className="h-8 rounded-lg border border-danger/30 bg-card px-3 text-xs font-semibold text-danger hover:bg-danger/10 cursor-pointer"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    disabled={!isSemester7 || respondInviteMutation.isPending}
                    title={!isSemester7 ? 'Only 7th Semester students can accept FYP team invitations' : undefined}
                    onClick={() =>
                      respondInviteMutation.mutate({ proposalId: firstItem.id, decision: 'ACCEPT' })
                    }
                    className={cn(
                      'inline-flex h-8 items-center gap-1.5 rounded-lg bg-main px-3 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer',
                      DISABLED_BTN_CLASSES
                    )}
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Accept Invite</span>
                  </button>
                </>
              ) : myInvite ? (
                <span
                  className={cn(
                    'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                    myInvite.status === 'ACCEPTED'
                      ? 'bg-success/10 text-success'
                      : 'bg-danger/10 text-danger'
                  )}
                >
                  {myInvite.status === 'ACCEPTED' ? 'Joined Team' : 'Declined'}
                </span>
              ) : undefined
            ) : (
              <>
                {gate.isCreator && batch.batchStatus === 'AWAITING_TEAM_APPROVAL' && (
                  <button
                    type="button"
                    disabled={!isSemester7 || !gate.allAccepted || sendToSupervisorMutation.isPending}
                    title={
                      !isSemester7
                        ? 'FYP proposals are only open to 7th Semester students'
                        : gate.waitingHint || 'Send batch to supervisor'
                    }
                    onClick={() => sendToSupervisorMutation.mutate(firstItem.id)}
                    className={cn(
                      'inline-flex h-8 items-center gap-1.5 rounded-lg bg-main px-3 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer',
                      DISABLED_BTN_CLASSES
                    )}
                  >
                    <Send className="h-3 w-3" />
                    <span>Send to Supervisor</span>
                  </button>
                )}

                {canEditBatch && isSemester7 && (
                  <button
                    type="button"
                    onClick={() => navigate(`/student/proposals/${firstItem.id}/edit`)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>{isDraftBatch ? 'Resume Draft' : 'Edit Batch'}</span>
                  </button>
                )}

                {!acceptedProjectProposal && isSemester7 && (
                  <button
                    type="button"
                    disabled={duplicateBatchMutation.isPending}
                    onClick={() => duplicateBatchMutation.mutate(batch)}
                    title="Duplicate entire batch as a new draft"
                    className={cn(
                      'inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-heading hover:bg-bg cursor-pointer',
                      DISABLED_BTN_CLASSES
                    )}
                  >
                    <CopyPlus className="h-3.5 w-3.5 text-main" />
                    <span>Duplicate Batch</span>
                  </button>
                )}

                {canWithdrawBatch && (
                  <button
                    type="button"
                    disabled={withdrawMutation.isPending}
                    onClick={() =>
                      withdrawMutation.mutate(
                        batch.submissionGroupId
                          ? { type: 'BATCH', id: batch.submissionGroupId }
                          : { type: 'SINGLE', id: firstItem.id }
                      )
                    }
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-danger/30 bg-card px-3 text-xs font-semibold text-danger hover:bg-danger/10 cursor-pointer"
                  >
                    <span>Withdraw</span>
                  </button>
                )}

                {isDeletableBatch && gate.isCreator && (
                  <button
                    type="button"
                    onClick={() =>
                      setDeleteTarget({
                        type: batch.submissionGroupId ? 'BATCH' : 'SINGLE',
                        id: batch.submissionGroupId || firstItem.id,
                        label:
                          batch.items.length > 1
                            ? `this ${batch.items.length}-proposal batch`
                            : `"${firstItem.title}"`,
                      })
                    }
                    aria-label="Delete proposal batch"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-danger/25 bg-card text-danger hover:bg-danger/10 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </>
            );

            // Creator Team Invitations & Cancel Invite Gate Bar
            const showTeamInvitesBar =
              gate.isCreator &&
              (batch.batchStatus === 'AWAITING_TEAM_APPROVAL' || batch.batchStatus === 'DRAFT') &&
              (firstItem.invitedStudents || []).length > 0;

            const groupBanner = showTeamInvitesBar ? (
              <div className="flex flex-col gap-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-heading inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-main" />
                    Team Invitations ({gate.accepted}/{gate.total} Accepted)
                  </span>
                  {gate.waitingHint && (
                    <span className="text-[11px] font-medium text-text">{gate.waitingHint}</span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {(firstItem.invitedStudents || []).map((inv, idx) => {
                    const invUserId = inv.studentId?.id || inv.studentId?._id || '';
                    const invName = inv.studentId
                      ? `${inv.studentId.firstName} ${inv.studentId.lastName}`
                      : 'Teammate';
                    return (
                      <div
                        key={invUserId || idx}
                        className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-1.5"
                      >
                        <UserAvatar
                          firstName={inv.studentId?.firstName}
                          lastName={inv.studentId?.lastName}
                          fallbackInitials="ST"
                          size="xs"
                        />
                        {invUserId ? (
                          <Link
                            to={getStudentProfilePath(currentUser?.role, invUserId, currentUser?.id)}
                            className="font-semibold text-heading hover:text-main hover:underline"
                          >
                            {invName}
                          </Link>
                        ) : (
                          <span className="font-semibold text-heading">{invName}</span>
                        )}

                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                            inv.status === 'ACCEPTED'
                              ? 'bg-success/10 text-success'
                              : inv.status === 'REJECTED'
                                ? 'bg-danger/10 text-danger'
                                : 'bg-pending/10 text-pending'
                          )}
                        >
                          {inv.status}
                        </span>

                        {inv.status !== 'ACCEPTED' && invUserId && (
                          <button
                            type="button"
                            disabled={cancelInviteMutation.isPending}
                            onClick={() =>
                              cancelInviteMutation.mutate({
                                submissionGroupId: batch.submissionGroupId,
                                proposalId: firstItem.id,
                                studentId: invUserId,
                              })
                            }
                            title="Cancel invitation"
                            className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold text-danger hover:bg-danger/10 cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                            <span>Cancel Invite</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : undefined;

            return (
              <ProposalGroupCard
                key={batch.key}
                isExpanded={isExpanded}
                onToggleExpand={() => toggleExpanded(batch.key)}
                avatar={
                  batch.isInvitationEntry
                    ? {
                        firstName: firstItem.studentId?.firstName,
                        lastName: firstItem.studentId?.lastName,
                        fallbackInitials: 'ST',
                      }
                    : {
                        firstName: firstItem.targetTeacherId?.firstName,
                        lastName: firstItem.targetTeacherId?.lastName,
                        fallbackInitials: 'TR',
                      }
                }
                titleNode={
                  batch.isInvitationEntry ? (
                    <span className="text-sm font-bold text-heading">
                      Invited by{' '}
                      {ownerId ? (
                        <Link
                          to={getStudentProfilePath(currentUser?.role, ownerId, currentUser?.id)}
                          onClick={(e) => e.stopPropagation()}
                          className="text-main hover:underline"
                        >
                          {ownerName}
                        </Link>
                      ) : (
                        ownerName
                      )}
                    </span>
                  ) : (
                    <span className="text-sm font-bold text-heading">
                      Supervisor: {supervisorName}
                    </span>
                  )
                }
                proposalCount={batch.items.length}
                batchStatus={batch.batchStatus}
                extraBadges={extraBadges}
                metaContent={
                  batch.isInvitationEntry ? (
                    <>
                      <span>Supervisor: {supervisorName}</span>
                      <span>Updated {formatShortDate(batch.updatedAt)}</span>
                    </>
                  ) : (
                    <>
                      <span>Updated {formatShortDate(batch.updatedAt)}</span>
                      <span>{firstItem.projectType || 'Individual FYP'}</span>
                    </>
                  )
                }
                headerActions={headerActions}
                groupBanner={groupBanner}
                proposals={batch.items}
                copiedCodeId={copiedCodeId}
                onCopyCode={handleCopyCode}
                renderProposalTitle={(p) => (
                  <Link
                    to={`/student/proposals/${p.id}`}
                    className="block text-sm font-bold text-heading hover:text-main hover:underline truncate"
                  >
                    {p.title}
                  </Link>
                )}
                renderProposalActions={(p) => (
                  <>
                    {gate.isCreator && p.status === 'REVISION_REQUESTED' && (
                      <button
                        type="button"
                        onClick={() => navigate(`/student/proposals/${p.id}/edit`)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-main px-3 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Edit &amp; Resubmit</span>
                      </button>
                    )}

                    <Link
                      to={`/student/proposals/${p.id}`}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-heading hover:bg-bg"
                    >
                      <span>{batch.isInvitationEntry ? 'View Proposal' : 'Details'}</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Link>

                    {!batch.isInvitationEntry && (
                      <button
                        type="button"
                        disabled={duplicateMutation.isPending}
                        onClick={() => duplicateMutation.mutate(p.id)}
                        title="Duplicate as draft"
                        aria-label="Duplicate proposal"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-text hover:bg-bg hover:text-heading cursor-pointer"
                      >
                        <CopyPlus className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </>
                )}
                renderProposalFooter={(p) => {
                  const notes = p.revisionNotes || p.revisionFeedback;
                  return (
                    <>
                      {p.status === 'REVISION_REQUESTED' && notes && (
                        <div className="flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-xs dark:border-blue-500/25 dark:bg-blue-500/10">
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                          <div>
                            <span className="font-bold text-blue-900 dark:text-blue-300">
                              Supervisor Revision Notes:
                            </span>{' '}
                            <span className="text-heading">{notes}</span>
                          </div>
                        </div>
                      )}

                      {p.status === 'REJECTED' && p.rejectionReason && (
                        <div className="rounded-lg border border-rose-200 bg-rose-50/60 p-3 text-xs dark:border-rose-500/25 dark:bg-rose-500/10">
                          <span className="font-bold text-rose-800 dark:text-rose-300">
                            Rejection Note:
                          </span>{' '}
                          <span className="text-heading">{p.rejectionReason}</span>
                        </div>
                      )}
                    </>
                  );
                }}
              />
            );
          })}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <FormModal
          isOpen={Boolean(deleteTarget)}
          onClose={() => !deleteMutation.isPending && setDeleteTarget(null)}
          title="Delete Proposal Batch?"
          maxWidthClass="max-w-sm"
        >
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-text">
              Are you sure you want to permanently delete {deleteTarget.label}? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => setDeleteTarget(null)}
                className="h-9 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() =>
                  deleteMutation.mutate({ type: deleteTarget.type, id: deleteTarget.id })
                }
                className={cn(
                  'h-9 rounded-lg bg-danger px-4 text-xs font-semibold text-white hover:opacity-90 cursor-pointer',
                  DISABLED_BTN_CLASSES
                )}
              >
                {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </FormModal>
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className={cn(
            'fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold shadow-lg',
            toast.type === 'success'
              ? 'border-success/30 bg-card text-success'
              : 'border-danger/30 bg-card text-danger'
          )}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span className="text-heading">{toast.message}</span>
        </div>
      )}
    </div>
  );
};
