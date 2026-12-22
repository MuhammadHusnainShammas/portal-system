import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  LifeBuoy,
  Save,
  Ticket,
  User as UserIcon,
} from 'lucide-react';
import { adminStudentService } from '../../services/adminStudentService.js';
import { organizationService } from '../../services/organizationService.js';
import { cn } from '../../utils/cn.js';

const ROLL_NO_REGEX = /^\d{4}-[A-Za-z]{2,10}-\d{5}$/;
const STANDARD_DEGREE_OPTIONS = ['Bachelors', 'Masters', 'MPhil', 'PhD', 'Associate'];

const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const AdminEditStudentPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const { data: student, isLoading, isError } = useQuery({
    queryKey: ['adminStudent', id],
    queryFn: () => adminStudentService.getStudentById(id!),
    enabled: Boolean(id),
  });

  const { data: deptData } = useQuery({
    queryKey: ['activeDepartmentsForAdminEdit'],
    queryFn: () => organizationService.getDepartments({ isActive: true, limit: 100 }),
  });

  const { data: progData } = useQuery({
    queryKey: ['activeProgramsForAdminEdit'],
    queryFn: () => organizationService.getPrograms({ isActive: true, limit: 100 }),
  });

  const departments = deptData?.departments || [];
  const programOptions = useMemo(() => {
    const adminNames = (progData?.programs || []).map((p) => p.name).filter(Boolean);
    return Array.from(new Set([...STANDARD_DEGREE_OPTIONS, ...adminNames]));
  }, [progData]);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [rollNo, setRollNo] = useState('');
  const [departmentName, setDepartmentName] = useState('');
  const [programName, setProgramName] = useState('');
  const [semesterNumber, setSemesterNumber] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  useEffect(() => {
    if (student) {
      setFirstName(student.firstName || '');
      setLastName(student.lastName || '');
      setRollNo(student.rollNo && student.rollNo !== 'Not Assigned' ? student.rollNo : '');
      setDepartmentName(student.department || '');
      setProgramName(student.program || '');
      const semMatch = (student.semester || '').match(/\d+/);
      setSemesterNumber(semMatch ? semMatch[0] : '');
    }
  }, [student]);

  const normalizedRollPreview = rollNo.trim().replace(
    /^(\d{4})-([A-Za-z]{2,10})-(\d{5})$/,
    (_, y, d, n) => `${y}-${d.toUpperCase()}-${n}`
  );
  const isRollValid = !rollNo.trim() || ROLL_NO_REGEX.test(rollNo.trim());

  const saveMutation = useMutation({
    mutationFn: () =>
      adminStudentService.updateStudentLockedFields(id!, {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        rollNo: normalizedRollPreview,
        departmentName: departmentName.trim(),
        programName: programName.trim(),
        semesterLabel: semesterNumber.trim(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminStudent', id] });
      queryClient.invalidateQueries({ queryKey: ['adminStudents'] });
      queryClient.invalidateQueries({ queryKey: ['adminSupportTickets'] });
      queryClient.invalidateQueries({ queryKey: ['studentProfile', id] });
      setFeedback({ type: 'success', message: 'Student record updated successfully!' });
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.message || err?.message || 'Failed to update student record.',
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (firstName.trim().length < 2 || lastName.trim().length < 2) {
      setFeedback({ type: 'error', message: 'First and last name must be at least 2 characters.' });
      return;
    }
    if (!ROLL_NO_REGEX.test(rollNo.trim())) {
      setFeedback({
        type: 'error',
        message: 'Roll number must follow YYYY-DEPT-NNNNN format (e.g., 2022-CS-27194).',
      });
      return;
    }
    if (semesterNumber.trim()) {
      const semNum = Number(semesterNumber);
      if (!Number.isInteger(semNum) || semNum < 1 || semNum > 12) {
        setFeedback({ type: 'error', message: 'Semester must be a whole number from 1 to 12.' });
        return;
      }
    }

    saveMutation.mutate();
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="h-5 w-48 animate-pulse rounded bg-bg" />
        <div className="h-80 animate-pulse rounded-xl border-2 border-border bg-card" />
      </div>
    );
  }

  if (isError || !student) {
    return (
      <div className="mx-auto max-w-3xl rounded-xl border border-danger/30 bg-card p-10 text-center space-y-3">
        <AlertCircle className="mx-auto h-9 w-9 text-danger" />
        <h2 className="text-base font-bold text-heading">Student Not Found</h2>
        <div className="flex justify-center gap-3">
          <Link
            to="/admin/students"
            className="inline-flex h-9 items-center rounded-lg bg-main px-4 text-xs font-semibold text-white"
          >
            Back to Students
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-12">
      {/* Navigation Links */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/admin/students"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-text transition-colors hover:text-heading"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Students</span>
        </Link>

        <Link
          to="/admin/support-tickets"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-main hover:underline"
        >
          <LifeBuoy className="h-3.5 w-3.5" />
          <span>View Support Tickets</span>
        </Link>
      </div>

      {/* Student Header Card */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border-2 border-border bg-card p-5 shadow-xs sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          {student.avatarUrl ? (
            <img
              src={student.avatarUrl}
              alt={student.name}
              className="h-14 w-14 shrink-0 rounded-full border border-border object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-main/15 text-base font-bold text-main">
              {getInitials(student.name)}
            </div>
          )}
          <div>
            <h1 className="text-lg font-bold text-heading">{student.name}</h1>
            <p className="text-xs text-text">{student.email}</p>
          </div>
        </div>

        {student.hasOpenTicket && (
          <Link
            to="/admin/support-tickets"
            className="inline-flex items-center gap-1.5 rounded-full border border-pending/30 bg-pending/15 px-3 py-1 text-xs font-bold text-pending self-start sm:self-center"
          >
            <Ticket className="h-3.5 w-3.5" />
            <span>Open Ticket ({student.openTicketCount})</span>
          </Link>
        )}
      </div>

      {/* Admin Edit Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border-2 border-border bg-card p-6 shadow-xs space-y-5"
      >
        <div className="flex items-center gap-2 border-b border-border pb-3">
          <UserIcon className="h-4 w-4 text-main" />
          <div>
            <h2 className="text-base font-bold text-heading">Edit Official Academic Record</h2>
            <p className="text-xs text-text">
              Update locked student identity details on behalf of the student.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-heading">First Name *</label>
            <input
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="h-10 w-full rounded-lg border border-border px-3 text-xs text-heading"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-heading">Last Name *</label>
            <input
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="h-10 w-full rounded-lg border border-border px-3 text-xs text-heading"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-heading">
              Roll Number * <span className="font-normal text-text">(YYYY-DEPT-NNNNN)</span>
            </label>
            <input
              type="text"
              value={rollNo}
              onChange={(e) => setRollNo(e.target.value)}
              placeholder="2022-CS-27194"
              className={cn(
                'h-10 w-full rounded-lg border px-3 font-mono text-xs text-heading',
                !isRollValid ? 'border-danger' : 'border-border'
              )}
            />
            {!isRollValid ? (
              <p className="mt-1 text-[11px] font-medium text-danger">
                Use format YYYY-DEPT-NNNNN (e.g., 2022-CS-27194).
              </p>
            ) : (
              <p className="mt-1 text-[11px] text-text">Final 5 digits must be unique.</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-heading">
              Current Semester
            </label>
            <input
              type="number"
              min={1}
              max={12}
              step={1}
              value={semesterNumber}
              onChange={(e) => setSemesterNumber(e.target.value)}
              placeholder="7"
              className="h-10 w-full rounded-lg border border-border px-3 text-xs text-heading"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-heading">Department</label>
            <select
              value={departmentName}
              onChange={(e) => setDepartmentName(e.target.value)}
              className="h-10 w-full rounded-lg border border-border bg-card px-3 text-xs text-heading"
            >
              <option value="">Select department</option>
              {departmentName && !departments.some((d) => d.name === departmentName) && (
                <option value={departmentName}>{departmentName}</option>
              )}
              {departments.map((dept) => (
                <option key={dept.id} value={dept.name}>
                  {dept.name} ({dept.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-heading">
              Program / Degree
            </label>
            <select
              value={programName}
              onChange={(e) => setProgramName(e.target.value)}
              className="h-10 w-full rounded-lg border border-border bg-card px-3 text-xs text-heading"
            >
              <option value="">Select degree / program</option>
              {programName && !programOptions.includes(programName) && (
                <option value={programName}>{programName}</option>
              )}
              {programOptions.map((prog) => (
                <option key={prog} value={prog}>
                  {prog}
                </option>
              ))}
            </select>
          </div>
        </div>

        {feedback && (
          <div
            className={cn(
              'flex items-center gap-2 rounded-lg border p-3 text-xs font-medium',
              feedback.type === 'success'
                ? 'border-success/30 bg-success/10 text-success'
                : 'border-danger/30 bg-danger/10 text-danger'
            )}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        <div className="flex justify-end gap-2.5 border-t border-border pt-4">
          <Link
            to="/admin/students"
            className="inline-flex h-10 items-center rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg"
          >
            Back
          </Link>
          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-main px-5 text-xs font-semibold text-white transition-colors hover:bg-main-hover disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saveMutation.isPending ? 'Saving...' : 'Save Student Changes'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
