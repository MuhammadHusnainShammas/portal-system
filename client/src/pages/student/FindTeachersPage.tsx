import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  Send,
  Users,
} from 'lucide-react';
import { facultyService } from '../../services/facultyService.js';
import { organizationService } from '../../services/organizationService.js';
import { SupervisorProfile } from '../../types/faculty.js';
import { cn } from '../../utils/cn.js';

type AvailabilityFilter = '' | 'AVAILABLE' | 'LIMITED' | 'FULL';

const PAGE_LIMIT = 9;

const getTeacherInitials = (firstName?: string, lastName?: string): string => {
  const f = (firstName || '').trim()[0] || '';
  const l = (lastName || '').trim()[0] || '';
  return (f + l).toUpperCase() || 'TR';
};

const getResearchTags = (sup: SupervisorProfile): string[] => {
  const rawTags = [
    ...(sup.supervisionAreas || []),
    ...(sup.expertise?.map((e) => e.expertiseName) || []),
    ...(sup.preferredResearchTopics || []),
  ]
    .map((item) => item.trim())
    .filter(Boolean);

  return Array.from(new Set(rawTags)).slice(0, 3);
};

interface TeacherAvatarProps {
  src?: string;
  name: string;
  initials: string;
}

const TeacherAvatar: React.FC<TeacherAvatarProps> = ({ src, name, initials }) => {
  const [hasError, setHasError] = useState(false);

  if (src && !hasError) {
    return (
      <img
        src={src}
        alt={name}
        onError={() => setHasError(true)}
        className="h-14 w-14 shrink-0 rounded-full border border-border object-cover"
      />
    );
  }

  return (
    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-border bg-bg text-base font-bold text-heading">
      {initials}
    </div>
  );
};

