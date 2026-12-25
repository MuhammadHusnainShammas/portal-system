import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { facultyService } from '../../services/facultyService.js';
import { organizationService } from '../../services/organizationService.js';
import { VerificationStatus } from '../../types/faculty.js';
import { Card, CardContent } from '../../components/ui/card.js';
import { Button } from '../../components/ui/button.js';
import {
  ArrowLeft,
  Power,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { FeedbackBanner } from '../../components/shared/FeedbackBanner.js';
import { AdminFilterToolbar } from '../../components/admin/AdminFilterToolbar.js';

export const SupervisorDirectoryAdminPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  // Fetch departments
  const { data: deptData } = useQuery({
    queryKey: ['departments', { isActive: true }],
    queryFn: () => organizationService.getDepartments({ isActive: true, limit: 100 }),
  });

  // Fetch supervisors
  const { data: supData, isLoading } = useQuery({
    queryKey: ['adminSupervisors', { deptFilter, searchTerm }],
    queryFn: () =>
      facultyService.listSupervisors({
        departmentId: deptFilter || undefined,
        search: searchTerm || undefined,
        limit: 50,
      }),
  });

  const toggleVisibilityMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      return facultyService.adminVerifySupervisor(id, { isActive });
    },
    onSuccess: () => {
      setSuccessMessage('Supervisor directory visibility updated.');
      queryClient.invalidateQueries({ queryKey: ['adminSupervisors'] });
      setTimeout(() => setSuccessMessage(null), 3000);
    },
    onError: (err: any) => {
      setErrorMessage(err.message || 'Action failed');
    },
  });

  const verifySupervisorMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: VerificationStatus }) => {
      return facultyService.adminVerifySupervisor(id, { supervisorStatus: status });
    },
    onSuccess: (_, variables) => {
      setSuccessMessage(`Supervisor eligibility status updated to ${variables.status}.`);
      queryClient.invalidateQueries({ queryKey: ['adminSupervisors'] });
      setTimeout(() => setSuccessMessage(null), 3000);
    },
    onError: (err: any) => {
      setErrorMessage(err.message || 'Action failed');
    },
  });

  const supervisors = supData?.supervisors || [];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Link to="/admin/dashboard" className="text-slate-500 hover:text-slate-700">
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <h1 className="text-2xl font-black text-slate-800 tracking-tight">
              Supervisor Directory Administration
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Manage FYP supervisor intake capacities, verify supervising faculty, and control student directory exposure.
          </p>
        </div>
      </div>

      {successMessage && (
        <FeedbackBanner
          type="success"
          message={successMessage}
          onDismiss={() => setSuccessMessage(null)}
        />
      )}

      {errorMessage && (
        <FeedbackBanner
          type="error"
          message={errorMessage}
          onDismiss={() => setErrorMessage(null)}
        />
      )}

      {/* Filter Bar */}
      <AdminFilterToolbar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search by supervision areas or research topics..."
        searchClassName="[&_input]:text-xs"
      >
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs md:w-auto"
        >
          <option value="">All Departments</option>
          {deptData?.departments?.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} ({d.code})
            </option>
          ))}
        </select>
      </AdminFilterToolbar>

      {/* Table */}
      <Card className="border-slate-200 shadow-sm overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3 px-4">Supervisor</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Intake Status</th>
                  <th className="py-3 px-4">Student Load / Cap</th>
                  <th className="py-3 px-4">Eligible Degrees</th>
                  <th className="py-3 px-4">Directory Visibility</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      Loading supervisor directory...
                    </td>
                  </tr>
                ) : supervisors.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      No supervisors found.
                    </td>
                  </tr>
                ) : (
                  supervisors.map((sup) => {
                    const u = sup.userId as any;
                    const d = sup.departmentId as any;
                    const t = sup.teacherProfileId as any;
                    const isAvail = sup.isAvailableForSupervision;

                    return (
                      <tr key={sup.id || (sup as any)._id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-slate-900">
                          {u?.firstName} {u?.lastName}
                          <p className="text-[11px] text-slate-400 font-normal">{t?.designation || 'Faculty'}</p>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">
                          {d?.name} ({d?.code})
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                              isAvail
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25'
                                : 'bg-slate-100 text-slate-500 dark:bg-[#1a1a1a] dark:text-text dark:border dark:border-border'
                            }`}
                          >
                            {isAvail ? 'AVAILABLE' : 'CLOSED'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono">
                          <span className="font-bold text-slate-800">{sup.currentSupervisionLoad}</span> / {sup.maximumSupervisionCapacity}
                          <span className="text-[10px] text-emerald-600 font-semibold ml-1.5">
                            ({sup.availableSlots ?? Math.max(0, sup.maximumSupervisionCapacity - sup.currentSupervisionLoad)} slots)
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex flex-wrap gap-1">
                            {sup.eligibleDegreeLevels?.map((lvl) => (
                              <span key={lvl} className="text-[10px] bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/25 px-1.5 py-0.5 rounded font-mono font-semibold">
                                {lvl}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              toggleVisibilityMutation.mutate({
                                id: sup.id || (sup as any)._id,
                                isActive: !sup.isActive,
                              })
                            }
                            className={`text-xs flex items-center gap-1.5 px-2 py-1 ${
                              sup.isActive
                                ? 'text-emerald-700 hover:bg-emerald-50'
                                : 'text-slate-400 hover:bg-slate-100'
                            }`}
                          >
                            <Power className="h-3.5 w-3.5" />
                            {sup.isActive ? 'Active (Visible)' : 'Hidden'}
                          </Button>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {sup.supervisorStatus === 'VERIFIED' ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                verifySupervisorMutation.mutate({
                                  id: sup.id || (sup as any)._id,
                                  status: 'REJECTED',
                                })
                              }
                              className="text-xs text-rose-600 hover:bg-rose-50"
                            >
                              Revoke
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                verifySupervisorMutation.mutate({
                                  id: sup.id || (sup as any)._id,
                                  status: 'VERIFIED',
                                })
                              }
                              className="text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50"
                            >
                              Approve
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
