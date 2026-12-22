import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowUpDown,
  BrainCircuit,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  CopyPlus,
  FileEdit,
  FileText,
  Info,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { proposalService } from '../../services/proposalService.js';
import { getStudentProfilePath } from '../../services/studentService.js';
import { IFYPProposal, ProposalStatus } from '../../types/proposal.js';
import { useAuthStore } from '../../store/useAuthStore.js';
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

const getInitials = (first?: string, last?: string): string => {
  const f = (first || '').trim()[0] || '';
  const l = (last || '').trim()[0] || '';
  return (f + l).toUpperCase() || 'NA';
};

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
  const allAccepted = total > 0 && accepted === total;
  const waitingHint =
    rejected > 0
      ? `${rejected} teammate${rejected === 1 ? '' : 's'} declined — edit proposal to update team`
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

const getStatusBadgeConfig = (status: ProposalStatus) => {
  switch (status) {
    case 'DRAFT':
      return {
        label: 'Draft',
        classes: 'bg-bg text-text border border-border',
        Icon: FileEdit,
      };
    case 'AWAITING_TEAM_APPROVAL':
      return {
        label: 'Awaiting Team',
        classes: 'bg-pending/10 text-pending border border-pending/20',
        Icon: Users,
      };
    case 'PENDING':
      return {
        label: 'Under Review',
        classes: 'bg-pending/10 text-pending border border-pending/20',
        Icon: Clock,
      };
    case 'REVISION_REQUESTED':
      return {
        label: 'Revision Required',
        classes: 'bg-main/10 text-main border border-main/20',
        Icon: AlertCircle,
      };
    case 'ACCEPTED':
      return {
        label: 'Approved',
        classes: 'bg-success/10 text-success border border-success/20',
        Icon: CheckCircle2,
      };
    case 'COMPLETED':
      return {
        label: 'Completed',
        classes: 'bg-success/10 text-success border border-success/20',
        Icon: CheckCircle2,
      };
    case 'REJECTED':
      return {
        label: 'Rejected',
        classes: 'bg-danger/10 text-danger border border-danger/20',
        Icon: XCircle,
      };
    case 'WITHDRAWN':
    default:
      return {
        label: 'Withdrawn',
        classes: 'bg-bg text-text border border-border',
        Icon: Info,
      };
  }
};

