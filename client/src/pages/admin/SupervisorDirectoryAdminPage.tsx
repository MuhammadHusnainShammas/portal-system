import React, { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, Plus, Power, UserCheck } from 'lucide-react';
import { facultyService } from '../../services/facultyService.js';
import { organizationService } from '../../services/organizationService.js';
import { VerificationStatus } from '../../types/faculty.js';
import { DegreeLevel } from '../../types/organization.js';
import { Card, CardContent } from '../../components/ui/card.js';
import { Button } from '../../components/ui/button.js';
import { FeedbackBanner } from '../../components/shared/FeedbackBanner.js';
import { AdminFilterToolbar } from '../../components/admin/AdminFilterToolbar.js';
import { FormModal } from '../../components/shared/FormModal.js';
import { SearchInput } from '../../components/shared/SearchInput.js';
import { cn } from '../../utils/cn.js';

const ELIGIBLE_DEGREE_OPTIONS: DegreeLevel[] = ['BS', 'MS', 'PHD'];

const DISABLED_BTN_CLASSES =
  'disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700';

export const SupervisorDirectoryAdminPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  // Create Supervisor modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [facultySearch, setFacultySearch] = useState('');
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [slotCap, setSlotCap] = useState<number>(5);
  const [selectedDegrees, setSelectedDegrees] = useState<DegreeLevel[]>(['BS', 'MS']);
  const [isAvailableIntake, setIsAvailableIntake] = useState(true);
  const [isDirectoryVisible, setIsDirectoryVisible] = useState(true);
  const [modalError, setModalError] = useState<string | null>(null);

  const { data: deptData } = useQuery({
    queryKey: ['departments', { isActive: true }],
    queryFn: () => organizationService.getDepartments({ isActive: true, limit: 100 }),
  });

  const { data: supData, isLoading } = useQuery({
    queryKey: ['adminSupervisors', { deptFilter, searchTerm }],
    queryFn: () =>
      facultyService.listSupervisors({
        departmentId: deptFilter || undefined,
        search: searchTerm || undefined,
        limit: 50,
      }),
  });

  const { data: eligibleFaculty = [], isLoading: loadingEligible } = useQuery({
    queryKey: ['eligibleSupervisorFaculty'],
    queryFn: () => facultyService.getEligibleFacultyForSupervision(),
    enabled: createOpen,
  });

  const filteredEligibleFaculty = useMemo(() => {
    const q = facultySearch.trim().toLowerCase();
    if (!q) return eligibleFaculty;
    return eligibleFaculty.filter((f) => {
      const fullName = `${f.firstName} ${f.lastName}`.toLowerCase();
      return (
        fullName.includes(q) ||
        f.email.toLowerCase().includes(q) ||
        f.departmentName.toLowerCase().includes(q) ||
        f.departmentCode.toLowerCase().includes(q)
      );
    });
  }, [eligibleFaculty, facultySearch]);

  const invalidateSupervisorQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['adminSupervisors'] });
    queryClient.invalidateQueries({ queryKey: ['eligibleSupervisorFaculty'] });
    queryClient.invalidateQueries({ queryKey: ['studentTeachersDirectory'] });
    queryClient.invalidateQueries({ queryKey: ['wizardSupervisors'] });
  };

  const toggleVisibilityMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      return facultyService.adminVerifySupervisor(id, { isActive });
    },
    onSuccess: () => {
      setSuccessMessage('Supervisor directory visibility updated.');
      invalidateSupervisorQueries();
      window.setTimeout(() => setSuccessMessage(null), 3000);
    },
    onError: (err: any) => {
      setErrorMessage(err?.response?.data?.message || err.message || 'Action failed');
    },
  });

  const verifySupervisorMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: VerificationStatus }) => {
      return facultyService.adminVerifySupervisor(id, { supervisorStatus: status });
    },
    onSuccess: (_, variables) => {
      setSuccessMessage(
        variables.status === 'REJECTED'
          ? 'Supervisor status revoked. Faculty member returned to regular faculty list.'
          : 'Supervisor eligibility restored to VERIFIED.'
      );
      invalidateSupervisorQueries();
      window.setTimeout(() => setSuccessMessage(null), 3500);
    },
    onError: (err: any) => {
      setErrorMessage(err?.response?.data?.message || err.message || 'Action failed');
    },
  });

  const createSupervisorMutation = useMutation({
    mutationFn: () =>
      facultyService.adminCreateSupervisor({
        teacherId: selectedTeacherId,
        maximumSupervisionCapacity: slotCap,
        eligibleDegreeLevels: selectedDegrees,
        isAvailableForSupervision: isAvailableIntake,
        isActive: isDirectoryVisible,
      }),
    onSuccess: (created) => {
      const u = created.userId as any;
      const name = u ? `${u.firstName} ${u.lastName}` : 'Faculty member';
      setCreateOpen(false);
      setModalError(null);
      setSuccessMessage(`${name} has been designated as an active FYP supervisor.`);
      invalidateSupervisorQueries();
      window.setTimeout(() => setSuccessMessage(null), 4000);
    },
    onError: (err: any) => {
      setModalError(
        err?.response?.data?.message || err.message || 'Failed to add supervisor'
      );
    },
  });

  const openCreateModal = () => {
    setFacultySearch('');
    setSelectedTeacherId('');
    setSlotCap(5);
    setSelectedDegrees(['BS', 'MS']);
    setIsAvailableIntake(true);
    setIsDirectoryVisible(true);
    setModalError(null);
    setCreateOpen(true);
  };

  const toggleDegree = (deg: DegreeLevel) => {
    setSelectedDegrees((prev) =>
      prev.includes(deg) ? prev.filter((d) => d !== deg) : [...prev, deg]
    );
  };

  const supervisors = supData?.supervisors || [];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Link to="/admin/dashboard" className="text-text hover:text-heading">
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <h1 className="text-2xl font-black text-heading tracking-tight">
              Supervisor Directory Administration
            </h1>
          </div>
          <p className="text-xs text-text mt-1">
            Manage FYP supervisor intake capacities, designate supervising faculty, and control student directory exposure.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-main px-4 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-main-hover cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>+ Add Supervisor</span>
        </button>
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
        searchPlaceholder="Search by name, email, supervision areas, or research topics..."
        searchClassName="[&_input]:text-xs"
      >
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs text-heading md:w-auto"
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
      <Card className="border-border shadow-sm overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-bg border-b border-border text-text font-semibold uppercase tracking-wider text-[11px]">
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
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-text">
                      Loading supervisor directory...
                    </td>
                  </tr>
                ) : supervisors.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-text">
                      No supervisors designated yet. Click <strong className="text-heading">+ Add Supervisor</strong> to assign an approved faculty member.
                    </td>
                  </tr>
                ) : (
                  supervisors.map((sup) => {
                    const u = sup.userId as any;
                    const d = sup.departmentId as any;
                    const t = sup.teacherProfileId as any;
                    const isAvail = sup.isAvailableForSupervision;

                    return (
                      <tr key={sup.id || (sup as any)._id} className="hover:bg-bg/50 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-heading">
                          {u?.firstName} {u?.lastName}
                          <p className="text-[11px] text-text font-normal">
                            {t?.designation || 'Faculty'}
                            {u?.email ? ` • ${u.email}` : ''}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-text">
                          {d?.name} ({d?.code})
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                              isAvail
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25'
                                : 'bg-bg text-text border border-border'
                            }`}
                          >
                            {isAvail ? 'AVAILABLE' : 'CLOSED'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono">
                          <span className="font-bold text-heading">{sup.currentSupervisionLoad}</span> / {sup.maximumSupervisionCapacity}
                          <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold ml-1.5">
                            ({sup.availableSlots ?? Math.max(0, sup.maximumSupervisionCapacity - sup.currentSupervisionLoad)} slots)
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex flex-wrap gap-1">
                            {sup.eligibleDegreeLevels?.map((lvl) => (
                              <span
                                key={lvl}
                                className="text-[10px] bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/25 px-1.5 py-0.5 rounded font-mono font-semibold"
                              >
                                {lvl}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={toggleVisibilityMutation.isPending}
                            onClick={() =>
                              toggleVisibilityMutation.mutate({
                                id: sup.id || (sup as any)._id,
                                isActive: !sup.isActive,
                              })
                            }
                            className={`text-xs flex items-center gap-1.5 px-2 py-1 ${
                              sup.isActive
                                ? 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10'
                                : 'text-text hover:bg-bg'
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
                              disabled={verifySupervisorMutation.isPending}
                              onClick={() =>
                                verifySupervisorMutation.mutate({
                                  id: sup.id || (sup as any)._id,
                                  status: 'REJECTED',
                                })
                              }
                              className="text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                            >
                              Revoke
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={verifySupervisorMutation.isPending}
                              onClick={() =>
                                verifySupervisorMutation.mutate({
                                  id: sup.id || (sup as any)._id,
                                  status: 'VERIFIED',
                                })
                              }
                              className="text-xs text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-500/30 hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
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

      {/* Create Supervisor Modal */}
      {createOpen && (
        <FormModal
          isOpen={createOpen}
          onClose={() => !createSupervisorMutation.isPending && setCreateOpen(false)}
          title="Add FYP Supervisor"
          subtitle="Designate an approved faculty member as an active FYP supervisor."
          icon={
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-main/15 text-main">
              <UserCheck className="h-4 w-4" />
            </span>
          }
          maxWidthClass="max-w-lg"
        >
          <div className="space-y-4 text-xs">
            {/* 1. Select Faculty Member */}
            <div className="space-y-2">
              <label className="block font-semibold text-heading">
                Select Faculty Member <span className="text-danger">*</span>
              </label>

              <SearchInput
                value={facultySearch}
                onChange={setFacultySearch}
                placeholder="Search faculty by name, department, or email..."
              />

              {loadingEligible ? (
                <div className="h-28 animate-pulse rounded-xl border border-border bg-bg" />
              ) : filteredEligibleFaculty.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-bg/50 p-4 text-center text-text">
                  {eligibleFaculty.length === 0
                    ? 'All approved faculty members are already active supervisors.'
                    : 'No matching faculty found.'}
                </div>
              ) : (
                <div className="max-h-44 overflow-y-auto divide-y divide-border rounded-xl border border-border bg-card">
                  {filteredEligibleFaculty.map((fac) => {
                    const isSelected = selectedTeacherId === fac.teacherProfileId;
                    return (
                      <button
                        key={fac.teacherProfileId}
                        type="button"
                        onClick={() => setSelectedTeacherId(fac.teacherProfileId)}
                        className={cn(
                          'flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors cursor-pointer',
                          isSelected ? 'bg-main/10' : 'hover:bg-bg/60'
                        )}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-heading truncate">
                              {fac.firstName} {fac.lastName}
                            </span>
                            {fac.currentSupervisorStatus === 'REJECTED' && (
                              <span className="rounded-full bg-bg px-2 py-0.5 text-[10px] font-semibold text-text border border-border">
                                Revoked
                              </span>
                            )}
                          </div>
                          <p className="truncate text-[11px] text-text">
                            {fac.departmentName} ({fac.departmentCode}) &bull; {fac.email}
                          </p>
                        </div>

                        {isSelected && (
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-main text-white">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2. Slot Cap & Degrees */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="sup-slot-cap"
                  className="mb-1.5 block font-semibold text-heading"
                >
                  Max FYP Slot Cap <span className="text-danger">*</span>
                </label>
                <input
                  id="sup-slot-cap"
                  type="number"
                  min={1}
                  max={20}
                  value={slotCap}
                  onChange={(e) =>
                    setSlotCap(Math.min(20, Math.max(1, Number(e.target.value) || 1)))
                  }
                  className="h-9 w-full rounded-lg border border-border bg-bg px-3 text-xs font-semibold text-heading"
                />
              </div>

              <div>
                <span className="mb-1.5 block font-semibold text-heading">
                  Eligible Degrees <span className="text-danger">*</span>
                </span>
                <div className="flex flex-wrap gap-2 pt-0.5">
                  {ELIGIBLE_DEGREE_OPTIONS.map((deg) => {
                    const checked = selectedDegrees.includes(deg);
                    return (
                      <button
                        key={deg}
                        type="button"
                        onClick={() => toggleDegree(deg)}
                        className={cn(
                          'inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer',
                          checked
                            ? 'border-main bg-main text-white'
                            : 'border-border bg-bg text-text hover:text-heading'
                        )}
                      >
                        {checked && <Check className="h-3 w-3" />}
                        <span>{deg}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 3. Intake Status & Visibility */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="sup-intake-status"
                  className="mb-1.5 block font-semibold text-heading"
                >
                  Intake Status
                </label>
                <select
                  id="sup-intake-status"
                  value={isAvailableIntake ? 'AVAILABLE' : 'CLOSED'}
                  onChange={(e) => setIsAvailableIntake(e.target.value === 'AVAILABLE')}
                  className="h-9 w-full rounded-lg border border-border bg-bg px-3 text-xs font-semibold text-heading"
                >
                  <option value="AVAILABLE">AVAILABLE</option>
                  <option value="CLOSED">CLOSED</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="sup-visibility"
                  className="mb-1.5 block font-semibold text-heading"
                >
                  Directory Visibility
                </label>
                <select
                  id="sup-visibility"
                  value={isDirectoryVisible ? 'VISIBLE' : 'HIDDEN'}
                  onChange={(e) => setIsDirectoryVisible(e.target.value === 'VISIBLE')}
                  className="h-9 w-full rounded-lg border border-border bg-bg px-3 text-xs font-semibold text-heading"
                >
                  <option value="VISIBLE">Active (Visible)</option>
                  <option value="HIDDEN">Hidden</option>
                </select>
              </div>
            </div>

            {modalError && <p className="font-medium text-danger">{modalError}</p>}

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <button
                type="button"
                disabled={createSupervisorMutation.isPending}
                onClick={() => setCreateOpen(false)}
                className="h-9 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  !selectedTeacherId ||
                  selectedDegrees.length === 0 ||
                  createSupervisorMutation.isPending
                }
                onClick={() => {
                  setModalError(null);
                  createSupervisorMutation.mutate();
                }}
                className={cn(
                  'h-9 rounded-lg bg-main px-4 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer',
                  DISABLED_BTN_CLASSES
                )}
              >
                {createSupervisorMutation.isPending ? 'Creating...' : 'Create Supervisor'}
              </button>
            </div>
          </div>
        </FormModal>
      )}
    </div>
  );
};
