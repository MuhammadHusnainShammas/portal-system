import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  BookOpen,
  Building2,
  Clock,
  GraduationCap,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { academicProgramService } from '../../services/academicProgramService.js';
import {
  CreateAcademicProgramPayload,
  CreateSchemeCoursePayload,
  ISchemeCourse,
} from '../../types/academicProgram.js';
import { Button } from '../../components/ui/button.js';
import { FeedbackBanner } from '../../components/shared/FeedbackBanner.js';
import { FormModal } from '../../components/shared/FormModal.js';
import { AcademicProgramFormModal } from '../../components/shared/AcademicProgramFormModal.js';

export interface SchemeOfStudiesPageProps {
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

export const SchemeOfStudiesPage: React.FC<SchemeOfStudiesPageProps> = ({
  isAdmin,
  rolePrefix,
}) => {
  const { id: programId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [isEditProgramOpen, setIsEditProgramOpen] = useState(false);

  // Subject Add / Edit Modal state
  const [isCourseModalOpen, setIsCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<ISchemeCourse | null>(null);
  const [courseSemester, setCourseSemester] = useState<number>(1);
  const [courseCode, setCourseCode] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [creditHours, setCreditHours] = useState<number>(3);

  // Delete Subject Confirmation state
  const [deletingCourse, setDeletingCourse] = useState<ISchemeCourse | null>(null);

  const {
    data: scheme,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['academic-program-scheme', programId],
    queryFn: () => academicProgramService.getProgramScheme(programId!),
    enabled: Boolean(programId),
  });

  const updateProgramMutation = useMutation({
    mutationFn: (payload: CreateAcademicProgramPayload) =>
      academicProgramService.updateProgram(programId!, payload),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['academic-program-scheme', programId] });
      queryClient.invalidateQueries({ queryKey: ['academic-programs'] });
      setFeedback({
        type: 'success',
        message: `Program "${updated.name}" updated successfully.`,
      });
      setIsEditProgramOpen(false);
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: getApiErrorMessage(err, 'Failed to update academic program.'),
      });
    },
  });

  const saveCourseMutation = useMutation({
    mutationFn: (payload: CreateSchemeCoursePayload) => {
      if (editingCourse) {
        return academicProgramService.updateCourse(programId!, editingCourse.id, payload);
      }
      return academicProgramService.addCourse(programId!, payload);
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['academic-program-scheme', programId] });
      queryClient.invalidateQueries({ queryKey: ['academic-programs'] });
      setFeedback({
        type: 'success',
        message: `Subject "${saved.courseCode} - ${saved.courseTitle}" ${
          editingCourse ? 'updated' : 'added to Semester ' + saved.semesterNumber
        }.`,
      });
      setIsCourseModalOpen(false);
      setEditingCourse(null);
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: getApiErrorMessage(err, 'Failed to save subject.'),
      });
    },
  });

  const deleteCourseMutation = useMutation({
    mutationFn: (courseId: string) => academicProgramService.deleteCourse(programId!, courseId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['academic-program-scheme', programId] });
      queryClient.invalidateQueries({ queryKey: ['academic-programs'] });
      setFeedback({
        type: 'success',
        message: `Removed "${deletingCourse?.courseCode || 'subject'}" from Semester ${
          deletingCourse?.semesterNumber ?? ''
        }.`,
      });
      setDeletingCourse(null);
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        message: getApiErrorMessage(err, 'Failed to remove subject.'),
      });
    },
  });

  const openAddSubjectModal = (semesterNumber: number) => {
    setEditingCourse(null);
    setCourseSemester(semesterNumber);
    setCourseCode('');
    setCourseTitle('');
    setCreditHours(3);
    setIsCourseModalOpen(true);
  };

  const openEditSubjectModal = (course: ISchemeCourse) => {
    setEditingCourse(course);
    setCourseSemester(course.semesterNumber);
    setCourseCode(course.courseCode);
    setCourseTitle(course.courseTitle);
    setCreditHours(course.creditHours);
    setIsCourseModalOpen(true);
  };

  const handleCourseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveCourseMutation.mutate({
      semesterNumber: Number(courseSemester),
      courseCode: courseCode.trim().toUpperCase(),
      courseTitle: courseTitle.trim(),
      creditHours: Number(creditHours),
    });
  };

  const backPath = `/${rolePrefix}/academic-programs`;

  if (isLoading) {
    return (
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-center rounded-xl border border-border bg-card py-20 text-center">
        <RefreshCw className="mb-3 h-8 w-8 animate-spin text-main" />
        <p className="text-sm font-medium text-text">Loading scheme of studies...</p>
      </div>
    );
  }

  if (isError || !scheme) {
    return (
      <div className="mx-auto max-w-6xl space-y-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate(backPath)}
          className="inline-flex items-center gap-2"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Academic Programs</span>
        </Button>

        <FeedbackBanner
          type="error"
          message={getApiErrorMessage(error, 'Unable to load the requested scheme of studies.')}
        />
      </div>
    );
  }

  const { program, semesters, overallCreditHours, totalSubjects } = scheme;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Top Breadcrumb & Admin Program Action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(backPath)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-text transition-colors hover:text-main cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Academic Programs</span>
        </button>

        {isAdmin && (
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsEditProgramOpen(true)}
            className="inline-flex items-center gap-2"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Edit Program</span>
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

      {/* Program Summary Card */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs dark:shadow-none">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-heading sm:text-2xl">
                {program.name}
              </h1>
              {program.code && (
                <span className="rounded-md border border-border bg-bg px-2 py-0.5 font-mono text-xs font-bold uppercase text-heading">
                  {program.code}
                </span>
              )}
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 dark:border dark:border-blue-500/20 dark:bg-blue-500/15 dark:text-blue-400">
                {program.level === 'UNDERGRADUATE' ? 'Undergraduate' : 'Postgraduate'}
              </span>
              {program.status === 'UPCOMING' && (
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:border dark:border-amber-500/20 dark:bg-amber-500/15 dark:text-amber-400">
                  Upcoming
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 text-sm text-text">
              <Building2 className="h-4 w-4 shrink-0 text-main" />
              <span>{program.faculty}</span>
            </div>
            {program.description && (
              <p className="max-w-2xl rounded-lg border border-border bg-bg/60 px-3 py-2 text-xs leading-relaxed text-text">
                {program.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-lg border border-border bg-bg px-3 py-2">
              <Clock className="h-4 w-4 text-main" />
              <div>
                <p className="text-[11px] font-medium text-text">Duration</p>
                <p className="text-xs font-bold text-heading">
                  {program.totalSemesters}{' '}
                  {program.totalSemesters === 1 ? 'Semester' : 'Semesters'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-border bg-bg px-3 py-2">
              <BookOpen className="h-4 w-4 text-main" />
              <div>
                <p className="text-[11px] font-medium text-text">Subjects</p>
                <p className="text-xs font-bold text-heading">{totalSubjects} Courses</p>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-border bg-bg px-3 py-2">
              <Layers className="h-4 w-4 text-main" />
              <div>
                <p className="text-[11px] font-medium text-text">Total Credit Hours</p>
                <p className="text-xs font-bold text-heading">{overallCreditHours} Cr Hrs</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2-Column Semester Prospectus Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {semesters.map((semester) => (
          <section
            key={semester.semesterNumber}
            className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs dark:shadow-none"
          >
            {/* Semester Card Header */}
            <div className="flex items-center justify-between gap-2 border-b border-border bg-bg/60 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-xs font-bold text-blue-700 dark:border dark:border-blue-500/20 dark:bg-blue-500/15 dark:text-blue-400">
                  {semester.semesterNumber}
                </span>
                <div>
                  <h2 className="text-sm font-bold text-heading">
                    Semester {semester.semesterNumber}
                  </h2>
                  <p className="text-[11px] text-text">
                    {semester.courses.length}{' '}
                    {semester.courses.length === 1 ? 'Course' : 'Courses'}
                  </p>
                </div>
              </div>

              {isAdmin && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => openAddSubjectModal(semester.semesterNumber)}
                  className="h-8 gap-1 px-2.5 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Subject</span>
                </Button>
              )}
            </div>

            {/* Courses Table */}
            <div className="flex-1 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-bg/30 text-[11px] font-semibold uppercase tracking-wider text-text">
                    <th className="px-4 py-2.5 whitespace-nowrap">Course Code</th>
                    <th className="px-4 py-2.5">Course Title</th>
                    <th className="px-4 py-2.5 text-right whitespace-nowrap">Cr Hrs</th>
                    {isAdmin && (
                      <th className="px-3 py-2.5 text-right whitespace-nowrap">Actions</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {semester.courses.length === 0 ? (
                    <tr>
                      <td
                        colSpan={isAdmin ? 4 : 3}
                        className="px-4 py-6 text-center text-xs text-text"
                      >
                        No subjects assigned to Semester {semester.semesterNumber} yet.
                      </td>
                    </tr>
                  ) : (
                    semester.courses.map((course) => (
                      <tr
                        key={course.id}
                        className="transition-colors hover:bg-bg/40 dark:hover:bg-[#171717]"
                      >
                        <td className="px-4 py-2.5 font-mono text-xs font-bold text-main whitespace-nowrap">
                          {course.courseCode}
                        </td>
                        <td className="px-4 py-2.5 text-xs font-medium text-heading sm:text-sm">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span>{course.courseTitle}</span>
                            {course.isCore && (
                              <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 dark:border dark:border-blue-500/20 dark:bg-blue-500/15 dark:text-blue-400">
                                Core
                              </span>
                            )}
                            {course.isThesisAlt && (
                              <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:border dark:border-amber-500/20 dark:bg-amber-500/15 dark:text-amber-400">
                                ★ Thesis Alt
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold text-heading whitespace-nowrap">
                          {course.creditHours}
                        </td>
                        {isAdmin && (
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                aria-label={`Edit ${course.courseCode}`}
                                onClick={() => openEditSubjectModal(course)}
                                className="rounded p-1 text-text transition-colors hover:bg-bg hover:text-main cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete ${course.courseCode}`}
                                onClick={() => setDeletingCourse(course)}
                                className="rounded p-1 text-text transition-colors hover:bg-danger/10 hover:text-danger cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Semester Footer Total */}
            <div className="flex items-center justify-between border-t border-border bg-bg/50 px-4 py-2.5 text-xs font-bold text-heading">
              <span>Total Credit Hours</span>
              <span className="rounded-md bg-card px-2 py-0.5 border border-border">
                {semester.totalCreditHours}
              </span>
            </div>
          </section>
        ))}
      </div>

      {/* Edit Program Modal (Admin Only) */}
      {isAdmin && (
        <AcademicProgramFormModal
          isOpen={isEditProgramOpen}
          initialProgram={program}
          isSubmitting={updateProgramMutation.isPending}
          onClose={() => setIsEditProgramOpen(false)}
          onSubmit={(payload) => updateProgramMutation.mutate(payload)}
        />
      )}

      {/* Add / Edit Subject Modal (Admin Only) */}
      {isAdmin && (
        <FormModal
          isOpen={isCourseModalOpen}
          onClose={() => {
            setIsCourseModalOpen(false);
            setEditingCourse(null);
          }}
          title={
            editingCourse
              ? `Edit Subject (${editingCourse.courseCode})`
              : `Add Subject to Semester ${courseSemester}`
          }
          subtitle={`Program: ${program.name}`}
          icon={
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:border dark:border-blue-500/20 dark:bg-blue-500/15 dark:text-blue-400">
              <GraduationCap className="h-5 w-5" />
            </div>
          }
        >
          <form onSubmit={handleCourseSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-heading">
                  Semester *
                </label>
                <select
                  value={courseSemester}
                  onChange={(e) => setCourseSemester(Number(e.target.value))}
                  className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-heading focus:border-main focus:outline-none"
                >
                  {Array.from({ length: program.totalSemesters }, (_, i) => i + 1).map((num) => (
                    <option key={num} value={num}>
                      Semester {num}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-heading">
                  Credit Hours *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  max={12}
                  step="0.5"
                  value={creditHours}
                  onChange={(e) => setCreditHours(Number(e.target.value))}
                  className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-heading focus:border-main focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-heading">
                Course Code *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={30}
                value={courseCode}
                onChange={(e) => setCourseCode(e.target.value.toUpperCase())}
                placeholder="e.g. CS1134"
                className="h-10 w-full rounded-lg border border-border bg-card px-3 font-mono text-sm uppercase text-heading placeholder:text-text focus:border-main focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-heading">
                Course Title *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={200}
                value={courseTitle}
                onChange={(e) => setCourseTitle(e.target.value)}
                placeholder="e.g. Programming Fundamentals"
                className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-heading placeholder:text-text focus:border-main focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsCourseModalOpen(false);
                  setEditingCourse(null);
                }}
                disabled={saveCourseMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  saveCourseMutation.isPending ||
                  courseCode.trim().length < 2 ||
                  courseTitle.trim().length < 2
                }
              >
                {saveCourseMutation.isPending
                  ? 'Saving...'
                  : editingCourse
                  ? 'Save Subject'
                  : 'Add Subject'}
              </Button>
            </div>
          </form>
        </FormModal>
      )}

      {/* Delete Subject Confirmation Modal (Admin Only) */}
      {isAdmin && (
        <FormModal
          isOpen={Boolean(deletingCourse)}
          onClose={() => setDeletingCourse(null)}
          title="Remove Subject"
          subtitle={`Semester ${deletingCourse?.semesterNumber ?? ''} • ${program.name}`}
          maxWidthClass="max-w-md"
        >
          <div className="space-y-4">
            <p className="text-sm text-text">
              Remove{' '}
              <span className="font-semibold text-heading">
                {deletingCourse?.courseCode} — {deletingCourse?.courseTitle}
              </span>{' '}
              from this semester&apos;s scheme of studies?
            </p>
            <div className="flex items-center justify-end gap-2.5 border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeletingCourse(null)}
                disabled={deleteCourseMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={deleteCourseMutation.isPending}
                onClick={() =>
                  deletingCourse && deleteCourseMutation.mutate(deletingCourse.id)
                }
              >
                {deleteCourseMutation.isPending ? 'Removing...' : 'Remove Subject'}
              </Button>
            </div>
          </div>
        </FormModal>
      )}
    </div>
  );
};
