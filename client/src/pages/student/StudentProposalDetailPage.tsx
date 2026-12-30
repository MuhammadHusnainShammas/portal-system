import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, UserPlus } from 'lucide-react';
import { proposalService } from '../../services/proposalService.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { isStudentSemester7 } from '../../utils/studentSemester.js';
import { ProposalDetailView } from '../../components/shared/ProposalDetailView.js';

export const StudentProposalDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuthStore();
  const isSemester7 = isStudentSemester7(currentUser);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const { data: proposal, isLoading, isError } = useQuery({
    queryKey: ['studentProposalDetail', id],
    queryFn: () => proposalService.getProposalById(id!),
    enabled: Boolean(id),
  });

  const { data: batchProposals = [] } = useQuery({
    queryKey: ['studentProposalBatch', proposal?.submissionGroupId],
    queryFn: () => proposalService.getBatchProposals(proposal!.submissionGroupId!),
    enabled: Boolean(proposal?.submissionGroupId),
  });

  const respondInviteMutation = useMutation({
    mutationFn: ({ proposalId, decision }: { proposalId: string; decision: 'ACCEPT' | 'REJECT' }) =>
      proposalService.respondToInvite(proposalId, decision),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['studentProposalDetail', id] });
      queryClient.invalidateQueries({ queryKey: ['studentProposalBatch'] });
      queryClient.invalidateQueries({ queryKey: ['myTeamInvites'] });
      queryClient.invalidateQueries({ queryKey: ['myProposals'] });
      setToast({
        type: 'success',
        message:
          vars.decision === 'ACCEPT'
            ? 'Team invitation accepted! You are now part of this batch.'
            : 'Team invitation declined.',
      });
    },
    onError: (err: any) => {
      setToast({
        type: 'error',
        message: err?.response?.data?.message || 'Unable to respond to team invitation.',
      });
    },
  });

  const ownerId = proposal?.studentId?.id || proposal?.studentId?._id || '';
  const isCreator = Boolean(currentUser?.id && ownerId === currentUser.id);
  const myInvite = (proposal?.invitedStudents || []).find(
    (entry) => (entry.studentId?.id || entry.studentId?._id) === currentUser?.id
  );
  const canRespondInvite = Boolean(myInvite && myInvite.status === 'PENDING');

  const extraBanner = proposal && !isCreator && myInvite ? (
    <div className="flex flex-col justify-between gap-3 rounded-xl border border-main/30 bg-main/5 p-4 text-xs sm:flex-row sm:items-center">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-main/15 px-2.5 py-0.5 text-[11px] font-semibold text-main">
            Invitation
          </span>
          <span className="font-bold text-heading">
            Invited by {proposal.studentId?.firstName} {proposal.studentId?.lastName}
          </span>
        </div>
        <p className="mt-1 text-text">
          {canRespondInvite
            ? 'Review all proposals in this batch using the tabs above, then accept or decline the team invitation.'
            : myInvite.status === 'ACCEPTED'
              ? 'You accepted this team invitation.'
              : 'You declined this team invitation.'}
        </p>
      </div>

      {canRespondInvite && (
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={respondInviteMutation.isPending}
            onClick={() =>
              respondInviteMutation.mutate({ proposalId: proposal.id, decision: 'REJECT' })
            }
            className="h-9 rounded-lg border border-danger/30 bg-card px-3.5 text-xs font-semibold text-danger hover:bg-danger/10 cursor-pointer"
          >
            Decline
          </button>
          <button
            type="button"
            disabled={!isSemester7 || respondInviteMutation.isPending}
            title={!isSemester7 ? 'Only 7th Semester students can accept FYP team invitations' : undefined}
            onClick={() =>
              respondInviteMutation.mutate({ proposalId: proposal.id, decision: 'ACCEPT' })
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-main px-4 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Accept Invite</span>
          </button>
        </div>
      )}
    </div>
  ) : null;

  const topRightAction =
    proposal && isCreator && proposal.status === 'REVISION_REQUESTED' && isSemester7 ? (
      <Link
        to={`/student/proposals/${proposal.id}/edit`}
        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-main px-4 text-xs font-semibold text-white hover:bg-main-hover"
      >
        <Pencil className="h-3.5 w-3.5" />
        <span>Edit &amp; Resubmit</span>
      </Link>
    ) : undefined;

  return (
    <ProposalDetailView
      proposal={proposal}
      batchProposals={batchProposals}
      isLoading={isLoading}
      isError={isError}
      errorMessage="You may not have access to this proposal or it has been deleted."
      backTo="/student/proposals"
      backLabel="Back to My Proposals"
      batchLinkPrefix="/student/proposals"
      currentUserId={currentUser?.id}
      currentUserRole={currentUser?.role}
      showSupervisorCard
      toast={toast}
      onDismissToast={() => setToast(null)}
      topRightAction={topRightAction}
      extraBanner={extraBanner}
    />
  );
};
