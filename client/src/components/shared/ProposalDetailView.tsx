import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Calendar, Layers, Users } from 'lucide-react';
import { IFYPProposal } from '../../types/proposal.js';
import { UserRole } from '../../types/auth.js';
import { getStudentProfilePath } from '../../services/studentService.js';
import { UserAvatar } from './UserAvatar.js';
import { ProposalStatusBadge } from './ProposalStatusBadge.js';
import { FeedbackBanner } from './FeedbackBanner.js';
import { cn } from '../../utils/cn.js';

const formatShortDate = (dateStr?: string): string => {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export interface ProposalDetailViewProps {
  proposal?: IFYPProposal;
  batchProposals?: IFYPProposal[];
  isLoading?: boolean;
  isError?: boolean;
  errorTitle?: string;
  errorMessage?: string;
  backTo: string;
  backLabel: string;
  batchLinkPrefix: string;
  currentUserId?: string;
  currentUserRole?: UserRole;
  showSupervisorCard?: boolean;
  toast?: { type: 'success' | 'error'; message: string } | null;
  onDismissToast?: () => void;
  topRightAction?: React.ReactNode;
  extraBanner?: React.ReactNode;
  footerBar?: React.ReactNode;
}

export const ProposalDetailView: React.FC<ProposalDetailViewProps> = ({
  proposal,
  batchProposals = [],
  isLoading = false,
  isError = false,
  errorTitle = 'Proposal Not Found',
  errorMessage = 'You may not have access to this proposal or it has not been submitted yet.',
  backTo,
  backLabel,
  batchLinkPrefix,
  currentUserId,
  currentUserRole,
  showSupervisorCard = false,
  toast,
  onDismissToast,
  topRightAction,
  extraBanner,
  footerBar,
}) => {
  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="h-8 w-40 animate-pulse rounded bg-bg" />
        <div className="h-64 animate-pulse rounded-xl border border-border bg-card" />
      </div>
    );
  }

  if (isError || !proposal) {
    return (
      <div className="mx-auto max-w-3xl rounded-xl border border-danger/30 bg-card p-8 text-center space-y-3">
        <AlertCircle className="mx-auto h-10 w-10 text-danger" />
        <h2 className="text-base font-bold text-heading">{errorTitle}</h2>
        <p className="text-xs text-text">{errorMessage}</p>
        <Link
          to={backTo}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-main px-4 text-xs font-semibold text-white hover:bg-main-hover"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{backLabel}</span>
        </Link>
      </div>
    );
  }

  const studentIdStr = proposal.studentId?.id || proposal.studentId?._id || '';
  const studentName = `${proposal.studentId?.firstName || ''} ${proposal.studentId?.lastName || ''}`.trim();
  const code = proposal.proposalCode || `PROP-${proposal.id.slice(-4).toUpperCase()}`;
  const activeRevisionNote = proposal.revisionNotes || proposal.revisionFeedback;

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={backTo}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-text hover:text-main"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{backLabel}</span>
        </Link>

        {batchProposals.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-text mr-1">
              <Layers className="h-3.5 w-3.5 text-main" />
              Batch:
            </span>
            {batchProposals.map((bp, idx) => (
              <Link
                key={bp.id}
                to={`${batchLinkPrefix}/${bp.id}`}
                className={cn(
                  'rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors',
                  bp.id === proposal.id
                    ? 'bg-main text-white'
                    : 'border border-border bg-card text-heading hover:bg-bg'
                )}
              >
                Proposal {bp.batchOrder || idx + 1}
              </Link>
            ))}
          </div>
        )}
      </div>

      {toast && (
        <FeedbackBanner
          type={toast.type}
          message={toast.message}
          onDismiss={onDismissToast}
        />
      )}

      {extraBanner}

      {/* Proposal Header Card */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-4">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-bg px-2 py-0.5 font-mono text-xs font-semibold text-main border border-border">
                {code}
              </span>
              {batchProposals.length > 1 && (
                <span className="rounded-full bg-bg px-2.5 py-0.5 text-[11px] font-semibold text-heading border border-border">
                  Proposal {proposal.batchOrder || 1} of {batchProposals.length}
                </span>
              )}
              <ProposalStatusBadge status={proposal.status} />
              {proposal.category && (
                <span className="rounded-full bg-bg px-2.5 py-0.5 text-[11px] font-medium text-text">
                  {proposal.category}
                </span>
              )}
            </div>

            <h1 className="text-xl font-bold text-heading">{proposal.title}</h1>

            <div className="flex flex-wrap items-center gap-4 text-xs text-text">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                {proposal.sentAt ? 'Submitted' : 'Updated'}{' '}
                {formatShortDate(proposal.sentAt || proposal.updatedAt || proposal.createdAt)}
              </span>
              <span>{proposal.projectType || 'Individual FYP'}</span>
            </div>
          </div>

          {topRightAction}
        </div>

        {/* Team & Supervisor Row */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-3">
              <UserAvatar
                firstName={proposal.studentId?.firstName}
                lastName={proposal.studentId?.lastName}
                fallbackInitials="ST"
                size="md"
              />
              <div className="text-xs">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-text">
                  Submitted By
                </p>
                {studentIdStr ? (
                  <Link
                    to={getStudentProfilePath(currentUserRole, studentIdStr, currentUserId)}
                    className="font-bold text-heading hover:text-main hover:underline"
                  >
                    {studentName}
                  </Link>
                ) : (
                  <span className="font-bold text-heading">{studentName}</span>
                )}
                <p className="text-text">
                  {proposal.studentId?.email}
                  {proposal.studentId?.identifier ? ` • ${proposal.studentId.identifier}` : ''}
                </p>
              </div>
            </div>

            {showSupervisorCard && proposal.targetTeacherId && (
              <div className="flex items-center gap-3 border-l border-border pl-5">
                <UserAvatar
                  firstName={proposal.targetTeacherId.firstName}
                  lastName={proposal.targetTeacherId.lastName}
                  fallbackInitials="TR"
                  size="md"
                />
                <div className="text-xs">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-text">
                    Supervisor
                  </p>
                  <p className="font-bold text-heading">
                    {proposal.targetTeacherId.firstName} {proposal.targetTeacherId.lastName}
                  </p>
                  <p className="text-text">{proposal.targetTeacherId.email}</p>
                </div>
              </div>
            )}
          </div>

          {proposal.invitedStudents && proposal.invitedStudents.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-text">
              <Users className="h-4 w-4 shrink-0" />
              <span className="font-semibold text-heading">Team:</span>
              {proposal.invitedStudents.map((inv, idx) => {
                const invId = inv.studentId?.id || inv.studentId?._id || '';
                const invName = `${inv.studentId?.firstName || ''} ${inv.studentId?.lastName || ''}`.trim();
                return (
                  <span key={invId || idx} className="inline-flex items-center gap-1">
                    {invId ? (
                      <Link
                        to={getStudentProfilePath(currentUserRole, invId, currentUserId)}
                        className="font-semibold text-main hover:underline"
                      >
                        {invName}
                      </Link>
                    ) : (
                      <span className="font-semibold text-heading">{invName}</span>
                    )}
                    <span>({inv.status})</span>
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Active Revision / Rejection Banners */}
      {proposal.status === 'REVISION_REQUESTED' && activeRevisionNote && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs dark:border-blue-500/25 dark:bg-blue-500/10">
          <p className="font-bold text-blue-900 dark:text-blue-300">Supervisor Revision Notes</p>
          <p className="mt-1 text-heading leading-relaxed">{activeRevisionNote}</p>
        </div>
      )}

      {proposal.status === 'REJECTED' && proposal.rejectionReason && (
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-xs dark:border-rose-500/25 dark:bg-rose-500/10">
          <p className="font-bold text-rose-900 dark:text-rose-300">Rejection Reason</p>
          <p className="mt-1 text-heading leading-relaxed">{proposal.rejectionReason}</p>
        </div>
      )}

      {/* Proposal Details Card */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-5 text-xs">
        <div>
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-text">
            Summary &amp; Problem Statement
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-heading">
            {proposal.summary || proposal.abstract || 'No summary provided.'}
          </p>
        </div>

        {proposal.abstract && proposal.abstract !== proposal.summary && (
          <div>
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-text">Abstract</h2>
            <p className="mt-1.5 leading-relaxed text-heading whitespace-pre-line">
              {proposal.abstract}
            </p>
          </div>
        )}

        {(proposal.objectives || proposal.methodology) && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {proposal.objectives && (
              <div className="rounded-lg border border-border bg-bg/50 p-4">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-text">
                  Objectives
                </h3>
                <p className="mt-1.5 leading-relaxed text-heading whitespace-pre-line">
                  {proposal.objectives}
                </p>
              </div>
            )}
            {proposal.methodology && (
              <div className="rounded-lg border border-border bg-bg/50 p-4">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-text">
                  Methodology
                </h3>
                <p className="mt-1.5 leading-relaxed text-heading whitespace-pre-line">
                  {proposal.methodology}
                </p>
              </div>
            )}
          </div>
        )}

        {proposal.technologies && proposal.technologies.length > 0 && (
          <div>
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-text">
              Proposed Technologies
            </h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {proposal.technologies.map((tech) => (
                <span
                  key={tech}
                  className="rounded-full border border-border bg-bg px-3 py-1 text-xs font-medium text-heading"
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {footerBar}
    </div>
  );
};