export const FindTeachersPage: React.FC = () => {
  const navigate = useNavigate();

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [specializationFilter, setSpecializationFilter] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState<AvailabilityFilter>('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const { data: deptData } = useQuery({
    queryKey: ['departments', { isActive: true }],
    queryFn: () => organizationService.getDepartments({ isActive: true, limit: 100 }),
  });

  const { data: expertiseItems = [] } = useQuery({
    queryKey: ['allExpertiseDomains'],
    queryFn: () => facultyService.listExpertise(),
  });

  const {
    data: supData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: [
      'studentTeachersDirectory',
      {
        departmentFilter,
        specializationFilter,
        availabilityFilter,
        debouncedSearch,
        page,
      },
    ],
    queryFn: () =>
      facultyService.listSupervisors({
        departmentId: departmentFilter || undefined,
        specialization: specializationFilter || undefined,
        availability: availabilityFilter || undefined,
        search: debouncedSearch || undefined,
        page,
        limit: PAGE_LIMIT,
      }),
  });

  const supervisors = supData?.supervisors || [];
  const meta = supData?.meta || { page: 1, limit: PAGE_LIMIT, total: 0, totalPages: 1 };

  const specializationOptions = useMemo(() => {
    const set = new Set<string>();
    expertiseItems.forEach((item) => {
      if (item.expertiseName) set.add(item.expertiseName.trim());
      if (item.category) set.add(item.category.trim());
    });
    supervisors.forEach((sup) => {
      (sup.supervisionAreas || []).forEach((area) => set.add(area.trim()));
    });
    return Array.from(set).filter(Boolean).sort((a, b) => a.localeCompare(b));
  }, [expertiseItems, supervisors]);

  const hasActiveFilters = Boolean(
    debouncedSearch || departmentFilter || specializationFilter || availabilityFilter
  );

  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setDepartmentFilter('');
    setSpecializationFilter('');
    setAvailabilityFilter('');
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Top White Search & Filter Bar */}
      <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by teacher name, email, or research interest..."
              className="h-10 w-full rounded-lg border border-border bg-card pl-10 pr-3 text-sm text-heading placeholder:text-text"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={departmentFilter}
              onChange={(e) => {
                setDepartmentFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by Department"
              className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-heading"
            >
              <option value="">All Departments</option>
              {(deptData?.departments || []).map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={specializationFilter}
              onChange={(e) => {
                setSpecializationFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by Specialization or Domain"
              className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-heading"
            >
              <option value="">All Domains</option>
              {specializationOptions.map((domain) => (
                <option key={domain} value={domain}>
                  {domain}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={availabilityFilter}
              onChange={(e) => {
                setAvailabilityFilter(e.target.value as AvailabilityFilter);
                setPage(1);
              }}
              aria-label="Filter by Availability"
              className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-heading"
            >
              <option value="">All Availability</option>
              <option value="AVAILABLE">Available</option>
              <option value="LIMITED">Limited Slots</option>
              <option value="FULL">Slots Full</option>
            </select>
          </div>
        </div>
      </div>

      {/* Loading State */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-72 animate-pulse rounded-xl border border-border bg-card p-6"
            >
              <div className="flex items-center gap-3.5">
                <div className="h-14 w-14 rounded-full bg-bg" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-3/4 rounded bg-bg" />
                  <div className="h-3 w-1/2 rounded bg-bg" />
                </div>
              </div>
              <div className="mt-5 h-6 w-36 rounded-full bg-bg" />
              <div className="mt-4 flex gap-2">
                <div className="h-6 w-20 rounded-full bg-bg" />
                <div className="h-6 w-24 rounded-full bg-bg" />
              </div>
              <div className="mt-6 h-2 w-full rounded-full bg-bg" />
              <div className="mt-6 grid grid-cols-2 gap-3">
                <div className="h-9 rounded-lg bg-bg" />
                <div className="h-9 rounded-lg bg-bg" />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        /* Error State */
        <div className="rounded-xl border border-danger/30 bg-card p-10 text-center">
          <AlertCircle className="mx-auto mb-3 h-10 w-10 text-danger" />
          <h2 className="text-lg font-semibold text-heading">
            Unable to Load Supervisors
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-text">
            {(error as any)?.response?.data?.message ||
              (error as Error)?.message ||
              'An unexpected error occurred while fetching faculty supervisors.'}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-main px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-main-hover cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            Try Again
          </button>
        </div>
      ) : supervisors.length === 0 ? (
        /* Empty State */
        <div className="rounded-xl border border-border bg-card p-12 text-center">
          <Users className="mx-auto mb-3 h-11 w-11 text-text/50" />
          <h2 className="text-lg font-semibold text-heading">
            No Matching Supervisors Found
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-text">
            {hasActiveFilters
              ? 'No faculty members match your current search or filter criteria. Try broadening your filters.'
              : 'No active verified supervisors are currently listed in your university directory.'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-5 inline-flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-heading transition-colors hover:bg-bg cursor-pointer"
            >
              Reset All Filters
            </button>
          )}
        </div>
      ) : (
        /* 3-Column Responsive Grid of Teacher Cards */
        <>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {supervisors.map((sup) => {
              const firstName = sup.userId?.firstName || '';
              const lastName = sup.userId?.lastName || '';
              const fullName = `${firstName} ${lastName}`.trim() || 'Faculty Member';
              const initials = getTeacherInitials(firstName, lastName);
              const designation = sup.teacherProfileId?.designation || 'Faculty Supervisor';
              const departmentName = sup.departmentId?.name || 'Academic Department';

              const maxCapacity = sup.maximumSupervisionCapacity ?? 5;
              const currentLoad = sup.currentSupervisionLoad || 0;
              const remainingSlots =
                sup.availableSlots !== undefined
                  ? sup.availableSlots
                  : sup.isAvailableForSupervision
                    ? Math.max(0, maxCapacity - currentLoad)
                    : 0;

              const isFull = !sup.isAvailableForSupervision || remainingSlots <= 0;
              const isLimited = !isFull && remainingSlots <= 2;

              const progressPercent =
                maxCapacity > 0
                  ? Math.min(100, Math.max(0, Math.round((currentLoad / maxCapacity) * 100)))
                  : 100;

              const tags = getResearchTags(sup);
              const teacherUserId = sup.userId?.id || sup.userId?._id;
              const profileRouteId = sup.id || sup._id || teacherUserId;

              const statusStyles = isFull
                ? {
                    pill: 'bg-danger/10 text-danger',
                    dot: 'bg-danger',
                    bar: 'bg-danger',
                    text: `Full · 0/${maxCapacity} Slots`,
                  }
                : isLimited
                  ? {
                      pill: 'bg-pending/10 text-pending',
                      dot: 'bg-pending',
                      bar: 'bg-pending',
                      text: `Limited · ${remainingSlots}/${maxCapacity} Slots`,
                    }
                  : {
                      pill: 'bg-success/10 text-success',
                      dot: 'bg-success',
                      bar: 'bg-success',
                      text: `Available · ${remainingSlots}/${maxCapacity} Slots`,
                    };

              return (
                <div
                  key={profileRouteId}
                  className="flex flex-col justify-between rounded-xl border border-border bg-card p-5 shadow-xs transition-shadow hover:shadow-md"
                >
                  <div>
                    {/* Top Row: Round Avatar + Name, Designation, Department */}
                    <div className="flex items-start gap-3.5">
                      <TeacherAvatar
                        src={sup.teacherProfileId?.profilePhoto}
                        name={fullName}
                        initials={initials}
                      />
                      <div className="min-w-0 flex-1">
                        <h2 className="truncate text-base font-bold text-heading">
                          {fullName}
                        </h2>
                        <p className="truncate text-sm font-medium text-main">
                          {designation}
                        </p>
                        <p className="truncate text-xs text-text">
                          {departmentName}
                        </p>
                      </div>
                    </div>

                    {/* Status Pill Badge */}
                    <div className="mt-4">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold',
                          statusStyles.pill
                        )}
                      >
                        <span className={cn('h-1.5 w-1.5 rounded-full', statusStyles.dot)} />
                        {statusStyles.text}
                      </span>
                    </div>

                    {/* Up to 3 Rounded-Full Light-Gray Pill Tags */}
                    {tags.length > 0 && (
                      <div className="mt-3.5 flex flex-wrap gap-1.5">
                        {tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-bg px-2.5 py-1 text-xs font-medium text-heading/80"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Slot Progress Bar + Micro Stats */}
                    <div className="mt-4 space-y-1.5">
                      <div className="h-2 w-full overflow-hidden rounded-full bg-bg">
                        <div
                          className={cn(
                            'h-full rounded-full transition-all duration-300',
                            statusStyles.bar
                          )}
                          style={{ width: `${isFull ? 100 : progressPercent}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-xs text-text">
                        <span>
                          {currentLoad} of {maxCapacity} FYP slots taken
                        </span>
                        {typeof sup.supervisedCount === 'number' && (
                          <span>{sup.supervisedCount} FYPs supervised</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Bottom Action Row: 2 Equal Side-by-Side Buttons */}
                  <div className="mt-5 grid grid-cols-2 gap-3 pt-1">
                    <Link
                      to={`/student/teachers/${profileRouteId}`}
                      className="inline-flex h-9 items-center justify-center rounded-lg border border-border bg-card px-3 text-xs font-semibold text-heading transition-colors hover:bg-bg"
                    >
                      View Profile
                    </Link>

                    <button
                      type="button"
                      disabled={isFull || !teacherUserId}
                      onClick={() =>
                        navigate('/student/proposals/new', {
                          state: { supervisorId: teacherUserId },
                        })
                      }
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-main px-3 text-xs font-semibold text-white transition-colors hover:bg-main-hover disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Request Supervision</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {meta.totalPages > 1 && (
            <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-border bg-card px-5 py-3.5 sm:flex-row">
              <p className="text-xs text-text">
                Showing page <span className="font-semibold text-heading">{meta.page}</span> of{' '}
                <span className="font-semibold text-heading">{meta.totalPages}</span> ({meta.total}{' '}
                teachers)
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-3 text-xs font-medium text-heading transition-colors hover:bg-bg disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= meta.totalPages}
                  onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-3 text-xs font-medium text-heading transition-colors hover:bg-bg disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
