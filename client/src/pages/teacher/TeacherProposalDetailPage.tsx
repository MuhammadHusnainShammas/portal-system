import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { proposalService } from '../../services/proposalService.js';
import { facultyService } from '../../services/facultyService.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { FormModal } from '../../components/shared/FormModal.js';
import { ProposalDetailView } from '../../components/shared/ProposalDetailView.js';
import { StudentBlockToggle } from '../../components/shared/StudentBlockToggle.js';
import { cn } from '../../utils/cn.js';

const DISABLED_BTN_CLASSES =
  'disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700';

export const TeacherProposalDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuthStore();

  const [acceptModalOpen, setAcceptModalOpen] = useState(false);
  const [revisionModalOpen, setRevisionModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);

  const [revisionNotes, setRevisionNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const { data: proposal, isLoading, isError } = useQuery({
    queryKey: ['teacherProposalDetail', id],
    queryFn: () => proposalService.getProposalById(id!),
    enabled: Boolean(id),
  });

  const { data: batchProposals = [] } = useQuery({
    queryKey: ['teacherProposalBatch', proposal?.submissionGroupId],
    queryFn: () => proposalService.getBatchProposals(proposal!.submissionGroupId!),
    enabled: Boolean(proposal?.submissionGroupId),
  });

  const { data: teacherProfileData } = useQuery({
    queryKey: ['myTeacherProfile'],
    queryFn: facultyService.getMyTeacherProfile,
  });

  const supervisor = teacherProfileData?.supervisor;
  const currentLoad = supervisor?.currentSupervisionLoad ?? 0;
  const maxCapacity = supervisor?.maximumSupervisionCapacity ?? 5;
  const isAtCapacity = currentLoad >= maxCapacity;

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['teacherProposalDetail', id] });
    queryClient.invalidateQueries({ queryKey: ['teacherProposalBatch'] });
    queryClient.invalidateQueries({ queryKey: ['teacherGroupedProposals'] });
    queryClient.invalidateQueries({ queryKey: ['myTeacherProfile'] });
    queryClient.invalidateQueries({ queryKey: ['supervisorWorkspaces'] });
    queryClient.invalidateQueries({ queryKey: ['fypChatConversations'] });
  };

  const acceptMutation = useMutation({
    mutationFn: () => proposalService.acceptProposal(id!),
    onSuccess: (res) => {
      invalidateAll();
      setAcceptModalOpen(false);
      setModalError(null);
      setToast({
        type: 'success',
        message:
          res.rejectedSiblingIds.length > 0
            ? 'Proposal accepted! Other proposals in this group batch were automatically rejected.'
            : 'Proposal accepted and active project workspace created.',
      });
    },
    onError: (err: any) => {
      setModalError(err?.response?.data?.message || 'Unable to accept proposal.');
    },
  });

  const revisionMutation = useMutation({
    mutationFn: (notes: string) => proposalService.requestProposalRevision(id!, notes),
    onSuccess: () => {
      invalidateAll();
      setRevisionModalOpen(false);
      setRevisionNotes('');
      setModalError(null);
      setToast({
        type: 'success',
        message: 'Revision notes sent to student. They can edit and resubmit this proposal.',
      });
    },
    onError: (err: any) => {
      setModalError(err?.response?.data?.message || 'Unable to request revision.');
    },
  });

  const rejectSingleMutation = useMutation({
    mutationFn: (reason?: string) =>
      proposalService.reviewProposal(id!, {
        decision: 'REJECT',
        rejectionReason: reason || 'Proposal declined by supervisor.',
        feedback: reason || 'Proposal declined by supervisor.',
      }),
    onSuccess: () => {
      invalidateAll();
      setRejectModalOpen(false);
      setRejectionReason('');
      setModalError(null);
      setToast({ type: 'success', message: 'Proposal rejected.' });
    },
    onError: (err: any) => {
      setModalError(err?.response?.data?.message || 'Unable to reject proposal.');
    },
  });

  const studentIdStr = proposal?.studentId?.id || proposal?.studentId?._id || '';
  const studentName = `${proposal?.studentId?.firstName || ''} ${proposal?.studentId?.lastName || ''}`.trim();
  const isReviewable = proposal?.status === 'PENDING' || proposal?.status === 'REVISION_REQUESTED';
  const siblingsCount = Math.max(0, batchProposals.length - 1);
  const activeSiblingsCount = batchProposals.filter(
    (b: any) =>
      (b.id || b._id) !== (proposal?.id || proposal?._id) &&
      ['PENDING', 'REVISION_REQUESTED', 'AWAITING_TEAM_APPROVAL', 'ACCEPTED', 'COMPLETED'].includes(
        b.status
      )
  ).length;
  const isLastActiveProposalInGroup = !proposal?.submissionGroupId || activeSiblingsCount === 0;
  const activeRevisionNote = proposal?.revisionNotes || proposal?.revisionFeedback;

  const topRightAction = studentIdStr ? (
    <StudentBlockToggle
      studentId={studentIdStr}
      studentName={studentName}
      initialBlocked={proposal?.isStudentBlocked}
      reason="Blocked by supervisor during proposal review"
      onStatusChange={(_blocked, message) => setToast({ type: 'success', message })}
    />
  ) : undefined;

  const footerBar = isReviewable ? (
    <div className="sticky bottom-4 z-20 flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-md sm:flex-row sm:items-center">
      <div className="text-xs text-text">
        {siblingsCount > 0 ? (
          <span>
            Part of a <strong className="text-heading">{batchProposals.length}-proposal batch</strong> — only one proposal may be accepted.
          </span>
        ) : (
          <span>Review and decide on this student proposal.</span>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            setModalError(null);
            setRejectionReason('');
            setRejectModalOpen(true);
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-danger/30 bg-card px-3.5 text-xs font-semibold text-danger hover:bg-danger/10 cursor-pointer"
        >
          <XCircle className="h-3.5 w-3.5" />
          <span>Reject Proposal</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setModalError(null);
            setRevisionNotes(activeRevisionNote || '');
            setRevisionModalOpen(true);
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-main/40 bg-card px-3.5 text-xs font-semibold text-main hover:bg-main/10 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Request Revision</span>
        </button>

        <button
          type="button"
          disabled={isAtCapacity}
          onClick={() => {
            setModalError(null);
            setAcceptModalOpen(true);
          }}
          title={isAtCapacity ? 'Supervision capacity is currently full' : 'Accept this proposal'}
          className={cn(
            'inline-flex h-9 items-center gap-1.5 rounded-lg bg-success px-4 text-xs font-semibold text-white hover:opacity-90 cursor-pointer',
            DISABLED_BTN_CLASSES
          )}
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>Accept This Proposal</span>
        </button>
      </div>
    </div>
  ) : undefined;

  return (
    <>
      <ProposalDetailView
        proposal={proposal}
        batchProposals={batchProposals}
        isLoading={isLoading}
        isError={isError}
        backTo="/teacher/proposals"
        backLabel="Back to Grouped Proposals"
        batchLinkPrefix="/teacher/proposals"
        currentUserId={currentUser?.id}
        currentUserRole={currentUser?.role}
        toast={toast}
        onDismissToast={() => setToast(null)}
        topRightAction={topRightAction}
        footerBar={footerBar}
      />

      {/* Accept Proposal Confirmation Modal */}
      {proposal && acceptModalOpen && (
        <FormModal
          isOpen={acceptModalOpen}
          onClose={() => !acceptMutation.isPending && setAcceptModalOpen(false)}
          title="Accept This Proposal?"
          subtitle={proposal.title}
          icon={
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-success/15 text-success">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          }
          maxWidthClass="max-w-md"
        >
          <div className="space-y-4 text-xs">
            {siblingsCount > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-200">
                <p className="font-bold">Automatic Sibling Rejection</p>
                <p className="mt-1 leading-relaxed">
                  Accepting this proposal will automatically reject the other {siblingsCount} proposal
                  {siblingsCount === 1 ? '' : 's'} in this group batch.
                </p>
              </div>
            )}

            <div className="rounded-xl border border-border bg-bg p-3.5 space-y-1">
              <p className="font-semibold text-heading">Supervision Capacity Impact</p>
              <p className="text-text">
                Load will increment from <strong className="text-heading">{currentLoad}</strong> to{' '}
                <strong className="text-heading">{currentLoad + 1} / {maxCapacity}</strong> and a shared FYP project workspace will be created automatically.
              </p>
            </div>

            {modalError && <p className="font-medium text-danger">{modalError}</p>}

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <button
                type="button"
                disabled={acceptMutation.isPending}
                onClick={() => setAcceptModalOpen(false)}
                className="h-9 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={acceptMutation.isPending}
                onClick={() => acceptMutation.mutate()}
                className={cn(
                  'h-9 rounded-lg bg-success px-4 text-xs font-semibold text-white hover:opacity-90 cursor-pointer',
                  DISABLED_BTN_CLASSES
                )}
              >
                {acceptMutation.isPending ? 'Accepting...' : 'Confirm & Accept'}
              </button>
            </div>
          </div>
        </FormModal>
      )}

      {/* Request Revision Modal (Required Revision Notes) */}
      {proposal && revisionModalOpen && (
        <FormModal
          isOpen={revisionModalOpen}
          onClose={() => !revisionMutation.isPending && setRevisionModalOpen(false)}
          title="Request Proposal Revision"
          subtitle={proposal.title}
          icon={
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-main/15 text-main">
              <RotateCcw className="h-4 w-4" />
            </span>
          }
          maxWidthClass="max-w-md"
        >
          <div className="space-y-4 text-xs">
            <p className="text-text leading-relaxed">
              Only this proposal will be marked <strong className="text-heading">Revision Required</strong>. Other proposals in this batch will remain unchanged.
            </p>

            <div>
              <label
                htmlFor="teacher-revision-notes"
                className="mb-1.5 block font-semibold text-heading"
              >
                Revision Notes <span className="text-danger">*</span>
              </label>
              <textarea
                id="teacher-revision-notes"
                rows={4}
                required
                value={revisionNotes}
                onChange={(e) => setRevisionNotes(e.target.value)}
                placeholder="Describe clearly what the group needs to refine or clarify before resubmitting..."
                className="w-full rounded-lg border border-border bg-bg p-2.5 text-xs text-heading"
              />
            </div>

            {modalError && <p className="font-medium text-danger">{modalError}</p>}

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <button
                type="button"
                disabled={revisionMutation.isPending}
                onClick={() => setRevisionModalOpen(false)}
                className="h-9 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={revisionNotes.trim().length === 0 || revisionMutation.isPending}
                onClick={() => revisionMutation.mutate(revisionNotes.trim())}
                className={cn(
                  'h-9 rounded-lg bg-main px-4 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer',
                  DISABLED_BTN_CLASSES
                )}
              >
                {revisionMutation.isPending ? 'Sending...' : 'Send Revision Request'}
              </button>
            </div>
          </div>
        </FormModal>
      )}

      {/* Reject Single Proposal Modal */}
      {proposal && rejectModalOpen && (
        <FormModal
          isOpen={rejectModalOpen}
          onClose={() => !rejectSingleMutation.isPending && setRejectModalOpen(false)}
          title="Reject This Proposal?"
          subtitle={proposal.title}
          maxWidthClass="max-w-md"
        >
          <div className="space-y-4 text-xs">
            {isLastActiveProposalInGroup && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
                This is the last remaining active proposal in this group. Rejecting it will permanently delete the associated FYP Group Chat conversation, messages, and attachments.
              </div>
            )}
            <textarea
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Optional reason for rejecting this proposal..."
              className="w-full rounded-lg border border-border bg-bg p-2.5 text-xs text-heading"
            />
            {modalError && <p className="font-medium text-danger">{modalError}</p>}
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <button
                type="button"
                onClick={() => setRejectModalOpen(false)}
                className="h-9 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={rejectSingleMutation.isPending}
                onClick={() => rejectSingleMutation.mutate(rejectionReason.trim() || undefined)}
                className={cn(
                  'h-9 rounded-lg bg-danger px-4 text-xs font-semibold text-white hover:opacity-90 cursor-pointer',
                  DISABLED_BTN_CLASSES
                )}
              >
                {rejectSingleMutation.isPending ? 'Rejecting...' : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </FormModal>
      )}
    </>
  );
};
