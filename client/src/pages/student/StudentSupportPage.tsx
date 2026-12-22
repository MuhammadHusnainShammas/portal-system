import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  Image as ImageIcon,
  Inbox,
  LifeBuoy,
  MessageSquare,
  Plus,
  X,
} from 'lucide-react';
import { ticketService } from '../../services/ticketService.js';
import { SupportTicketItem, SupportTicketStatus } from '../../types/ticket.js';
import { cn } from '../../utils/cn.js';

type FilterTab = 'ALL' | SupportTicketStatus;

const STATUS_META: Record<
  SupportTicketStatus,
  { label: string; badgeClass: string; icon: React.ReactNode }
> = {
  OPEN: {
    label: 'Open',
    badgeClass: 'bg-main/10 text-main border-main/20',
    icon: <Clock className="h-3 w-3" />,
  },
  IN_PROGRESS: {
    label: 'In Progress',
    badgeClass: 'bg-pending/10 text-pending border-pending/20',
    icon: <AlertCircle className="h-3 w-3" />,
  },
  RESOLVED: {
    label: 'Resolved',
    badgeClass: 'bg-success/10 text-success border-success/20',
    icon: <CheckCircle2 className="h-3 w-3" />,
  },
};

export const StudentSupportPage: React.FC = () => {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState<FilterTab>('ALL');
  const [selectedTicket, setSelectedTicket] = useState<SupportTicketItem | null>(null);

  const { data: tickets = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['mySupportTickets'],
    queryFn: ticketService.getMyTickets,
  });

  const counts = useMemo(() => {
    const open = tickets.filter((t) => t.status === 'OPEN').length;
    const inProgress = tickets.filter((t) => t.status === 'IN_PROGRESS').length;
    const resolved = tickets.filter((t) => t.status === 'RESOLVED').length;
    return { ALL: tickets.length, OPEN: open, IN_PROGRESS: inProgress, RESOLVED: resolved };
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    if (statusFilter === 'ALL') return tickets;
    return tickets.filter((t) => t.status === statusFilter);
  }, [tickets, statusFilter]);

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-heading">Support</h1>
          <p className="mt-1 text-sm text-text">
            Submit requests for locked profile updates, academic queries, or technical help.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/student/support/new')}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-main px-4 text-xs font-semibold text-white transition-colors hover:bg-main-hover cursor-pointer self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Open New Ticket</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: 'ALL', label: 'All' },
            { key: 'OPEN', label: 'Open' },
            { key: 'IN_PROGRESS', label: 'In Progress' },
            { key: 'RESOLVED', label: 'Resolved' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            className={cn(
              'inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer',
              statusFilter === tab.key
                ? 'border-main bg-main text-white shadow-xs'
                : 'border-border bg-card text-text hover:border-main/40 hover:text-heading'
            )}
          >
            <span>{tab.label}</span>
            <span
              className={cn(
                'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                statusFilter === tab.key ? 'bg-white/20 text-white' : 'bg-bg text-heading'
              )}
            >
              {counts[tab.key]}
            </span>
          </button>
        ))}
      </div>

      {/* Tickets List */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-24 animate-pulse rounded-xl border-2 border-border bg-card"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-danger/30 bg-card p-10 text-center space-y-3">
          <AlertCircle className="mx-auto h-8 w-8 text-danger" />
          <p className="text-sm font-bold text-heading">Unable to Load Support Tickets</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="h-9 rounded-lg bg-main px-4 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : filteredTickets.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-border bg-card p-12 text-center space-y-3">
          <Inbox className="mx-auto h-9 w-9 text-text/60" />
          <h2 className="text-sm font-bold text-heading">
            {tickets.length === 0 ? 'No Support Tickets Yet' : 'No Tickets Match This Status'}
          </h2>
          <p className="text-xs text-text max-w-md mx-auto">
            {tickets.length === 0
              ? 'Need a locked profile detail updated or facing an issue? Open a support ticket for the administration team.'
              : 'Try selecting another status filter above.'}
          </p>
          {tickets.length === 0 && (
            <button
              type="button"
              onClick={() => navigate('/student/support/new')}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-main px-4 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Open New Ticket</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTickets.map((ticket) => {
            const meta = STATUS_META[ticket.status] || STATUS_META.OPEN;
            return (
              <div
                key={ticket.id}
                className="rounded-xl border-2 border-border bg-card p-4 sm:p-5 shadow-xs transition-all hover:border-main/40"
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-bg px-2.5 py-0.5 text-[11px] font-bold text-heading">
                        {ticket.category}
                      </span>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold',
                          meta.badgeClass
                        )}
                      >
                        {meta.icon}
                        <span>{meta.label}</span>
                      </span>
                      {ticket.image && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-bg px-2 py-0.5 text-[10px] font-medium text-text">
                          <ImageIcon className="h-3 w-3" />
                          Image attached
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm sm:text-base font-bold text-heading truncate">
                      {ticket.title}
                    </h3>

                    <p className="line-clamp-2 text-xs text-text">{ticket.body}</p>

                    <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-text">
                      <span>
                        Created{' '}
                        {new Date(ticket.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                      {ticket.adminNote && (
                        <span className="inline-flex items-center gap-1 font-semibold text-main">
                          <MessageSquare className="h-3 w-3" />
                          Admin responded
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedTicket(ticket)}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-heading transition-colors hover:bg-bg cursor-pointer self-start sm:self-center"
                  >
                    <Eye className="h-3.5 w-3.5 text-main" />
                    <span>View Details</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Ticket Detail Modal */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-xl border-2 border-border bg-card p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-bg px-2.5 py-0.5 text-[11px] font-bold text-heading">
                    {selectedTicket.category}
                  </span>
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold',
                      (STATUS_META[selectedTicket.status] || STATUS_META.OPEN).badgeClass
                    )}
                  >
                    {(STATUS_META[selectedTicket.status] || STATUS_META.OPEN).icon}
                    <span>{(STATUS_META[selectedTicket.status] || STATUS_META.OPEN).label}</span>
                  </span>
                </div>
                <h2 className="text-base font-bold text-heading">{selectedTicket.title}</h2>
                <p className="text-[11px] text-text">
                  Submitted on{' '}
                  {new Date(selectedTicket.createdAt).toLocaleString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                className="rounded-lg p-1 text-text hover:bg-bg hover:text-heading cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-text">Message</p>
              <div className="whitespace-pre-wrap rounded-xl border border-border bg-bg/50 p-3.5 text-xs leading-relaxed text-heading">
                {selectedTicket.body}
              </div>
            </div>

            {selectedTicket.image && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-text">
                  Attached Image
                </p>
                <div className="overflow-hidden rounded-xl border border-border bg-bg/30 p-2">
                  <img
                    src={selectedTicket.image}
                    alt="Ticket attachment"
                    className="max-h-72 w-full rounded-lg object-contain"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5 border-t border-border pt-3">
              <div className="flex items-center gap-1.5">
                <LifeBuoy className="h-3.5 w-3.5 text-main" />
                <p className="text-[11px] font-bold uppercase tracking-wider text-text">
                  Administrator Response
                </p>
              </div>
              {selectedTicket.adminNote ? (
                <div className="whitespace-pre-wrap rounded-xl border border-main/20 bg-main/5 p-3.5 text-xs leading-relaxed text-heading">
                  {selectedTicket.adminNote}
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-border bg-bg/40 p-3 text-xs text-text">
                  No administrator response note yet.
                </p>
              )}
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                className="h-9 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
