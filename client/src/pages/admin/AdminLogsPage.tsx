import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  RefreshCw,
  ScrollText,
  ShieldAlert,
} from 'lucide-react';
import { systemLogService } from '../../services/systemLogService.js';
import { SystemLogStatus } from '../../types/systemLog.js';
import { SearchInput } from '../../components/shared/SearchInput.js';
import { PaginationBar } from '../../components/shared/PaginationBar.js';
import { cn } from '../../utils/cn.js';

const STATUS_META: Record<
  SystemLogStatus,
  { label: string; badgeClass: string; icon: React.ReactNode }
> = {
  SUCCESS: {
    label: 'Success',
    badgeClass: 'bg-success/10 text-success border-success/30',
    icon: <CheckCircle2 className="h-3 w-3" />,
  },
  WARNING: {
    label: 'Warning',
    badgeClass: 'bg-pending/10 text-pending border-pending/30',
    icon: <AlertTriangle className="h-3 w-3" />,
  },
  FAILED: {
    label: 'Failed',
    badgeClass: 'bg-danger/10 text-danger border-danger/30',
    icon: <ShieldAlert className="h-3 w-3" />,
  },
  INFO: {
    label: 'Info',
    badgeClass: 'bg-main/10 text-main border-main/30',
    icon: <Info className="h-3 w-3" />,
  },
};

const formatActionLabel = (action: string): string =>
  action
    .split('_')
    .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
    .join(' ');

export const AdminLogsPage: React.FC = () => {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ['adminSystemLogs', debouncedSearch, categoryFilter, statusFilter, page],
    queryFn: () =>
      systemLogService.listLogs({
        search: debouncedSearch || undefined,
        category: categoryFilter || undefined,
        status: statusFilter || undefined,
        page,
        limit: 15,
      }),
  });

  const logs = data?.logs || [];
  const pagination = data?.pagination || { total: 0, page: 1, limit: 15, totalPages: 1 };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-heading">
            <ScrollText className="h-6 w-6 text-main" />
            <span>System Logs</span>
          </h1>
          <p className="mt-1 text-sm text-text">
            Track password resets, security events, and administrative activity.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-heading self-start sm:self-auto">
          <span>{pagination.total} Events Recorded</span>
        </span>
      </div>

      {/* Filter Toolbar */}
      <div className="rounded-xl border-2 border-border bg-card p-4 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <SearchInput
            value={searchInput}
            onChange={setSearchInput}
            placeholder="Search by email, roll no, user name, or message..."
            className="flex-1"
            inputClassName="bg-bg/40 text-xs"
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-heading"
            >
              <option value="">All Categories</option>
              <option value="SECURITY">Security</option>
              <option value="AUTH">Auth</option>
              <option value="SUPPORT">Support</option>
              <option value="PROFILE">Profile</option>
              <option value="SYSTEM">System</option>
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-heading"
            >
              <option value="">All Statuses</option>
              <option value="SUCCESS">Success</option>
              <option value="WARNING">Warning</option>
              <option value="FAILED">Failed</option>
              <option value="INFO">Info</option>
            </select>

            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-heading transition-colors hover:bg-bg disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={cn('h-3.5 w-3.5 text-main', isFetching && 'animate-spin')} />
              <span>{isFetching ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Logs Table Card */}
      <div className="overflow-hidden rounded-xl border-2 border-border bg-card shadow-xs">
        {isLoading ? (
          <div className="space-y-2.5 p-6">
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="h-12 animate-pulse rounded-lg bg-bg" />
            ))}
          </div>
        ) : isError ? (
          <div className="p-10 text-center space-y-3">
            <AlertCircle className="mx-auto h-8 w-8 text-danger" />
            <p className="text-sm font-bold text-heading">Unable to Load System Logs</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="h-9 rounded-lg bg-main px-4 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : logs.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <ScrollText className="mx-auto h-9 w-9 text-text/50" />
            <p className="text-sm font-bold text-heading">No System Logs Found</p>
            <p className="text-xs text-text">
              {debouncedSearch || categoryFilter || statusFilter
                ? 'Try clearing or adjusting your search and filter selections.'
                : 'Password resets, profile edits, and support ticket activity will appear here.'}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-bg/60 text-[11px] font-bold uppercase tracking-wider text-text">
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">User / Email</th>
                    <th className="px-4 py-3">Message</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {logs.map((log) => {
                    const statusMeta = STATUS_META[log.status] || STATUS_META.INFO;
                    const primaryUser = log.actor || log.targetUser;
                    const displayEmail = primaryUser?.email || log.email || '—';
                    const displayRoll = primaryUser?.rollNo || log.rollNo || '';

                    return (
                      <tr key={log.id} className="transition-colors hover:bg-bg/40 align-top">
                        <td className="px-4 py-3 whitespace-nowrap text-text">
                          <p className="font-medium text-heading">
                            {new Date(log.createdAt).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </p>
                          <p className="text-[11px] text-text">
                            {new Date(log.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                            })}
                          </p>
                        </td>

                        <td className="px-4 py-3 whitespace-nowrap">
                          <p className="font-bold text-heading">
                            {formatActionLabel(log.action)}
                          </p>
                          <span className="mt-1 inline-block rounded-full bg-bg px-2 py-0.5 text-[10px] font-bold text-text">
                            {log.category}
                          </span>
                        </td>

                        <td className="px-4 py-3 min-w-[180px]">
                          {primaryUser ? (
                            <div>
                              <p className="font-semibold text-heading">{primaryUser.name}</p>
                              <p className="truncate text-[11px] text-text">{displayEmail}</p>
                              {displayRoll && (
                                <p className="font-mono text-[10px] text-text">{displayRoll}</p>
                              )}
                            </div>
                          ) : (
                            <div>
                              <p className="font-medium text-heading">{displayEmail}</p>
                              {displayRoll && (
                                <p className="font-mono text-[10px] text-text">
                                  Roll ID: {displayRoll}
                                </p>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3 max-w-[340px]">
                          <p className="leading-relaxed text-heading">{log.message}</p>
                        </td>

                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold',
                              statusMeta.badgeClass
                            )}
                          >
                            {statusMeta.icon}
                            <span>{statusMeta.label}</span>
                          </span>
                        </td>

                        <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px] text-text">
                          {log.ipAddress || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <PaginationBar
              variant="table"
              page={pagination.page}
              totalPages={pagination.totalPages}
              totalItems={pagination.total}
              itemLabel="total"
              onPageChange={setPage}
              className="bg-bg/30"
            />
          </>
        )}
      </div>
    </div>
  );
};
