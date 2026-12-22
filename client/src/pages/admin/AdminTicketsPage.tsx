import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Image as ImageIcon,
  Inbox,
  LifeBuoy,
  Search,
  X,
} from 'lucide-react';
import { ticketService } from '../../services/ticketService.js';
import {
  SUPPORT_TICKET_CATEGORIES,
  SupportTicketItem,
  SupportTicketStatus,
} from '../../types/ticket.js';
import { cn } from '../../utils/cn.js';

const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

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

export const AdminTicketsPage: React.FC = () => {
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [selectedTicket, setSelectedTicket] = useState<SupportTicketItem | null>(null);
  const [adminNote, setAdminNote] = useState('');
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const { data: tickets = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['adminSupportTickets', { statusFilter, categoryFilter, search }],
    queryFn: () =>
      ticketService.getAllTickets({
        status: statusFilter || undefined,
        category: categoryFilter || undefined,
        search: search.trim() || undefined,
      }),
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({
      id,
      status,
      note,
    }: {
      id: string;
      status: SupportTicketStatus;
      note?: string;
    }) => ticketService.updateTicketStatus(id, { status, adminNote: note }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['adminSupportTickets'] });
      queryClient.invalidateQueries({ queryKey: ['adminStudents'] });
      queryClient.invalidateQueries({ queryKey: ['adminStudent', updated.student.id] });
      setSelectedTicket(null);
      setFeedback({
        type: 'success',
        message: `Ticket "${updated.title}" marked as ${updated.status.replace('_', ' ')}.`,
      });
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.message || err?.message || 'Failed to update ticket.',
      });
    },
  });

  const stats = useMemo(() => {
    let open = 0;
    let inProgress = 0;
    let resolved = 0;
    for (const t of tickets) {
      if (t.status === 'OPEN') open++;
      else if (t.status === 'IN_PROGRESS') inProgress++;
      else if (t.status === 'RESOLVED') resolved++;
    }
    return { total: tickets.length, open, inProgress, resolved };
  }, [tickets]);

  const openTicketModal = (ticket: SupportTicketItem) => {
    setSelectedTicket(ticket);
    setAdminNote(ticket.adminNote || '');
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-heading">
          Support Tickets Management
        </h1>
        <p className="mt-1 text-sm text-text">
          Review student inquiries and locked-profile update requests, inspect attachments, and resolve tickets.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase text-text">Total Tickets</p>
          <p className="mt-1 text-2xl font-bold text-heading">{stats.total}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase text-main">Open</p>
          <p className="mt-1 text-2xl font-bold text-main">{stats.open}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase text-pending">In Progress</p>
          <p className="mt-1 text-2xl font-bold text-pending">{stats.inProgress}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase text-success">Resolved</p>
          <p className="mt-1 text-2xl font-bold text-success">{stats.resolved}</p>
        </div>
      </div>

      {feedback && (
        <div
          className={cn(
            'flex items-center justify-between gap-3 rounded-xl border p-3.5 text-xs font-medium',
            feedback.type === 'success'
              ? 'border-success/30 bg-success/10 text-success'
              : 'border-danger/30 bg-danger/10 text-danger'
          )}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-text hover:text-heading cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Search & Filters Toolbar */}
      <div className="rounded-xl border-2 border-border bg-card p-4 shadow-xs space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by ticket title, student name, roll number, or email..."
              className="h-10 w-full rounded-lg border border-border bg-bg/40 pl-10 pr-3 text-xs text-heading"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-10 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-heading"
          >
            <option value="">All Categories</option>
            {SUPPORT_TICKET_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {/* Status Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
          {[
            { key: '', label: 'All' },
            { key: 'OPEN', label: 'Open' },
            { key: 'IN_PROGRESS', label: 'In Progress' },
            { key: 'RESOLVED', label: 'Resolved' },
          ].map((item) => (
            <button
              key={item.key || 'ALL'}
              type="button"
              onClick={() => setStatusFilter(item.key)}
              className={cn(
                'rounded-full border px-3.5 py-1 text-xs font-semibold transition-all cursor-pointer',
                statusFilter === item.key
                  ? 'border-main bg-main text-white shadow-xs'
                  : 'border-border bg-bg text-text hover:text-heading'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tickets Table */}
      <div className="overflow-hidden rounded-xl border-2 border-border bg-card shadow-xs">
        {isLoading ? (
          <div className="space-y-2 p-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-14 animate-pulse rounded-lg bg-bg" />
            ))}
          </div>
        ) : isError ? (
          <div className="p-10 text-center space-y-3">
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
        ) : tickets.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Inbox className="mx-auto h-9 w-9 text-text/50" />
            <p className="text-sm font-bold text-heading">No Support Tickets Found</p>
            <p className="text-xs text-text">
              {search || statusFilter || categoryFilter
                ? 'Try adjusting your search or filter selections.'
                : 'Submitted student tickets will appear here.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-bg/60 text-[11px] font-bold uppercase tracking-wider text-text">
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Ticket Title &amp; Category</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tickets.map((ticket) => {
                  const meta = STATUS_META[ticket.status] || STATUS_META.OPEN;
                  return (
                    <tr key={ticket.id} className="transition-colors hover:bg-bg/40">
                      <td className="px-4 py-3">
                        <Link
                          to={`/admin/students/${ticket.student.id}/edit`}
                          className="group inline-flex items-center gap-2.5 min-w-[190px]"
                          title="Edit student profile"
                        >
                          {ticket.student.avatarUrl ? (
                            <img
                              src={ticket.student.avatarUrl}
                              alt={ticket.student.name}
                              className="h-9 w-9 shrink-0 rounded-full border border-border object-cover"
                            />
                          ) : (
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-main/15 text-xs font-bold text-main">
                              {getInitials(ticket.student.name)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-bold text-heading group-hover:text-main group-hover:underline">
                              {ticket.student.name}
                            </p>
                            <p className="truncate font-mono text-[11px] text-text">
                              {ticket.student.rollNo}
                            </p>
                          </div>
                        </Link>
                      </td>

                      <td className="px-4 py-3 max-w-[300px]">
                        <p className="truncate font-bold text-heading">{ticket.title}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-bg px-2.5 py-0.5 text-[10px] font-bold text-heading">
                            {ticket.category}
                          </span>
                          {ticket.image && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-bg px-2 py-0.5 text-[10px] text-text">
                              <ImageIcon className="h-3 w-3" />
                              Image
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold',
                            meta.badgeClass
                          )}
                        >
                          {meta.icon}
                          <span>{meta.label}</span>
                        </span>
                      </td>

                      <td className="px-4 py-3 text-text whitespace-nowrap">
                        {new Date(ticket.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </td>

                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openTicketModal(ticket)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-main px-3 text-xs font-semibold text-white transition-colors hover:bg-main-hover cursor-pointer"
                        >
                          <LifeBuoy className="h-3.5 w-3.5" />
                          <span>Review</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Review Ticket Modal */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-xl border-2 border-border bg-card p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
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
              </div>

              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                className="rounded-lg p-1 text-text hover:bg-bg hover:text-heading cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Clickable Student Summary Strip -> /admin/students/:id/edit */}
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-bg/40 p-3.5 sm:flex-row sm:items-center">
              <Link
                to={`/admin/students/${selectedTicket.student.id}/edit`}
                onClick={() => setSelectedTicket(null)}
                className="group flex items-center gap-3 min-w-0"
              >
                {selectedTicket.student.avatarUrl ? (
                  <img
                    src={selectedTicket.student.avatarUrl}
                    alt={selectedTicket.student.name}
                    className="h-10 w-10 shrink-0 rounded-full border border-border object-cover"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-main/15 text-xs font-bold text-main">
                    {getInitials(selectedTicket.student.name)}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-heading group-hover:text-main group-hover:underline">
                    {selectedTicket.student.name}
                  </p>
                  <p className="truncate text-[11px] text-text">
                    {selectedTicket.student.rollNo}
                    {selectedTicket.student.department
                      ? ` • ${selectedTicket.student.department}`
                      : ''}
                  </p>
                </div>
              </Link>

              <Link
                to={`/admin/students/${selectedTicket.student.id}/edit`}
                onClick={() => setSelectedTicket(null)}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-main/30 bg-card px-3 text-xs font-semibold text-main hover:bg-main/10 self-start sm:self-center"
              >
                <span>Edit Student Record</span>
                <ExternalLink className="h-3 w-3" />
              </Link>
            </div>

            {/* Ticket Message */}
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-text">
                Student Message
              </p>
              <div className="whitespace-pre-wrap rounded-xl border border-border bg-bg/50 p-3.5 text-xs leading-relaxed text-heading">
                {selectedTicket.body}
              </div>
            </div>

            {/* Attached Image with Full Preview */}
            {selectedTicket.image && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-text">
                    Attached Issue Image
                  </p>
                  <button
                    type="button"
                    onClick={() => setZoomedImage(selectedTicket.image!)}
                    className="text-[11px] font-semibold text-main hover:underline cursor-pointer"
                  >
                    Open Full Preview
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setZoomedImage(selectedTicket.image!)}
                  className="block w-full overflow-hidden rounded-xl border border-border bg-bg/30 p-2 cursor-zoom-in"
                >
                  <img
                    src={selectedTicket.image}
                    alt="Ticket attachment"
                    className="max-h-64 w-full rounded-lg object-contain"
                  />
                </button>
              </div>
            )}

            {/* Admin Note Input */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-text">
                Admin Response / Resolution Note (optional)
              </label>
              <textarea
                rows={3}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder="Write a note explaining what changes were applied or next steps..."
                className="w-full rounded-lg border border-border p-3 text-xs text-heading"
              />
            </div>

            {/* Status Action Buttons */}
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                className="h-9 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
              >
                Close
              </button>

              {selectedTicket.status !== 'IN_PROGRESS' && (
                <button
                  type="button"
                  disabled={updateStatusMutation.isPending}
                  onClick={() =>
                    updateStatusMutation.mutate({
                      id: selectedTicket.id,
                      status: 'IN_PROGRESS',
                      note: adminNote.trim(),
                    })
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-pending/40 bg-pending/10 px-3.5 text-xs font-semibold text-pending hover:bg-pending/20 disabled:opacity-50 cursor-pointer"
                >
                  <AlertCircle className="h-3.5 w-3.5" />
                  <span>Mark In Progress</span>
                </button>
              )}

              <button
                type="button"
                disabled={updateStatusMutation.isPending}
                onClick={() =>
                  updateStatusMutation.mutate({
                    id: selectedTicket.id,
                    status: 'RESOLVED',
                    note: adminNote.trim(),
                  })
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-success px-4 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>
                  {updateStatusMutation.isPending ? 'Saving...' : 'Resolve Ticket'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Image Zoom Preview Modal */}
      {zoomedImage && (
        <div
          onClick={() => setZoomedImage(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 cursor-zoom-out"
        >
          <button
            type="button"
            onClick={() => setZoomedImage(null)}
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={zoomedImage}
            alt="Full ticket attachment preview"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[92vw] rounded-xl object-contain shadow-2xl cursor-default"
          />
        </div>
      )}
    </div>
  );
};
