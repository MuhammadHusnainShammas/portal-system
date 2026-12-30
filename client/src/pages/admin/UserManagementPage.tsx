import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { userService, UserListResponse } from '../../services/userService.js';
import { User, UserRole } from '../../types/auth.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/card.js';
import { Button } from '../../components/ui/button.js';
import { Badge } from '../../components/ui/badge.js';
import { 
  AlertCircle,
  AlertTriangle,
  Users, 
  CheckCircle2, 
  Clock, 
  UserCheck, 
  UserX,
  XCircle,
  Filter,
  RefreshCw,
  Mail,
  Trash2,
} from 'lucide-react';
import { FeedbackBanner } from '../../components/shared/FeedbackBanner.js';
import { SearchInput } from '../../components/shared/SearchInput.js';
import { FormModal } from '../../components/shared/FormModal.js';

export const UserManagementPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuthStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [approvalFilter, setApprovalFilter] = useState<string>('ALL');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [userToReject, setUserToReject] = useState<User | null>(null);

  // Fetch users with filters
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['adminUsers', { searchTerm, roleFilter, approvalFilter }],
    queryFn: () =>
      userService.listUsers({
        search: searchTerm || undefined,
        role: roleFilter !== 'ALL' ? roleFilter : undefined,
        isApproved:
          approvalFilter === 'PENDING'
            ? false
            : approvalFilter === 'APPROVED'
            ? true
            : undefined,
        limit: 100,
      }),
  });

  // Approve User Mutation
  const approveMutation = useMutation({
    mutationFn: (userId: string) => userService.approveUser(userId),
    onSuccess: (approvedUser) => {
      setFeedback({
        type: 'success',
        message: `Account for ${approvedUser.firstName} ${approvedUser.lastName} (${approvedUser.email}) has been approved successfully!`,
      });
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      setTimeout(() => setFeedback(null), 5000);
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || err.message || 'Failed to approve user',
      });
    },
  });

  // Reject Pending User Mutation
  const rejectMutation = useMutation({
    mutationFn: (target: User) => userService.rejectUser(target.id),
    onSuccess: (_data, target) => {
      queryClient.setQueriesData<UserListResponse>({ queryKey: ['adminUsers'] }, (old) => {
        if (!old) return old;
        const nextUsers = old.users.filter((usr) => usr.id !== target.id);
        const removed = old.users.length - nextUsers.length;
        return {
          ...old,
          users: nextUsers,
          meta: old.meta
            ? { ...old.meta, total: Math.max(0, old.meta.total - removed) }
            : old.meta,
        };
      });
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      setFeedback({
        type: 'success',
        message: `Rejected pending registration for ${target.firstName} ${target.lastName} (${target.email}).`,
      });
      setUserToReject(null);
      setTimeout(() => setFeedback(null), 5000);
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || err.message || 'Failed to reject user',
      });
      setUserToReject(null);
    },
  });

  // Delete / Remove User Mutation
  const deleteMutation = useMutation({
    mutationFn: (target: User) => userService.deleteUser(target.id),
    onSuccess: (_data, target) => {
      queryClient.setQueriesData<UserListResponse>({ queryKey: ['adminUsers'] }, (old) => {
        if (!old) return old;
        const nextUsers = old.users.filter((usr) => usr.id !== target.id);
        const removed = old.users.length - nextUsers.length;
        return {
          ...old,
          users: nextUsers,
          meta: old.meta
            ? { ...old.meta, total: Math.max(0, old.meta.total - removed) }
            : old.meta,
        };
      });
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      queryClient.invalidateQueries({ queryKey: ['admin-supervisors'] });
      setFeedback({
        type: 'success',
        message: `Removed ${target.firstName} ${target.lastName} (${target.email}) from the portal.`,
      });
      setUserToDelete(null);
      setTimeout(() => setFeedback(null), 5000);
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || err.message || 'Failed to remove user',
      });
      setUserToDelete(null);
    },
  });

  const users = data?.users || [];

  // Summary Metrics
  const totalCount = data?.meta?.total ?? users.length;
  const pendingCount = users.filter((u) => !u.isApproved).length;
  const approvedCount = users.filter((u) => u.isApproved).length;

  const getRoleBadgeVariant = (role: UserRole) => {
    switch (role) {
      case 'ADMIN':
        return 'destructive';
      case 'TEACHER':
        return 'success';
      case 'STUDENT':
      default:
        return 'default';
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Clean Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-heading flex items-center gap-2">
            <Users className="h-6 w-6 text-main" />
            <span>User Directory &amp; Account Approvals</span>
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-text max-w-2xl">
            Review, verify, and approve new student and faculty registrations before granting access to university workspaces.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isFetching}
          className="h-9 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-heading hover:bg-bg flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          <span>{isFetching ? 'Refreshing...' : 'Refresh List'}</span>
        </Button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-border shadow-xs">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription className="text-xs font-semibold uppercase tracking-wider text-text">
                Total Users
              </CardDescription>
              <div className="p-2 rounded-lg bg-sky-50 text-sky-600 dark:bg-blue-500/15 dark:text-blue-400 dark:border dark:border-blue-500/20">
                <Users className="h-4 w-4" />
              </div>
            </div>
            <CardTitle className="text-2xl font-bold text-heading">
              {isLoading ? '...' : totalCount}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <p className="text-[11px] text-text">Enrolled students, faculty, and admins</p>
          </CardContent>
        </Card>

        <Card className="border-amber-200 bg-amber-50/40 shadow-xs dark:border-amber-500/20 dark:bg-amber-500/10">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Pending Approval
              </CardDescription>
              <div className="p-2 rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400 dark:border dark:border-amber-500/25">
                <Clock className="h-4 w-4" />
              </div>
            </div>
            <CardTitle className="text-2xl font-bold text-amber-900 dark:text-amber-300">
              {isLoading ? '...' : pendingCount}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <p className="text-[11px] text-amber-800 dark:text-amber-300/90 font-medium">Awaiting administrator verification</p>
          </CardContent>
        </Card>

        <Card className="border-emerald-200 bg-emerald-50/40 shadow-xs dark:border-emerald-500/20 dark:bg-emerald-500/10">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Active & Approved
              </CardDescription>
              <div className="p-2 rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400 dark:border dark:border-emerald-500/25">
                <CheckCircle2 className="h-4 w-4" />
              </div>
            </div>
            <CardTitle className="text-2xl font-bold text-emerald-900 dark:text-emerald-300">
              {isLoading ? '...' : approvedCount}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <p className="text-[11px] text-emerald-800 dark:text-emerald-300/90 font-medium">Full portal authorization granted</p>
          </CardContent>
        </Card>
      </div>

      {/* Feedback Alert */}
      {feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Controls & Filter Toolbar */}
      <Card className="border-slate-200 shadow-sm dark:border-slate-800">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
            {/* Search Input */}
            <SearchInput
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder="Search by name, university email, or identifier..."
              className="flex-1"
            />

            {/* Approval Filter Tabs */}
            <div className="flex rounded-lg border border-slate-200 p-1 bg-slate-100 dark:border-slate-800 dark:bg-slate-800 w-full md:w-auto shrink-0">
              <button
                onClick={() => setApprovalFilter('ALL')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                  approvalFilter === 'ALL'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                All Status
              </button>
              <button
                onClick={() => setApprovalFilter('PENDING')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all ${
                  approvalFilter === 'PENDING'
                    ? 'bg-amber-500 text-white shadow-sm'
                    : 'text-amber-700 hover:text-amber-900 dark:text-amber-400'
                }`}
              >
                <Clock className="h-3 w-3" />
                Pending ({pendingCount})
              </button>
              <button
                onClick={() => setApprovalFilter('APPROVED')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                  approvalFilter === 'APPROVED'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                Approved
              </button>
            </div>

            {/* Role Filter */}
            <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
              <Filter className="h-4 w-4 text-slate-400" />
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="rounded-lg border border-slate-300 py-1.5 px-3 text-xs bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="ALL">All Roles</option>
                <option value="STUDENT">Students</option>
                <option value="TEACHER">Faculty / Teachers</option>
                <option value="ADMIN">Administrators</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Users Table / List */}
      <Card className="border-slate-200 shadow-sm overflow-hidden dark:border-slate-800">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px] dark:bg-slate-900/60 dark:border-slate-800 dark:text-slate-400">
              <tr>
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Role & ID</th>
                <th className="py-3 px-4">Registered On</th>
                <th className="py-3 px-4 text-center">Approval Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2 text-sky-500" />
                    Loading user records...
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-rose-500">
                    <AlertCircle className="h-6 w-6 mx-auto mb-2" />
                    {error instanceof Error ? error.message : 'Failed to load user directory'}
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <UserX className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                    No users found matching your criteria.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr
                    key={u.id}
                    className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors ${
                      !u.isApproved ? 'bg-amber-50/20 dark:bg-amber-950/10' : ''
                    }`}
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-full bg-sky-100 text-sky-800 flex items-center justify-center font-bold text-xs shrink-0 dark:bg-sky-950 dark:text-sky-300 border border-sky-300 dark:border-sky-800">
                          {u.firstName?.[0] || 'U'}
                          {u.lastName?.[0] || ''}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-slate-100">
                            {u.firstName} {u.lastName}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                            <Mail className="h-3 w-3" />
                            {u.email}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="space-y-1">
                        <Badge
                          variant={getRoleBadgeVariant(u.role) as any}
                          className="text-[10px] py-0 px-1.5"
                        >
                          {u.role}
                        </Badge>
                        {u.identifier && (
                          <p className="text-[11px] text-slate-500 font-mono dark:text-slate-400">
                            {u.identifier}
                          </p>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-4 text-slate-500 dark:text-slate-400 text-xs">
                      {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : 'N/A'}
                    </td>

                    <td className="py-3 px-4 text-center">
                      {u.isApproved ? (
                        <Badge
                          variant="outline"
                          className="bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800 inline-flex items-center gap-1 text-[11px]"
                        >
                          <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                          Approved
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="bg-amber-50 text-amber-900 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800 inline-flex items-center gap-1 text-[11px]"
                        >
                          <Clock className="h-3 w-3 text-amber-600 dark:text-amber-400 animate-pulse" />
                          Pending Approval
                        </Badge>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right">
                      {!u.isApproved ? (
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            onClick={() => approveMutation.mutate(u.id)}
                            disabled={approveMutation.isPending || rejectMutation.isPending}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-sm flex items-center gap-1.5"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{approveMutation.isPending ? 'Approving...' : 'Approve'}</span>
                          </Button>
                          {u.id !== currentUser?.id && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setUserToReject(u)}
                              disabled={approveMutation.isPending || rejectMutation.isPending}
                              className="border-rose-200 text-rose-700 hover:bg-rose-50 hover:border-rose-300 dark:border-rose-500/30 dark:text-rose-400 dark:hover:bg-rose-500/15 font-semibold text-xs flex items-center gap-1.5"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>Reject</span>
                            </Button>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-2.5">
                          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium inline-flex items-center gap-1">
                            <UserCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                            Verified
                          </span>
                          {u.id !== currentUser?.id && (
                            <button
                              type="button"
                              onClick={() => setUserToDelete(u)}
                              aria-label={`Remove ${u.firstName} ${u.lastName}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-transparent px-2 py-1 text-xs font-semibold text-danger transition-colors hover:border-danger/20 hover:bg-danger/10 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Remove</span>
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Reject Pending User Confirmation Modal */}
      <FormModal
        isOpen={Boolean(userToReject)}
        onClose={() => !rejectMutation.isPending && setUserToReject(null)}
        title="Reject Pending Registration"
        subtitle="Decline portal access and remove this unapproved registration request."
        maxWidthClass="max-w-md"
        icon={
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:border dark:border-rose-500/20 dark:bg-rose-500/15 dark:text-rose-400">
            <XCircle className="h-5 w-5" />
          </div>
        }
      >
        {userToReject && (
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-bg/60 p-3.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-heading">
                  {userToReject.firstName} {userToReject.lastName}
                </p>
                <Badge
                  variant={getRoleBadgeVariant(userToReject.role) as any}
                  className="text-[10px] py-0 px-1.5"
                >
                  {userToReject.role}
                </Badge>
              </div>
              <p className="text-xs text-text flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 shrink-0" />
                <span>{userToReject.email}</span>
              </p>
            </div>

            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-500/25 dark:bg-rose-500/15 dark:text-rose-300">
              Rejecting this registration will decline the request and delete the pending account record so it no longer appears in User Approvals.
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setUserToReject(null)}
                disabled={rejectMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={rejectMutation.isPending}
                onClick={() => rejectMutation.mutate(userToReject)}
                className="inline-flex items-center gap-1.5"
              >
                <XCircle className="h-3.5 w-3.5" />
                <span>{rejectMutation.isPending ? 'Rejecting...' : 'Confirm Reject'}</span>
              </Button>
            </div>
          </div>
        )}
      </FormModal>

      {/* Remove User Confirmation Modal */}
      <FormModal
        isOpen={Boolean(userToDelete)}
        onClose={() => !deleteMutation.isPending && setUserToDelete(null)}
        title="Remove User Account"
        subtitle="Revoke portal access and delete this user record."
        maxWidthClass="max-w-md"
        icon={
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:border dark:border-rose-500/20 dark:bg-rose-500/15 dark:text-rose-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
        }
      >
        {userToDelete && (
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-bg/60 p-3.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-heading">
                  {userToDelete.firstName} {userToDelete.lastName}
                </p>
                <Badge
                  variant={getRoleBadgeVariant(userToDelete.role) as any}
                  className="text-[10px] py-0 px-1.5"
                >
                  {userToDelete.role}
                </Badge>
              </div>
              <p className="text-xs text-text flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 shrink-0" />
                <span>{userToDelete.email}</span>
              </p>
            </div>

            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-500/25 dark:bg-rose-500/15 dark:text-rose-300">
              Removing this user will permanently revoke their portal access and remove associated supervisor or faculty profile records. This action cannot be undone.
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setUserToDelete(null)}
                disabled={deleteMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(userToDelete)}
                className="inline-flex items-center gap-1.5"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{deleteMutation.isPending ? 'Removing...' : 'Remove User'}</span>
              </Button>
            </div>
          </div>
        )}
      </FormModal>
    </div>
  );
};
