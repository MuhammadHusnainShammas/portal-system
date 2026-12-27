import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, FileText, Users, XCircle } from 'lucide-react';
import { proposalService } from '../../services/proposalService.js';
import { getStudentProfilePath } from '../../services/studentService.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { TeacherProposalGroup } from '../../types/proposal.js';
import { FeedbackBanner } from '../../components/shared/FeedbackBanner.js';
import { SearchInput } from '../../components/shared/SearchInput.js';
import { CountFilterTabs } from '../../components/student/CountFilterTabs.js';
import { FormModal } from '../../components/shared/FormModal.js';
import { ProposalGroupCard } from '../../components/shared/ProposalGroupCard.js';
import { StudentBlockToggle } from '../../components/shared/StudentBlockToggle.js';
import { cn } from '../../utils/cn.js';

type TeacherFilterTab = 'ALL' | 'PENDING' | 'REVISION_REQUESTED' | 'ACCEPTED' | 'REJECTED';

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

export const ProposalReviewPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuthStore();

  const [activeTab, setActiveTab] = useState<TeacherFilterTab>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedGroupIds, setExpandedGroupIds] = useState<Record<string, boolean>>({});
  const [rejectBatchTarget, setRejectBatchTarget] = useState<TeacherProposalGroup | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['teacherGroupedProposals'],
    queryFn: () => proposalService.getTeacherGroupedProposals(),
  });

  const groups = data?.groups || [];
  const stats = data?.supervisorStats;

  const rejectBatchMutation = useMutation({
    mutationFn: ({ submissionGroupId, reason }: { submissionGroupId: string; reason?: string }) =>
      proposalService.rejectBatch(submissionGroupId, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teacherGroupedProposals'] });
      queryClient.invalidateQueries({ queryKey: ['receivedProposals'] });
      queryClient.invalidateQueries({ queryKey: ['fypChatConversations'] });
      setRejectBatchTarget(null);
      setRejectReason('');
      setModalError(null);
      setToastMsg('All reviewable proposals in that group batch were rejected.');
      window.setTimeout(() => setToastMsg(null), 3500);
    },
    onError: (err: any) => {
      setModalError(err?.response?.data?.message || 'Unable to reject this proposal batch.');
    },
  });

  const tabCounts = useMemo(() => {
    const counts: Record<TeacherFilterTab, number> = {
      ALL: groups.length,
      PENDING: 0,
      REVISION_REQUESTED: 0,
      ACCEPTED: 0,
      REJECTED: 0,
    };

    groups.forEach((g) => {
      if (g.batchStatus === 'PENDING') counts.PENDING += 1;
      else if (g.batchStatus === 'REVISION_REQUESTED') counts.REVISION_REQUESTED += 1;
      else if (g.batchStatus === 'ACCEPTED' || g.batchStatus === 'COMPLETED') counts.ACCEPTED += 1;
      else if (g.batchStatus === 'REJECTED') counts.REJECTED += 1;
    });

    return counts;
  }, [groups]);

  const filteredGroups = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    return groups.filter((g) => {
      if (activeTab !== 'ALL') {
        if (activeTab === 'ACCEPTED') {
          if (g.batchStatus !== 'ACCEPTED' && g.batchStatus !== 'COMPLETED') return false;
        } else if (
          g.batchStatus !== activeTab &&
          !g.proposals.some((p) => p.status === activeTab)
        ) {
          return false;
        }
      }

      if (!q) return true;
      const leaderName = `${g.leader?.firstName || ''} ${g.leader?.lastName || ''}`.toLowerCase();
      const leaderId = (g.leader?.identifier || '').toLowerCase();
      const memberMatch = g.teamMembers.some((m) =>
        `${m.firstName} ${m.lastName} ${m.identifier || ''}`.toLowerCase().includes(q)
      );
      const propMatch = g.proposals.some(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          (p.proposalCode || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q)
      );
      return leaderName.includes(q) || leaderId.includes(q) || memberMatch || propMatch;
    });
  }, [groups, activeTab, searchTerm]);

  const toggleExpanded = (groupId: string) => {
    setExpandedGroupIds((prev) => ({
      ...prev,
      [groupId]: !(prev[groupId] ?? false),
    }));
  };

  const tabs: Array<{ key: TeacherFilterTab; label: string }> = [
    { key: 'ALL', label: 'All Groups' },
    { key: 'PENDING', label: 'Pending Review' },
    { key: 'REVISION_REQUESTED', label: 'Revision Required' },
    { key: 'ACCEPTED', label: 'Accepted' },
    { key: 'REJECTED', label: 'Rejected' },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-8">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-heading">FYP Proposals</h1>
          <p className="mt-1 text-sm text-text">
            Review student submissions (1–3 options per team), request revisions, or accept one proposal.
          </p>
        </div>

        {stats && (
          <div className="flex items-center gap-3 self-start rounded-xl border border-border bg-card px-4 py-2.5 text-xs shadow-xs sm:self-auto">
            <div>
              <span className="block font-semibold text-heading">Supervision Capacity</span>
              <span className="text-text">
                {stats.currentLoad} / {stats.maxCapacity} active projects
              </span>
            </div>
            <span
              className={cn(
                'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                stats.currentLoad < stats.maxCapacity
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25'
                  : 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/25'
              )}
            >
              {stats.currentLoad < stats.maxCapacity ? 'Intake Open' : 'Capacity Full'}
            </span>
          </div>
        )}
      </div>

      {toastMsg && (
        <FeedbackBanner type="success" message={toastMsg} onDismiss={() => setToastMsg(null)} />
      )}

      {/* Search & Filter Toolbar */}
      <div className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-xs">
        <SearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder="Search by group leader, roll no, proposal title, or ID..."
        />

        <CountFilterTabs
          tabs={tabs.map((t) => ({
            key: t.key,
            label: t.label,
            count: tabCounts[t.key],
          }))}
          activeKey={activeTab}
          onChange={setActiveTab}
        />
      </div>

      {/* Grouped Proposals List */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-xl border border-border bg-card" />
          ))}
        </div>
      ) : filteredGroups.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-12 text-center">
          <FileText className="mx-auto mb-3 h-10 w-10 text-text/40" />
          <h2 className="text-base font-bold text-heading">No Proposal Groups Found</h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-text">
            {groups.length === 0
              ? 'Student groups who submit proposals to you will appear here.'
              : 'Try adjusting your search query or status filter.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredGroups.map((group) => {
            const isExpanded = expandedGroupIds[group.submissionGroupId] ?? false;
            const leaderId = group.leader?.id || group.leader?._id || '';
            const leaderName = group.leader
              ? `${group.leader.firstName} ${group.leader.lastName}`
              : 'Student Group';
            const canRejectAll =
              group.isGroupedBatch &&
              group.batchStatus !== 'ACCEPTED' &&
              group.batchStatus !== 'COMPLETED' &&
              group.batchStatus !== 'REJECTED' &&
              group.proposals.some((p) => p.status === 'PENDING' || p.status === 'REVISION_REQUESTED');

            return (
              <ProposalGroupCard
                key={group.submissionGroupId}
                isExpanded={isExpanded}
                onToggleExpand={() => toggleExpanded(group.submissionGroupId)}
                avatar={{
                  firstName: group.leader?.firstName,
                  lastName: group.leader?.lastName,
                  fallbackInitials: 'ST',
                }}
                titleNode={
                  leaderId ? (
                    <Link
                      to={getStudentProfilePath(currentUser?.role, leaderId, currentUser?.id)}
                      onClick={(e) => e.stopPropagation()}
                      className="text-sm font-bold text-heading hover:text-main hover:underline"
                    >
                      {leaderName}
                    </Link>
                  ) : (
                    <span className="text-sm font-bold text-heading">{leaderName}</span>
                  )
                }
                identifierBadge={group.leader?.identifier}
                proposalCount={group.proposalCount}
                batchStatus={group.batchStatus}
                metaContent={
                  <>
                    <span>Submitted {formatShortDate(group.submittedAt)}</span>
                    {group.teamMembers.length > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        <span>
                          Team:{' '}
                          {group.teamMembers
                            .map((m) => `${m.firstName} ${m.lastName}`)
                            .join(', ')}
                        </span>
                      </span>
                    )}
                  </>
                }
                headerActions={
                  <>
                    {leaderId && (
                      <StudentBlockToggle
                        studentId={leaderId}
                        studentName={leaderName}
                        initialBlocked={group.isStudentBlocked}
                        reason="Blocked by supervisor during proposal review"
                        compact
                        onStatusChange={(_blocked, msg) => {
                          setToastMsg(msg);
                          window.setTimeout(() => setToastMsg(null), 3500);
                        }}
                      />
                    )}
                    {canRejectAll && (
                      <button
                        type="button"
                        onClick={() => {
                          setModalError(null);
                          setRejectReason('');
                          setRejectBatchTarget(group);
                        }}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-danger/30 bg-card px-3 text-xs font-semibold text-danger hover:bg-danger/10 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Reject All</span>
                      </button>
                    )}
                  </>
                }
                proposals={group.proposals}
                renderProposalActions={(p) => (
                  <Link
                    to={`/teacher/proposals/${p.id}`}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-main px-3.5 text-xs font-semibold text-white transition-colors hover:bg-main-hover"
                  >
                    <span>Review Proposal</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              />
            );
          })}
        </div>
      )}

      {/* Reject All Confirmation Modal */}
      {rejectBatchTarget && (
        <FormModal
          isOpen={Boolean(rejectBatchTarget)}
          onClose={() => !rejectBatchMutation.isPending && setRejectBatchTarget(null)}
          title="Reject All Proposals in Batch?"
          subtitle={`Group Leader: ${rejectBatchTarget.leader?.firstName || ''} ${rejectBatchTarget.leader?.lastName || ''}`.trim()}
          icon={
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-danger/10 text-danger">
              <XCircle className="h-4 w-4" />
            </span>
          }
          maxWidthClass="max-w-md"
        >
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-text">
              This will mark all <strong className="text-heading">{rejectBatchTarget.proposalCount} proposals</strong> in this group batch as <strong className="text-danger">Rejected</strong>.
            </p>

            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
              Warning: Rejecting the entire proposal batch will permanently delete the group&apos;s FYP Group Chat conversation, message history, and shared attachments.
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-heading">
                Feedback Note (Optional)
              </label>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Explain why these proposals are not suitable..."
                className="w-full rounded-lg border border-border bg-bg p-2.5 text-xs text-heading"
              />
            </div>

            {modalError && <p className="text-xs font-medium text-danger">{modalError}</p>}

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <button
                type="button"
                disabled={rejectBatchMutation.isPending}
                onClick={() => setRejectBatchTarget(null)}
                className="h-9 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={rejectBatchMutation.isPending}
                onClick={() =>
                  rejectBatchMutation.mutate({
                    submissionGroupId: rejectBatchTarget.submissionGroupId,
                    reason: rejectReason.trim() || undefined,
                  })
                }
                className={cn(
                  'h-9 rounded-lg bg-danger px-4 text-xs font-semibold text-white hover:opacity-90 cursor-pointer',
                  DISABLED_BTN_CLASSES
                )}
              >
                {rejectBatchMutation.isPending ? 'Rejecting...' : 'Confirm Reject All'}
              </button>
            </div>
          </div>
        </FormModal>
      )}
    </div>
  );
};
