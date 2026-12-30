import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { proposalService } from '../../services/proposalService.js';
import { workspaceService } from '../../services/workspaceService.js';
import { IFYPProposal, ProposalStatus } from '../../types/proposal.js';
import { AdminMilestonesManager } from '../../components/admin/AdminMilestonesManager.js';
import { Card, CardContent } from '../../components/ui/card.js';
import { Button } from '../../components/ui/button.js';
import { Badge } from '../../components/ui/badge.js';
import {
  BrainCircuit,
  Filter,
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  X,
  FileCheck,
  Flag,
  Unlock,
} from 'lucide-react';
import { SearchInput } from '../../components/shared/SearchInput.js';
import { PaginationBar } from '../../components/shared/PaginationBar.js';

export const AdminProposalsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const location = useLocation();

  const [activeTab, setActiveTab] = useState<'PROPOSALS' | 'MILESTONES'>(() =>
    location.pathname.includes('/admin/milestones') || location.search.includes('tab=milestones')
      ? 'MILESTONES'
      : 'PROPOSALS'
  );

  useEffect(() => {
    if (location.pathname.includes('/admin/milestones') || location.search.includes('tab=milestones')) {
      setActiveTab('MILESTONES');
    }
  }, [location.pathname, location.search]);

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [page, setPage] = useState<number>(1);
  const [selectedProposal, setSelectedProposal] = useState<IFYPProposal | null>(null);
  const [completeModalOpen, setCompleteModalOpen] = useState<boolean>(false);
  const [unlockTarget, setUnlockTarget] = useState<IFYPProposal | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['adminProposals', statusFilter, searchTerm, page],
    queryFn: () =>
      proposalService.getAdminProposals({
        status: statusFilter === 'ALL' ? undefined : (statusFilter as ProposalStatus),
        search: searchTerm || undefined,
        page,
        limit: 10,
      }),
  });

  const proposals = data?.proposals || [];
  const total = data?.total || 0;
  const totalPages = data?.totalPages || 1;

  const completeMutation = useMutation({
    mutationFn: (id: string) => proposalService.completeProposal(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminProposals'] });
      queryClient.invalidateQueries({ queryKey: ['myStudentWorkspace'] });
      queryClient.invalidateQueries({ queryKey: ['supervisorWorkspaces'] });
      queryClient.invalidateQueries({ queryKey: ['workspaceDetail'] });
      setCompleteModalOpen(false);
      setSelectedProposal(null);
      setActionError(null);
      setActionSuccess('Project marked as COMPLETED and workspace locked.');
    },
    onError: (err: any) => {
      setActionError(err.response?.data?.message || 'Failed to complete proposal');
    },
  });

  const unlockFyp2Mutation = useMutation({
    mutationFn: (workspaceId: string) => workspaceService.updateWorkspacePhase(workspaceId, 'FYP_2'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminProposals'] });
      queryClient.invalidateQueries({ queryKey: ['myStudentWorkspace'] });
      queryClient.invalidateQueries({ queryKey: ['supervisorWorkspaces'] });
      queryClient.invalidateQueries({ queryKey: ['workspaceDetail'] });
      setUnlockTarget(null);
      setActionError(null);
      setActionSuccess('FYP I completion approved — FYP II (8th Semester) is now unlocked for this project.');
    },
    onError: (err: any) => {
      setActionError(err.response?.data?.message || 'Failed to unlock FYP II for this workspace.');
      setUnlockTarget(null);
    },
  });

  const getStatusBadge = (status: ProposalStatus) => {
    switch (status) {
      case 'PENDING':
        return (
          <Badge variant="warning" className="gap-1">
            <Clock className="h-3 w-3" />
            Pending
          </Badge>
        );
      case 'ACCEPTED':
        return (
          <Badge variant="success" className="gap-1 bg-emerald-600">
            <CheckCircle2 className="h-3 w-3" />
            Accepted
          </Badge>
        );
      case 'REJECTED':
        return (
          <Badge variant="danger" className="gap-1">
            <XCircle className="h-3 w-3" />
            Rejected
          </Badge>
        );
      case 'WITHDRAWN':
        return <Badge variant="outline">Withdrawn</Badge>;
      case 'COMPLETED':
        return (
          <Badge variant="info" className="gap-1 bg-sky-700">
            <FileCheck className="h-3 w-3" />
            Completed
          </Badge>
        );
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="text-2xl font-bold text-heading">University FYP Proposal Governance</h1>
          <p className="text-sm text-text mt-1">
            Institutional oversight of Final Year Project proposals, supervisor allocations, and global FYP milestones.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl border border-border bg-bg p-1">
            <button
              type="button"
              onClick={() => setActiveTab('PROPOSALS')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'PROPOSALS'
                  ? 'bg-main text-white shadow-xs'
                  : 'text-text hover:text-heading'
              }`}
            >
              <BrainCircuit className="h-3.5 w-3.5" />
              <span>Proposals Hub</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('MILESTONES')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'MILESTONES'
                  ? 'bg-main text-white shadow-xs'
                  : 'text-text hover:text-heading'
              }`}
            >
              <Flag className="h-3.5 w-3.5" />
              <span>Milestones</span>
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'MILESTONES' ? (
        <AdminMilestonesManager />
      ) : (
        <>

      {/* Filter and Search Bar */}
      <Card className="shadow-sm">
        <CardContent className="pt-5 pb-5">
          <div className="flex flex-col md:flex-row items-center gap-4">
            <SearchInput
              value={searchTerm}
              onChange={(val) => {
                setSearchTerm(val);
                setPage(1);
              }}
              placeholder="Search proposal titles..."
              className="flex-1"
            />

            <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto">
              <Filter className="h-4 w-4 text-slate-400 mr-1" />
              {['ALL', 'PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN', 'COMPLETED'].map((st) => (
                <button
                  key={st}
                  onClick={() => {
                    setStatusFilter(st);
                    setPage(1);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                    statusFilter === st
                      ? 'bg-slate-900 text-white dark:bg-main dark:text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#1a1a1a] dark:text-text dark:hover:bg-[#262626]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Alerts */}
      {actionError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 dark:border-red-500/25 dark:bg-red-500/15 dark:text-red-300">
          {actionError}
        </div>
      )}
      {actionSuccess && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-medium text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300">
          {actionSuccess}
        </div>
      )}

      {/* Proposals Table */}
      <Card className="shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/75 text-slate-600 font-semibold uppercase tracking-wider">
                <th className="px-4 py-3.5">Proposal Title</th>
                <th className="px-4 py-3.5">Student</th>
                <th className="px-4 py-3.5">Target Supervisor</th>
                <th className="px-4 py-3.5">Department</th>
                <th className="px-4 py-3.5">AI Compatibility</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Loading university proposals...
                  </td>
                </tr>
              ) : proposals.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No proposals match query filters.
                  </td>
                </tr>
              ) : (
                proposals.map((p) => {
                  const score = p.aiAnalysis?.matchingScore ?? 0;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-4 py-3.5 font-semibold text-slate-900 max-w-xs truncate">
                        {p.title}
                      </td>
                      <td className="px-4 py-3.5 text-slate-700">
                        <div>
                          {p.studentId?.firstName} {p.studentId?.lastName}
                        </div>
                        <div className="text-[11px] text-slate-400">{p.studentId?.identifier || p.studentId?.email}</div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-700">
                        <div>
                          {p.targetTeacherId?.firstName} {p.targetTeacherId?.lastName}
                        </div>
                        <div className="text-[11px] text-slate-400">{p.targetTeacherId?.email}</div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        {p.departmentId?.name || 'General CS'}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          variant={score >= 70 ? 'success' : score >= 45 ? 'info' : 'warning'}
                          className="font-bold text-[11px]"
                        >
                          {score}% Match
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {getStatusBadge(p.status)}
                          {(p.status === 'ACCEPTED' || p.status === 'COMPLETED') && p.workspaceId && (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                p.workspacePhase === 'FYP_2'
                                  ? 'bg-main/15 text-main'
                                  : 'bg-bg text-text border border-border'
                              }`}
                            >
                              {p.workspacePhase === 'FYP_2' ? 'FYP II' : 'FYP I'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedProposal(p)}
                            className="h-8 gap-1 text-slate-600 hover:text-slate-900"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Details
                          </Button>
                          {p.status === 'ACCEPTED' &&
                            p.workspaceId &&
                            p.workspacePhase !== 'FYP_2' && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setActionError(null);
                                  setUnlockTarget(p);
                                }}
                                className="h-8 gap-1 text-xs text-emerald-700 hover:bg-emerald-50 border-emerald-300 dark:text-emerald-400 dark:border-emerald-500/30 dark:hover:bg-emerald-500/15"
                              >
                                <Unlock className="h-3.5 w-3.5" />
                                Unlock FYP II
                              </Button>
                            )}
                          {p.status === 'ACCEPTED' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setSelectedProposal(p);
                                setCompleteModalOpen(true);
                              }}
                              className="h-8 text-xs text-sky-700 hover:bg-sky-50 border-sky-300 dark:text-blue-400 dark:border-blue-500/30 dark:hover:bg-blue-500/15"
                            >
                              Complete
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <PaginationBar
          variant="table"
          page={page}
          totalPages={totalPages}
          hideIfSinglePage={false}
          compactIcons
          summaryText={`Showing ${proposals.length} of ${total} records (Page ${page} of ${totalPages})`}
          onPageChange={setPage}
        />
      </Card>

      {/* DETAIL MODAL */}
      {selectedProposal && !completeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <BrainCircuit className="h-5 w-5 text-sky-600" />
                <h3 className="text-base font-bold text-slate-900">Proposal Audit Inspection</h3>
              </div>
              <button
                onClick={() => setSelectedProposal(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <span className="text-[10px] font-semibold text-slate-400 uppercase">Project Title</span>
              <h2 className="text-lg font-bold text-slate-900 mt-0.5">{selectedProposal.title}</h2>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div className="rounded-lg bg-slate-50 p-2.5">
                <span className="text-slate-400 block text-[10px]">Student</span>
                <span className="font-semibold text-slate-800">
                  {selectedProposal.studentId?.firstName} {selectedProposal.studentId?.lastName}
                </span>
              </div>
              <div className="rounded-lg bg-slate-50 p-2.5">
                <span className="text-slate-400 block text-[10px]">Supervisor</span>
                <span className="font-semibold text-slate-800">
                  {selectedProposal.targetTeacherId?.firstName} {selectedProposal.targetTeacherId?.lastName}
                </span>
              </div>
              <div className="rounded-lg bg-slate-50 p-2.5">
                <span className="text-slate-400 block text-[10px]">Department</span>
                <span className="font-semibold text-slate-800">
                  {selectedProposal.departmentId?.name || 'General CS'}
                </span>
              </div>
              <div className="rounded-lg bg-slate-50 p-2.5">
                <span className="text-slate-400 block text-[10px]">Status</span>
                <div className="mt-0.5">{getStatusBadge(selectedProposal.status)}</div>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <span className="font-semibold text-slate-700 uppercase tracking-wider text-[10px]">
                  Abstract
                </span>
                <p className="mt-1 text-slate-600 leading-relaxed">{selectedProposal.abstract}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                  <span className="font-semibold text-slate-700 uppercase tracking-wider text-[10px]">
                    Research Objectives
                  </span>
                  <p className="mt-1 text-slate-600 whitespace-pre-line leading-relaxed">
                    {selectedProposal.objectives}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                  <span className="font-semibold text-slate-700 uppercase tracking-wider text-[10px]">
                    Methodology
                  </span>
                  <p className="mt-1 text-slate-600 whitespace-pre-line leading-relaxed">
                    {selectedProposal.methodology}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button onClick={() => setSelectedProposal(null)} size="sm">
                Close Inspection
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* UNLOCK FYP II MODAL */}
      {unlockTarget && unlockTarget.workspaceId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-base font-bold text-heading flex items-center gap-2">
                <Unlock className="h-5 w-5 text-main" />
                Approve FYP I &amp; Unlock FYP II
              </h3>
              <button
                type="button"
                onClick={() => setUnlockTarget(null)}
                className="text-text hover:text-heading cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-text leading-relaxed">
              Approve FYP I (7th Semester) completion for &ldquo;
              <strong className="text-heading">{unlockTarget.title}</strong>&rdquo; and unlock{' '}
              <strong className="text-heading">FYP II (8th Semester)</strong> milestones?
            </p>

            <div className="rounded-lg border border-main/25 bg-main/10 p-3 text-heading space-y-1">
              <p className="font-semibold">What happens next:</p>
              <p className="text-text">
                Existing FYP I progress is preserved as read-only history, and students/supervisor gain access to official FYP II (8th Semester) deliverables.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setUnlockTarget(null)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={() => unlockFyp2Mutation.mutate(unlockTarget.workspaceId!)}
                disabled={unlockFyp2Mutation.isPending}
                className="text-xs bg-main hover:bg-main-hover text-white"
              >
                {unlockFyp2Mutation.isPending ? 'Unlocking...' : 'Approve & Unlock FYP II'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MARK COMPLETED MODAL */}
      {completeModalOpen && selectedProposal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FileCheck className="h-5 w-5 text-sky-600" />
                Complete FYP Project
              </h3>
              <button
                onClick={() => setCompleteModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-slate-600">
              Confirm marking proposal &ldquo;<strong>{selectedProposal.title}</strong>&rdquo; as{' '}
              <strong>COMPLETED</strong>?
            </p>

            <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-sky-900 dark:border-blue-500/25 dark:bg-blue-500/10 dark:text-blue-300 space-y-1">
              <p className="font-semibold">Capacity Release:</p>
              <p>
                This action records successful project conclusion and releases 1 supervision capacity slot back to supervisor{' '}
                {selectedProposal.targetTeacherId?.firstName} {selectedProposal.targetTeacherId?.lastName}.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCompleteModalOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={() => completeMutation.mutate(selectedProposal.id)}
                disabled={completeMutation.isPending}
                className="text-xs bg-main hover:bg-main-hover text-white"
              >
                {completeMutation.isPending ? 'Completing...' : 'Confirm Completion'}
              </Button>
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
};
