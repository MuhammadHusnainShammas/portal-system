import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Edit3,
  GraduationCap,
  Search,
  Ticket,
  Users,
} from 'lucide-react';
import { adminStudentService } from '../../services/adminStudentService.js';
import { cn } from '../../utils/cn.js';

const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const AdminStudentsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState('');

  const { data: students = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['adminStudents'],
    queryFn: () => adminStudentService.listActiveStudents(),
  });

  const filteredStudents = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.rollNo.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q) ||
        s.program.toLowerCase().includes(q)
    );
  }, [students, searchInput]);

  const studentsWithOpenTickets = useMemo(
    () => students.filter((s) => s.hasOpenTicket).length,
    [students]
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-heading">
            <GraduationCap className="h-6 w-6 text-main" />
            <span>Students Directory</span>
          </h1>
          <p className="mt-1 text-sm text-text">
            Manage active student academic identities, roll numbers, departments, and open support indicators.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 font-semibold text-heading">
            <Users className="h-3.5 w-3.5 text-main" />
            <span>{students.length} Active Students</span>
          </span>
          {studentsWithOpenTickets > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-pending/30 bg-pending/10 px-3 py-1.5 font-semibold text-pending">
              <Ticket className="h-3.5 w-3.5" />
              <span>{studentsWithOpenTickets} With Open Tickets</span>
            </span>
          )}
        </div>
      </div>

      {/* Search Toolbar */}
      <div className="rounded-xl border-2 border-border bg-card p-4 shadow-xs">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search active students by name, roll number, email, department, or degree..."
            className="h-10 w-full rounded-lg border border-border bg-bg/40 pl-10 pr-3 text-xs text-heading"
          />
        </div>
      </div>

      {/* Students Table */}
      <div className="overflow-hidden rounded-xl border-2 border-border bg-card shadow-xs">
        {isLoading ? (
          <div className="space-y-2 p-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-12 animate-pulse rounded-lg bg-bg" />
            ))}
          </div>
        ) : isError ? (
          <div className="p-10 text-center space-y-3">
            <AlertCircle className="mx-auto h-8 w-8 text-danger" />
            <p className="text-sm font-bold text-heading">Unable to Load Active Students</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="h-9 rounded-lg bg-main px-4 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <GraduationCap className="mx-auto h-9 w-9 text-text/50" />
            <p className="text-sm font-bold text-heading">No Matching Active Students</p>
            <p className="text-xs text-text">
              {searchInput
                ? 'Try clearing or refining your search query.'
                : 'Approved active students will appear here.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-bg/60 text-[11px] font-bold uppercase tracking-wider text-text">
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Roll No</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Degree</th>
                  <th className="px-4 py-3">Semester</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Tickets</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredStudents.map((student) => (
                  <tr
                    key={student.id}
                    onClick={() => navigate(`/admin/students/${student.id}/edit`)}
                    className="transition-colors hover:bg-bg/40 cursor-pointer"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        {student.avatarUrl ? (
                          <img
                            src={student.avatarUrl}
                            alt={student.name}
                            className="h-9 w-9 shrink-0 rounded-full border border-border object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-main/15 text-xs font-bold text-main">
                            {getInitials(student.name)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-bold text-heading">{student.name}</p>
                          <p className="truncate text-[11px] text-text">{student.email}</p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3 font-mono font-semibold text-heading whitespace-nowrap">
                      {student.rollNo}
                    </td>

                    <td className="px-4 py-3 text-heading">{student.department || '—'}</td>

                    <td className="px-4 py-3 text-heading">{student.program || '—'}</td>

                    <td className="px-4 py-3 text-text whitespace-nowrap">
                      {student.semester || '—'}
                    </td>

                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full border border-success/30 bg-success/10 px-2.5 py-0.5 text-[10px] font-bold text-success">
                        {student.status}
                      </span>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      {student.hasOpenTicket ? (
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold',
                            'border-pending/30 bg-pending/15 text-pending'
                          )}
                        >
                          <Ticket className="h-3 w-3" />
                          <span>Open Ticket ({student.openTicketCount})</span>
                        </span>
                      ) : (
                        <span className="text-[11px] text-text">None</span>
                      )}
                    </td>

                    <td
                      className="px-4 py-3 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => navigate(`/admin/students/${student.id}/edit`)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-heading transition-colors hover:border-main hover:text-main cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