export const MyProposalsPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuthStore();

  const [searchTerm, setSearchTerm] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('NEWEST');
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [detailProposal, setDetailProposal] = useState<IFYPProposal | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<IFYPProposal | null>(null);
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

  const deleteMutation = useMutation({
    mutationFn: (id: string) => proposalService.deleteProposal(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myProposals'] });
      setDeleteTarget(null);
      showToast('success', 'Proposal deleted successfully.');
    },
    onError: (err: any) => {
      showToast('error', err?.response?.data?.message || 'Failed to delete proposal.');
    },
  });

  const withdrawMutation = useMutation({
    mutationFn: (id: string) => proposalService.withdrawProposal(id),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['myProposals'] });
      setDetailProposal(updated);
      showToast('success', 'Proposal withdrawn successfully.');
    },
    onError: (err: any) => {
      showToast('error', err?.response?.data?.message || 'Failed to withdraw proposal.');
    },
  });

  const sendToSupervisorMutation = useMutation({
    mutationFn: (id: string) => proposalService.sendToSupervisor(id),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['myProposals'] });
      setDetailProposal(updated);
      showToast('success', 'Proposal sent to supervisor for review!');
    },
    onError: (err: any) => {
      showToast('error', err?.response?.data?.message || 'Failed to send proposal to supervisor.');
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

  const tabCounts = useMemo(() => {
    const counts: Record<FilterTab, number> = {
      ALL: proposals.length,
      DRAFT: 0,
      AWAITING_TEAM_APPROVAL: 0,
      PENDING: 0,
      REVISION_REQUESTED: 0,
      ACCEPTED: 0,
      REJECTED: 0,
      WITHDRAWN: 0,
      TEAM_INVITES: teamInvites.length,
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
  }, [proposals, teamInvites]);

  const readyToSendProposals = useMemo(
    () =>
      proposals.filter((p) => {
        if (p.status !== 'AWAITING_TEAM_APPROVAL') return false;
        const gate = getTeamGateState(p, currentUser?.id);
        return gate.isCreator && gate.allAccepted;
      }),
    [proposals, currentUser?.id]
  );

  const declinedTeamProposals = useMemo(
    () =>
      proposals.filter((p) => {
        if (p.status !== 'AWAITING_TEAM_APPROVAL') return false;
        const gate = getTeamGateState(p, currentUser?.id);
        return gate.isCreator && gate.rejected > 0;
      }),
    [proposals, currentUser?.id]
  );

  const acceptedProjectProposal = useMemo(
    () => proposals.find((p) => p.status === 'ACCEPTED' || p.status === 'COMPLETED') || null,
    [proposals]
  );

  const filteredAndSortedProposals = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    const filtered = proposals.filter((p) => {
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
      const code = (p.proposalCode || p.id || '').toLowerCase();
      const cat = (p.category || '').toLowerCase();
      return (
        p.title.toLowerCase().includes(q) ||
        code.includes(q) ||
        cat.includes(q) ||
        supName.includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortMode === 'TITLE_ASC') {
        return a.title.localeCompare(b.title);
      }
      const timeA = new Date(a.updatedAt || a.createdAt).getTime();
      const timeB = new Date(b.updatedAt || b.createdAt).getTime();
      return sortMode === 'OLDEST' ? timeA - timeB : timeB - timeA;
    });
  }, [proposals, activeTab, searchTerm, sortMode]);

  const handleCopyCode = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCodeId(id);
      window.setTimeout(() => setCopiedCodeId(null), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const tabs: Array<{ key: FilterTab; label: string }> = [
    { key: 'ALL', label: 'All' },
    { key: 'DRAFT', label: 'Drafts' },
    { key: 'AWAITING_TEAM_APPROVAL', label: 'Awaiting Team' },
    { key: 'PENDING', label: 'Under Review' },
    { key: 'REVISION_REQUESTED', label: 'Revision Required' },
    { key: 'ACCEPTED', label: 'Approved' },
    { key: 'REJECTED', label: 'Rejected' },
    { key: 'WITHDRAWN', label: 'Withdrawn' },
    { key: 'TEAM_INVITES', label: 'Team Invites' },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-8">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-heading">My Proposals</h1>
          <p className="mt-1 text-sm text-text">
            Manage FYP drafts, supervisor submissions, revision requests, and teammate invitations.
          </p>
        </div>

        <button
          type="button"
          disabled={Boolean(acceptedProjectProposal)}
          onClick={() => navigate('/student/proposals/new')}
          title={
            acceptedProjectProposal
              ? 'Locked: you are already part of an accepted FYP project'
              : 'Create a new FYP proposal'
          }
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-main px-4 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-main-hover disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Create New Proposal</span>
        </button>
      </div>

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
                Because your proposal has been accepted, creating or sending new proposals and
                joining other teams is disabled. Manage your milestones, checklist, and Kanban board
                inside your shared Project Workspace.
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

      {/* Team Approval Notifications for Proposal Creator */}
      {readyToSendProposals.map((readyProp) => (
        <div
          key={`ready-${readyProp.id}`}
          className="flex flex-col justify-between gap-3 rounded-xl border border-success/30 bg-success/10 p-4 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
            <div className="text-xs">
              <p className="font-bold text-heading">
                All teammates have accepted! You can now send your proposal to the supervisor.
              </p>
              <p className="mt-0.5 text-text">
                &ldquo;{readyProp.title}&rdquo; is ready to be forwarded to{' '}
                <strong className="text-heading">
                  {readyProp.targetTeacherId
                    ? `${readyProp.targetTeacherId.firstName} ${readyProp.targetTeacherId.lastName}`
                    : 'your selected supervisor'}
                </strong>
                .
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={sendToSupervisorMutation.isPending}
            onClick={() => sendToSupervisorMutation.mutate(readyProp.id)}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-main px-4 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-main-hover disabled:opacity-50 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            <span>
              {sendToSupervisorMutation.isPending ? 'Sending...' : 'Send to Supervisor'}
            </span>
          </button>
        </div>
      ))}

      {declinedTeamProposals.map((declinedProp) => (
        <div
          key={`declined-${declinedProp.id}`}
          className="flex flex-col justify-between gap-3 rounded-xl border border-danger/30 bg-danger/10 p-4 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
            <div className="text-xs">
              <p className="font-bold text-danger">
                Team Invitation Declined on &ldquo;{declinedProp.title}&rdquo;
              </p>
              <p className="mt-0.5 text-heading">
                One or more teammates declined your invite. Edit the proposal to remove or replace
                them before sending to your supervisor.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate(`/student/proposals/${declinedProp.id}/edit`)}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-danger/30 bg-card px-4 text-xs font-semibold text-danger hover:bg-danger/10 cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Edit Team</span>
          </button>
        </div>
      ))}

      {/* Search, Sort & Filter Toolbar */}
      <div className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-xs">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search proposals by title, ID, category, or supervisor..."
              className="h-10 w-full rounded-lg border border-border bg-card pl-10 pr-3 text-sm text-heading placeholder:text-text"
            />
          </div>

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

        {/* Filter Pill Tabs with Live Counts */}
        <div className="flex flex-wrap items-center gap-2">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            const count = tabCounts[tab.key];
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  'inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                  isActive
                    ? 'bg-main text-white shadow-xs'
                    : 'bg-bg text-text hover:bg-border hover:text-heading'
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none',
                    isActive ? 'bg-white/20 text-white' : 'bg-card text-heading'
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Area */}
      {activeTab === 'TEAM_INVITES' ? (
        loadingInvites ? (
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <div key={i} className="h-28 animate-pulse rounded-xl border border-border bg-card p-5" />
            ))}
          </div>
        ) : teamInvites.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-12 text-center">
            <Users className="mx-auto mb-3 h-10 w-10 text-text/40" />
            <h2 className="text-base font-bold text-heading">No Incoming Team Invitations</h2>
            <p className="mt-1 text-xs text-text">
              When classmates invite you to join their FYP proposal team, invitations will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {teamInvites.map((inv) => {
              const myInvite = (inv.invitedStudents || []).find(
                (entry) =>
                  (entry.studentId?.id || entry.studentId?._id) === currentUser?.id
              );
              const myStatus = myInvite?.status || 'PENDING';
              const ownerId = inv.studentId?.id || inv.studentId?._id || '';
              const ownerName = inv.studentId
                ? `${inv.studentId.firstName} ${inv.studentId.lastName}`
                : 'Classmate';
              const supervisorName = inv.targetTeacherId
                ? `${inv.targetTeacherId.firstName} ${inv.targetTeacherId.lastName}`
                : 'Unassigned';

              return (
                <div
                  key={inv.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-5 shadow-xs sm:flex-row sm:items-center"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-main">
                        {inv.proposalCode || `PROP-${inv.id.slice(-4).toUpperCase()}`}
                      </span>
                      <span className="rounded-full bg-bg px-2.5 py-0.5 text-[11px] font-medium text-text">
                        {inv.category || 'Software Engineering'}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-heading">{inv.title}</h3>
                    <p className="text-xs text-text">
                      Invited by{' '}
                      {ownerId ? (
                        <Link
                          to={getStudentProfilePath(currentUser?.role, ownerId, currentUser?.id)}
                          className="font-bold text-main hover:underline"
                        >
                          {ownerName}
                        </Link>
                      ) : (
                        <strong className="text-heading">{ownerName}</strong>
                      )}{' '}
                      &bull; Supervisor: <strong className="text-heading">{supervisorName}</strong>
                    </p>
                    {inv.technologies && inv.technologies.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {inv.technologies.slice(0, 5).map((tech) => (
                          <span
                            key={tech}
                            className="rounded-full bg-bg px-2.5 py-0.5 text-[11px] font-medium text-heading/80"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {myStatus === 'PENDING' ? (
                      <>
                        <button
                          type="button"
                          disabled={respondInviteMutation.isPending}
                          onClick={() =>
                            respondInviteMutation.mutate({ proposalId: inv.id, decision: 'REJECT' })
                          }
                          className="h-9 rounded-lg border border-danger/30 bg-card px-3 text-xs font-semibold text-danger hover:bg-danger/10 cursor-pointer"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          disabled={respondInviteMutation.isPending}
                          onClick={() =>
                            respondInviteMutation.mutate({ proposalId: inv.id, decision: 'ACCEPT' })
                          }
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-main px-3.5 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          <span>Accept Invite</span>
                        </button>
                      </>
                    ) : (
                      <span
                        className={cn(
                          'rounded-full px-3 py-1 text-xs font-semibold',
                          myStatus === 'ACCEPTED'
                            ? 'bg-success/10 text-success'
                            : 'bg-danger/10 text-danger'
                        )}
                      >
                        {myStatus === 'ACCEPTED' ? 'Joined Team' : 'Declined'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : loadingProposals ? (
        <div className="rounded-xl border border-border bg-card p-6 space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-lg bg-bg" />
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
      ) : filteredAndSortedProposals.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-12 text-center">
          <FileText className="mx-auto mb-3 h-11 w-11 text-text/40" />
          <h2 className="text-base font-bold text-heading">
            {proposals.length === 0 ? 'No Proposals Yet' : 'No Matching Proposals'}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-text">
            {proposals.length === 0
              ? 'Start drafting your Final Year Project proposal with our 4-step wizard and AI supervisor matching.'
              : 'Try clearing your search query or switching filter tabs.'}
          </p>
          {proposals.length === 0 && (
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
        /* Proposals Table */
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-bg text-[11px] font-bold uppercase tracking-wider text-text">
                <tr>
                  <th className="px-5 py-3.5">Proposal</th>
                  <th className="px-4 py-3.5">Supervisor</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Dates</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border">
                {filteredAndSortedProposals.map((p) => {
                  const code = p.proposalCode || `PROP-${p.id.slice(-4).toUpperCase()}`;
                  const badge = getStatusBadgeConfig(p.status);
                  const StatusIcon = badge.Icon;
                  const gate = getTeamGateState(p, currentUser?.id);
                  const canEdit =
                    p.status === 'DRAFT' ||
                    p.status === 'REVISION_REQUESTED' ||
                    (p.status === 'AWAITING_TEAM_APPROVAL' && gate.isCreator);
                  const canDelete =
                    p.status === 'DRAFT' || p.status === 'REJECTED' || p.status === 'WITHDRAWN';

                  return (
                    <tr key={p.id} className="transition-colors hover:bg-bg/40">
                      {/* PROPOSAL COLUMN */}
                      <td className="px-5 py-4 max-w-xs">
                        <p className="truncate font-bold text-heading" title={p.title}>
                          {p.title}
                        </p>

                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleCopyCode(p.id, code)}
                            title="Copy proposal ID"
                            className="inline-flex items-center gap-1 rounded bg-bg px-1.5 py-0.5 font-mono text-[11px] font-medium text-text hover:text-heading cursor-pointer"
                          >
                            <span>{code}</span>
                            {copiedCodeId === p.id ? (
                              <Check className="h-3 w-3 text-success" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>

                          {p.category && (
                            <span className="rounded-full bg-bg px-2.5 py-0.5 text-[11px] font-medium text-heading/80">
                              {p.category}
                            </span>
                          )}
                        </div>

                        <p className="mt-1 text-[11px] text-text">
                          {p.projectType || 'Individual FYP'}
                        </p>
                      </td>

                      {/* SUPERVISOR COLUMN */}
                      <td className="px-4 py-4">
                        {p.targetTeacherId ? (
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-bg text-xs font-bold text-heading">
                              {getInitials(
                                p.targetTeacherId.firstName,
                                p.targetTeacherId.lastName
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-heading">
                                {p.targetTeacherId.firstName} {p.targetTeacherId.lastName}
                              </p>
                              <p className="truncate text-[11px] text-text">
                                {p.departmentId?.name || 'Faculty Supervisor'}
                              </p>
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs italic text-text">Unassigned</span>
                        )}
                      </td>

                      {/* STATUS COLUMN */}
                      <td className="px-4 py-4">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap',
                            badge.classes
                          )}
                        >
                          <StatusIcon className="h-3.5 w-3.5 shrink-0" />
                          <span>{badge.label}</span>
                        </span>
                        {p.status === 'AWAITING_TEAM_APPROVAL' && gate.total > 0 && (
                          <p
                            className={cn(
                              'mt-1 text-[11px] font-medium whitespace-nowrap',
                              gate.rejected > 0
                                ? 'text-danger'
                                : gate.allAccepted
                                  ? 'text-success'
                                  : 'text-text'
                            )}
                          >
                            {gate.rejected > 0
                              ? `${gate.rejected} declined (${gate.accepted}/${gate.total} accepted)`
                              : gate.allAccepted
                                ? `${gate.accepted}/${gate.total} accepted · Ready`
                                : `${gate.accepted}/${gate.total} teammates accepted`}
                          </p>
                        )}
                      </td>

                      {/* DATES COLUMN */}
                      <td className="px-4 py-4 whitespace-nowrap">
                        <p className="text-xs font-bold text-heading">
                          {formatShortDate(p.updatedAt || p.createdAt)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-text">
                          {p.sentAt ? `Sent ${formatShortDate(p.sentAt)}` : 'Not submitted'}
                        </p>
                      </td>

                      {/* ACTIONS COLUMN */}
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {p.status === 'AWAITING_TEAM_APPROVAL' && gate.isCreator && (
                            <button
                              type="button"
                              disabled={!gate.allAccepted || sendToSupervisorMutation.isPending}
                              onClick={() => sendToSupervisorMutation.mutate(p.id)}
                              title={
                                gate.allAccepted
                                  ? 'All teammates accepted — send proposal to supervisor'
                                  : gate.waitingHint
                              }
                              className={cn(
                                'inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap',
                                gate.allAccepted
                                  ? 'bg-main text-white hover:bg-main-hover cursor-pointer'
                                  : 'border border-border bg-bg text-text opacity-65 cursor-not-allowed'
                              )}
                            >
                              <Send className="h-3 w-3" />
                              <span>
                                {sendToSupervisorMutation.isPending
                                  ? 'Sending...'
                                  : 'Send to Supervisor'}
                              </span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setDetailProposal(p)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-main px-2.5 text-xs font-semibold text-white transition-colors hover:bg-main-hover cursor-pointer"
                          >
                            <span>Details</span>
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>

                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => navigate(`/student/proposals/${p.id}/edit`)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-semibold text-heading transition-colors hover:bg-bg cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" />
                              <span>Edit</span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={duplicateMutation.isPending}
                            onClick={() => duplicateMutation.mutate(p.id)}
                            title="Duplicate as new draft"
                            aria-label="Duplicate proposal"
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-text transition-colors hover:bg-bg hover:text-heading cursor-pointer"
                          >
                            <CopyPlus className="h-3.5 w-3.5" />
                          </button>

                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(p)}
                              title="Delete proposal"
                              aria-label="Delete proposal"
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-danger/20 bg-card text-danger transition-colors hover:bg-danger/10 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* --- DETAILS MODAL --- */}
      {detailProposal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-main">
                    {detailProposal.proposalCode ||
                      `PROP-${detailProposal.id.slice(-4).toUpperCase()}`}
                  </span>
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold',
                      getStatusBadgeConfig(detailProposal.status).classes
                    )}
                  >
                    {getStatusBadgeConfig(detailProposal.status).label}
                  </span>
                </div>
                <h2 className="mt-1.5 text-lg font-bold text-heading">{detailProposal.title}</h2>
              </div>

              <button
                type="button"
                onClick={() => setDetailProposal(null)}
                className="rounded-lg p-1 text-text hover:bg-bg hover:text-heading cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Revision / Rejection Feedback Banners */}
            {detailProposal.status === 'REVISION_REQUESTED' && detailProposal.revisionFeedback && (
              <div className="rounded-xl border border-main/30 bg-main/5 p-4 text-xs">
                <p className="font-bold text-main">Supervisor Revision Feedback</p>
                <p className="mt-1 text-heading leading-relaxed">
                  {detailProposal.revisionFeedback}
                </p>
              </div>
            )}

            {detailProposal.status === 'REJECTED' && detailProposal.rejectionReason && (
              <div className="rounded-xl border border-danger/30 bg-danger/5 p-4 text-xs">
                <p className="font-bold text-danger">Rejection Feedback</p>
                <p className="mt-1 text-heading leading-relaxed">
                  {detailProposal.rejectionReason}
                </p>
              </div>
            )}

            {detailProposal.status === 'AWAITING_TEAM_APPROVAL' && (() => {
              const modalGate = getTeamGateState(detailProposal, currentUser?.id);
              return (
                <div
                  className={cn(
                    'rounded-xl border p-4 text-xs',
                    modalGate.rejected > 0
                      ? 'border-danger/30 bg-danger/5'
                      : modalGate.allAccepted
                        ? 'border-success/30 bg-success/10'
                        : 'border-pending/30 bg-pending/10'
                  )}
                >
                  <p className="font-bold text-heading">
                    {modalGate.rejected > 0
                      ? 'Team Invitation Declined'
                      : modalGate.allAccepted
                        ? 'All teammates have accepted! You can now send your proposal to the supervisor.'
                        : modalGate.waitingHint}
                  </p>
                  <p className="mt-1 text-text">
                    {modalGate.rejected > 0
                      ? 'Edit this proposal to remove or replace the teammate who declined before sending to the supervisor.'
                      : modalGate.allAccepted
                        ? 'Click "Send to Supervisor" below to forward this proposal to your chosen faculty supervisor.'
                        : `Teammate approvals: ${modalGate.accepted} of ${modalGate.total} accepted.`}
                  </p>
                </div>
              );
            })()}

            {/* Summary & Tech */}
            <div className="space-y-3 text-xs">
              <div>
                <p className="font-bold uppercase tracking-wider text-[11px] text-text">
                  Project Summary
                </p>
                <p className="mt-1 leading-relaxed text-heading">
                  {detailProposal.summary || detailProposal.abstract || 'No summary provided yet.'}
                </p>
              </div>

              {detailProposal.technologies && detailProposal.technologies.length > 0 && (
                <div>
                  <p className="font-bold uppercase tracking-wider text-[11px] text-text">
                    Technologies
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {detailProposal.technologies.map((tech) => (
                      <span
                        key={tech}
                        className="rounded-full bg-bg px-2.5 py-1 text-xs font-medium text-heading"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Supervisor & Team */}
              <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                <div className="rounded-lg border border-border bg-bg/50 p-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-text">
                    Target Supervisor
                  </p>
                  <p className="mt-1 font-semibold text-heading">
                    {detailProposal.targetTeacherId
                      ? `${detailProposal.targetTeacherId.firstName} ${detailProposal.targetTeacherId.lastName}`
                      : 'Unassigned'}
                  </p>
                  {detailProposal.targetTeacherId?.email && (
                    <p className="text-[11px] text-text">{detailProposal.targetTeacherId.email}</p>
                  )}
                </div>

                <div className="rounded-lg border border-border bg-bg/50 p-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-text">
                    Team Invitations
                  </p>
                  {detailProposal.invitedStudents && detailProposal.invitedStudents.length > 0 ? (
                    <ul className="mt-1 space-y-1">
                      {detailProposal.invitedStudents.map((inv, idx) => {
                        const teammateId = inv.studentId?.id || inv.studentId?._id || '';
                        const teammateName = `${inv.studentId?.firstName || ''} ${inv.studentId?.lastName || ''}`.trim();
                        return (
                          <li key={teammateId || idx} className="flex items-center justify-between gap-2">
                            {teammateId ? (
                              <Link
                                to={getStudentProfilePath(
                                  currentUser?.role,
                                  teammateId,
                                  currentUser?.id
                                )}
                                className="truncate font-semibold text-main hover:underline"
                              >
                                {teammateName}
                              </Link>
                            ) : (
                              <span className="truncate font-medium text-heading">{teammateName}</span>
                            )}
                            <span className="text-[10px] font-bold uppercase text-text">
                              {inv.status}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="mt-1 text-text">Individual FYP (No teammates invited)</p>
                  )}
                </div>
              </div>

              {/* AI Compatibility Analysis */}
              {detailProposal.aiAnalysis && (
                <div className="rounded-xl border border-main/20 bg-main/5 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-bold text-main">
                      <Sparkles className="h-4 w-4" />
                      AI Compatibility Analysis
                    </span>
                    <span className="rounded-full bg-main px-2.5 py-0.5 text-[11px] font-bold text-white">
                      {detailProposal.aiAnalysis.matchingScore}% Match
                    </span>
                  </div>
                  <p className="text-heading leading-relaxed">
                    {detailProposal.aiAnalysis.matchingExplanation}
                  </p>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
              <div>
                {(detailProposal.status === 'PENDING' ||
                  (detailProposal.status === 'AWAITING_TEAM_APPROVAL' &&
                    getTeamGateState(detailProposal, currentUser?.id).isCreator)) && (
                  <button
                    type="button"
                    disabled={withdrawMutation.isPending}
                    onClick={() => withdrawMutation.mutate(detailProposal.id)}
                    className="h-9 rounded-lg border border-danger/30 bg-card px-3.5 text-xs font-semibold text-danger hover:bg-danger/10 cursor-pointer"
                  >
                    {withdrawMutation.isPending ? 'Withdrawing...' : 'Withdraw Proposal'}
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {detailProposal.status === 'AWAITING_TEAM_APPROVAL' &&
                  (() => {
                    const modalGate = getTeamGateState(detailProposal, currentUser?.id);
                    if (!modalGate.isCreator) return null;
                    return (
                      <button
                        type="button"
                        disabled={!modalGate.allAccepted || sendToSupervisorMutation.isPending}
                        onClick={() => sendToSupervisorMutation.mutate(detailProposal.id)}
                        title={
                          modalGate.allAccepted
                            ? 'Send proposal to supervisor'
                            : modalGate.waitingHint
                        }
                        className={cn(
                          'inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition-colors',
                          modalGate.allAccepted
                            ? 'bg-main text-white hover:bg-main-hover cursor-pointer'
                            : 'border border-border bg-bg text-text opacity-65 cursor-not-allowed'
                        )}
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>
                          {sendToSupervisorMutation.isPending
                            ? 'Sending...'
                            : 'Send to Supervisor'}
                        </span>
                      </button>
                    );
                  })()}

                {(detailProposal.status === 'DRAFT' ||
                  detailProposal.status === 'REVISION_REQUESTED' ||
                  (detailProposal.status === 'AWAITING_TEAM_APPROVAL' &&
                    getTeamGateState(detailProposal, currentUser?.id).isCreator)) && (
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = detailProposal.id;
                      setDetailProposal(null);
                      navigate(`/student/proposals/${targetId}/edit`);
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit Proposal</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setDetailProposal(null)}
                  className="h-9 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- DELETE CONFIRMATION MODAL --- */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-xl">
            <h3 className="text-base font-bold text-heading">Delete Proposal?</h3>
            <p className="mt-2 text-xs leading-relaxed text-text">
              Are you sure you want to permanently delete &ldquo;{deleteTarget.title}&rdquo;? This
              action cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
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
                onClick={() => deleteMutation.mutate(deleteTarget.id)}
                className="h-9 rounded-lg bg-danger px-4 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
              >
                {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- TOAST --- */}
      {toast && (
        <div
          role="status"
          className={cn(
            'fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-semibold shadow-lg',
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
          <button
            type="button"
            onClick={() => setToast(null)}
            className="ml-1 text-text hover:text-heading cursor-pointer"
          >
            <BrainCircuit className="hidden h-3 w-3" />
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
