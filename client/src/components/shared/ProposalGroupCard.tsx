import React from 'react';
import { Check, ChevronDown, ChevronRight, Copy, Layers } from 'lucide-react';
import { ProposalStatus } from '../../types/proposal.js';
import { UserAvatar } from './UserAvatar.js';
import { ProposalStatusBadge } from './ProposalStatusBadge.js';
import { cn } from '../../utils/cn.js';

export interface ProposalGroupCardItem {
  id: string;
  proposalCode?: string;
  batchOrder?: number;
  title: string;
  summary?: string;
  abstract?: string;
  category?: string;
  status: ProposalStatus;
  revisionNotes?: string;
  revisionFeedback?: string;
  rejectionReason?: string;
}

export interface ProposalGroupCardProps {
  isExpanded: boolean;
  onToggleExpand: () => void;
  avatar?: {
    src?: string | null;
    firstName?: string;
    lastName?: string;
    fallbackInitials?: string;
  };
  titleNode: React.ReactNode;
  identifierBadge?: string;
  proposalCount: number;
  batchStatus: ProposalStatus;
  extraBadges?: React.ReactNode;
  metaContent?: React.ReactNode;
  headerActions?: React.ReactNode;
  groupBanner?: React.ReactNode;
  proposals: ProposalGroupCardItem[];
  copiedCodeId?: string | null;
  onCopyCode?: (id: string, code: string) => void;
  renderProposalTitle?: (item: ProposalGroupCardItem, index: number) => React.ReactNode;
  renderProposalActions?: (item: ProposalGroupCardItem, index: number) => React.ReactNode;
  renderProposalFooter?: (item: ProposalGroupCardItem, index: number) => React.ReactNode;
  className?: string;
}

export const ProposalGroupCard: React.FC<ProposalGroupCardProps> = ({
  isExpanded,
  onToggleExpand,
  avatar,
  titleNode,
  identifierBadge,
  proposalCount,
  batchStatus,
  extraBadges,
  metaContent,
  headerActions,
  groupBanner,
  proposals,
  copiedCodeId,
  onCopyCode,
  renderProposalTitle,
  renderProposalActions,
  renderProposalFooter,
  className,
}) => {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-xl border border-border bg-card shadow-xs transition-colors hover:border-slate-300 dark:hover:border-white/20',
        className
      )}
    >
      {/* Clickable Group Header */}
      <div
        role="button"
        tabIndex={0}
        onClick={onToggleExpand}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggleExpand();
          }
        }}
        className="flex flex-col justify-between gap-4 p-5 text-left transition-colors hover:bg-bg/40 cursor-pointer sm:flex-row sm:items-center"
      >
        <div className="flex min-w-0 items-start gap-3.5">
          {avatar && (
            <UserAvatar
              src={avatar.src}
              firstName={avatar.firstName}
              lastName={avatar.lastName}
              fallbackInitials={avatar.fallbackInitials || 'PR'}
              size="md"
            />
          )}

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              {titleNode}

              {identifierBadge && (
                <span className="rounded bg-bg px-2 py-0.5 font-mono text-[11px] font-medium text-text border border-border">
                  {identifierBadge}
                </span>
              )}

              <span className="inline-flex items-center gap-1 rounded-full bg-main/10 px-2.5 py-0.5 text-[11px] font-semibold text-main">
                <Layers className="h-3 w-3" />
                {proposalCount} Proposal{proposalCount === 1 ? '' : 's'}
              </span>

              <ProposalStatusBadge status={batchStatus} />
              {extraBadges}
            </div>

            {metaContent && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text">
                {metaContent}
              </div>
            )}
          </div>
        </div>

        <div
          className="flex flex-wrap items-center gap-2 shrink-0 self-end sm:self-center"
          onClick={(e) => e.stopPropagation()}
        >
          {headerActions}

          <button
            type="button"
            onClick={onToggleExpand}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-bg px-2.5 text-xs font-semibold text-heading hover:bg-border/60 cursor-pointer"
          >
            <span>{isExpanded ? 'Hide' : 'View'} Proposals</span>
            {isExpanded ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Optional Batch Banner (Team Approval Gate, Invite Response, etc.) */}
      {groupBanner && (
        <div className="border-t border-border bg-bg/30 px-5 py-3.5">{groupBanner}</div>
      )}

      {/* Expanded List of Proposals inside this Group Batch */}
      {isExpanded && (
        <div className="border-t border-border divide-y divide-border bg-bg/20">
          {proposals.map((p, idx) => {
            const code = p.proposalCode || `PROP-${p.id.slice(-4).toUpperCase()}`;

            return (
              <div
                key={p.id}
                className="px-5 py-4 space-y-3 transition-colors hover:bg-bg/40"
              >
                <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {proposals.length > 1 && (
                        <span className="text-[11px] font-bold text-text">
                          Proposal {p.batchOrder || idx + 1} of {proposals.length}
                        </span>
                      )}

                      {onCopyCode ? (
                        <button
                          type="button"
                          onClick={() => onCopyCode(p.id, code)}
                          title="Copy proposal ID"
                          className="inline-flex items-center gap-1 rounded bg-bg px-1.5 py-0.5 font-mono text-[11px] font-medium text-text border border-border hover:text-heading cursor-pointer"
                        >
                          <span>{code}</span>
                          {copiedCodeId === p.id ? (
                            <Check className="h-3 w-3 text-success" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                      ) : (
                        <span className="rounded bg-bg px-1.5 py-0.5 font-mono text-[11px] font-medium text-text border border-border">
                          {code}
                        </span>
                      )}

                      {p.category && (
                        <span className="rounded-full bg-bg px-2.5 py-0.5 text-[11px] font-medium text-heading/80">
                          {p.category}
                        </span>
                      )}
                      <ProposalStatusBadge status={p.status} />
                    </div>

                    {renderProposalTitle ? (
                      renderProposalTitle(p, idx)
                    ) : (
                      <h3 className="text-sm font-bold text-heading truncate">{p.title}</h3>
                    )}

                    {(p.summary || p.abstract) && (
                      <p className="text-xs text-text line-clamp-2">
                        {p.summary || p.abstract}
                      </p>
                    )}
                  </div>

                  {renderProposalActions && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {renderProposalActions(p, idx)}
                    </div>
                  )}
                </div>

                {renderProposalFooter && renderProposalFooter(p, idx)}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
