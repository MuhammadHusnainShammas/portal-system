import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  Building2,
  ChevronRight,
  Clock,
  GraduationCap,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { academicProgramService } from '../../services/academicProgramService.js';
import {
  CreateAcademicProgramPayload,
  IAcademicProgram,
} from '../../types/academicProgram.js';
import { Button } from '../../components/ui/button.js';
import { SearchInput } from '../../components/shared/SearchInput.js';
import { FeedbackBanner } from '../../components/shared/FeedbackBanner.js';
import { FormModal } from '../../components/shared/FormModal.js';
import {
  AcademicProgramFormModal,
  CANONICAL_FACULTIES,
} from '../../components/shared/AcademicProgramFormModal.js';
import {
  CountFilterTabItem,
  CountFilterTabs,
} from '../../components/student/CountFilterTabs.js';

type DirectoryTab = 'UNDERGRADUATE' | 'POSTGRADUATE' | 'UPCOMING';

export interface AcademicProgramsPageProps {
  isAdmin: boolean;
  rolePrefix: 'admin' | 'teacher' | 'student';
}

const getApiErrorMessage = (err: unknown, fallback: string): string => {
  if (typeof err === 'object' && err !== null) {
    const maybeErr = err as { response?: { data?: { message?: string } }; message?: string };
    return maybeErr.response?.data?.message || maybeErr.message || fallback;
  }
  return fallback;
};

export const AcademicProgramsPage: React.FC<AcademicProgramsPageProps> = ({
  isAdmin,
  rolePrefix,
}) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<DirectoryTab>('UNDERGRADUATE');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProgram, setEditingProgram] = useState<IAcademicProgram | null>(null);
  const [deletingProgram, setDeletingProgram] = useState<IAcademicProgram | null>(null);

  const { data: programs = [], isLoading } = useQuery({
    queryKey: ['academic-programs'],
    queryFn: () => academicProgramService.listPrograms(),
  });

  const saveProgramMutation = useMutation({
    mutationFn: (payload: CreateAcademicProgramPayload) => {
      if (editingProgram) {
        return academicProgramService.updateProgram(editingProgram.id, payload);
      }
      return academicProgramService.createProgram(payload);
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['academic-programs'] });
      setFeedback({
        type: 'success',
        message: `Program "${saved.name}" ${editingProgram ? 'updated' : 'created'} successfully.`,
      });
      setIsFormOpen(false);
      setEditingProgram(null);
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: getApiErrorMessage(err, 'Failed to save academic program.'),
      });
    },
  });

  const deleteProgramMutation = useMutation({
    mutationFn: (programId: string) => academicProgramService.deleteProgram(programId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['academic-programs'] });
      setFeedback({
        type: 'success',
        message: `Program "${deletingProgram?.name || 'selected program'}" deleted successfully.`,
      });
      setDeletingProgram(null);
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: getApiErrorMessage(err, 'Failed to delete academic program.'),
      });
    },
  });

  const tabs: ReadonlyArray<CountFilterTabItem<DirectoryTab>> = useMemo(() => {
    const ugCount = programs.filter(
      (p) => p.status === 'ACTIVE' && p.level === 'UNDERGRADUATE'
    ).length;
    const pgCount = programs.filter(
      (p) => p.status === 'ACTIVE' && p.level === 'POSTGRADUATE'
    ).length;
    const upcomingCount = programs.filter((p) => p.status === 'UPCOMING').length;

    return [
      { key: 'UNDERGRADUATE', label: 'Undergraduate', count: ugCount },
      { key: 'POSTGRADUATE', label: 'Postgraduate', count: pgCount },
      { key: 'UPCOMING', label: 'Upcoming', count: upcomingCount },
    ];
  }, [programs]);

  const filteredPrograms = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return programs.filter((program) => {
      if (activeTab === 'UNDERGRADUATE') {
        if (program.status !== 'ACTIVE' || program.level !== 'UNDERGRADUATE') return false;
      } else if (activeTab === 'POSTGRADUATE') {
        if (program.status !== 'ACTIVE' || program.level !== 'POSTGRADUATE') return false;
      } else if (program.status !== 'UPCOMING') {
        return false;
      }

      if (!needle) return true;
      return (
        program.name.toLowerCase().includes(needle) ||
        (program.code || '').toLowerCase().includes(needle) ||
        program.faculty.toLowerCase().includes(needle)
      );
    });
  }, [programs, activeTab, search]);

  const facultyGroups = useMemo(() => {
    const map = new Map<string, IAcademicProgram[]>();
    for (const program of filteredPrograms) {
      const groupName =
        activeTab === 'UPCOMING'
          ? program.faculty || 'Upcoming Degree Programs'
          : program.faculty || 'General';
      const list = map.get(groupName) ?? [];
      list.push(program);
      map.set(groupName, list);
    }

    const orderMap = new Map<string, number>(
      CANONICAL_FACULTIES.map((fac, idx) => [fac.toLowerCase(), idx])
    );

    return Array.from(map.entries())
      .map(([faculty, items]) => ({
        faculty,
        items: [...items].sort((a, b) => a.name.localeCompare(b.name)),
      }))
      .sort((a, b) => {
        const orderA = orderMap.get(a.faculty.toLowerCase()) ?? 999;
        const orderB = orderMap.get(b.faculty.toLowerCase()) ?? 999;
        if (orderA !== orderB) return orderA - orderB;
        return a.faculty.localeCompare(b.faculty);
      });
  }, [filteredPrograms, activeTab]);

  const openCreateModal = () => {
    setEditingProgram(null);
    setIsFormOpen(true);
  };

  const openEditModal = (e: React.MouseEvent, program: IAcademicProgram) => {
    e.stopPropagation();
    setEditingProgram(program);
    setIsFormOpen(true);
  };

  const openDeleteModal = (e: React.MouseEvent, program: IAcademicProgram) => {
    e.stopPropagation();
    setDeletingProgram(program);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-heading">Academic Programs</h1>
          <p className="mt-1 text-sm text-text">
            {isAdmin
              ? 'Manage university faculties, degree programs, and semester-wise schemes of studies.'
              : 'Browse degree programs across faculties and inspect complete semester-wise schemes of studies.'}
          </p>
        </div>

        {isAdmin && (
          <Button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            <span>Add Program</span>
          </Button>
        )}
      </div>

      {feedback && (
        <FeedbackBanner
          type={feedback.type}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Search & Level Tabs */}
      <div className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-xs dark:shadow-none">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search programs by name, code, or faculty (e.g. BS Computer Science, Computing)..."
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <CountFilterTabs tabs={tabs} activeKey={activeTab} onChange={setActiveTab} />
          <span className="text-xs font-medium text-text">
            Showing {filteredPrograms.length}{' '}
            {filteredPrograms.length === 1 ? 'program' : 'programs'}
          </span>
        </div>
      </div>

      {/* Directory Listing */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-card py-16 text-center">
          <RefreshCw className="mb-3 h-7 w-7 animate-spin text-main" />
          <p className="text-sm font-medium text-text">Loading academic programs...</p>
        </div>
      ) : facultyGroups.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-card px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:border dark:border-blue-500/20 dark:bg-blue-500/15 dark:text-blue-400">
            <GraduationCap className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-heading">No Programs Found</h3>
          <p className="mt-1 max-w-md text-xs text-text">
            {search.trim()
              ? `No ${activeTab.toLowerCase()} programs match "${search.trim()}". Try clearing the search or switching tabs.`
              : `No programs are currently listed under ${activeTab.toLowerCase()}.`}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {facultyGroups.map((group) => (
            <section
              key={group.faculty}
              className="overflow-hidden rounded-xl border border-border bg-card shadow-xs dark:shadow-none"
            >
              {/* Faculty Card Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-bg/60 px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:border dark:border-blue-500/20 dark:bg-blue-500/15 dark:text-blue-400">
                    <Building2 className="h-4 w-4" />
                  </div>
                  <h2 className="text-sm font-bold text-heading sm:text-base">{group.faculty}</h2>
                </div>
                <span className="rounded-full border border-border bg-card px-2.5 py-0.5 text-xs font-semibold text-text">
                  {group.items.length} {group.items.length === 1 ? 'Program' : 'Programs'}
                </span>
              </div>

              {/* Programs Grid / List */}
              <div className="grid grid-cols-1 divide-y divide-border md:grid-cols-2 md:divide-y-0">
                {group.items.map((program, idx) => {
                  const hasSubjects = (program.totalSubjects ?? 0) > 0;
                  return (
                    <div
                      key={program.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => navigate(`/${rolePrefix}/academic-programs/${program.id}`)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          navigate(`/${rolePrefix}/academic-programs/${program.id}`);
                        }
                      }}
                      className={`group flex cursor-pointer items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-bg/70 dark:hover:bg-[#171717] ${
                        idx >= 2 ? 'md:border-t md:border-border' : ''
                      } ${idx % 2 === 1 ? 'md:border-l md:border-border' : ''}`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-semibold text-heading transition-colors group-hover:text-main">
                            {program.name}
                          </span>
                          {program.code && (
                            <span className="rounded border border-border bg-bg px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-text">
                              {program.code}
                            </span>
                          )}
                          {program.status === 'UPCOMING' && (
                            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-700 dark:border dark:border-amber-500/20 dark:bg-amber-500/15 dark:text-amber-400">
                              Upcoming
                            </span>
                          )}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-text">
                          {activeTab === 'UPCOMING' && (
                            <span>
                              {program.level === 'UNDERGRADUATE' ? 'Undergraduate' : 'Postgraduate'}
                            </span>
                          )}
                          {hasSubjects ? (
                            <span className="inline-flex items-center gap-1">
                              <BookOpen className="h-3 w-3 text-main" />
                              {program.totalSubjects} Subjects • {program.totalCreditHours} Cr Hrs
                            </span>
                          ) : (
                            <span>Click to view scheme of studies</span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:border dark:border-blue-500/20 dark:bg-blue-500/15 dark:text-blue-400">
                          <Clock className="h-3 w-3" />
                          {program.totalSemesters}{' '}
                          {program.totalSemesters === 1 ? 'Semester' : 'Semesters'}
                        </span>

                        {isAdmin && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Edit ${program.name}`}
                              onClick={(e) => openEditModal(e, program)}
                              className="rounded-lg p-1.5 text-text transition-colors hover:bg-bg hover:text-main cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${program.name}`}
                              onClick={(e) => openDeleteModal(e, program)}
                              className="rounded-lg p-1.5 text-text transition-colors hover:bg-danger/10 hover:text-danger cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}

                        <ChevronRight className="h-4 w-4 text-text transition-transform group-hover:translate-x-0.5 group-hover:text-main" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Create / Edit Program Modal (Admin Only) */}
      {isAdmin && (
        <AcademicProgramFormModal
          isOpen={isFormOpen}
          initialProgram={editingProgram}
          isSubmitting={saveProgramMutation.isPending}
          onClose={() => {
            setIsFormOpen(false);
            setEditingProgram(null);
          }}
          onSubmit={(payload) => saveProgramMutation.mutate(payload)}
        />
      )}

      {/* Delete Program Confirmation Modal (Admin Only) */}
      {isAdmin && (
        <FormModal
          isOpen={Boolean(deletingProgram)}
          onClose={() => setDeletingProgram(null)}
          title="Delete Academic Program"
          subtitle="This action removes the program and all subjects in its scheme of studies."
          maxWidthClass="max-w-md"
        >
          <div className="space-y-4">
            <p className="text-sm text-text">
              Are you sure you want to delete{' '}
              <span className="font-semibold text-heading">{deletingProgram?.name}</span>? All
              semester subjects linked to this program will be permanently removed.
            </p>
            <div className="flex items-center justify-end gap-2.5 border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeletingProgram(null)}
                disabled={deleteProgramMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={deleteProgramMutation.isPending}
                onClick={() => deletingProgram && deleteProgramMutation.mutate(deletingProgram.id)}
              >
                {deleteProgramMutation.isPending ? 'Deleting...' : 'Delete Program'}
              </Button>
            </div>
          </div>
        </FormModal>
      )}
    </div>
  );
};
