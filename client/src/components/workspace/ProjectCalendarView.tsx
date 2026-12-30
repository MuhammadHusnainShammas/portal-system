import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Kanban,
  Pencil,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  IBoardTaskItem,
  IProjectMilestoneItem,
  WorkspaceUserRef,
} from '../../types/workspace.js';
import { cn } from '../../utils/cn.js';

export type CalendarItemStatus = 'COMPLETED' | 'PENDING' | 'OVERDUE';

export interface CalendarPlotItem {
  id: string;
  type: 'MILESTONE' | 'TASK';
  title: string;
  description?: string;
  dueDate: string;
  dateKey: string;
  status: CalendarItemStatus;
  rawStatusLabel: string;
  priority?: string;
  assignee?: WorkspaceUserRef;
  milestoneRef?: IProjectMilestoneItem;
  taskRef?: IBoardTaskItem;
}

interface ProjectCalendarViewProps {
  milestones: IProjectMilestoneItem[];
  tasks: IBoardTaskItem[];
  readOnly?: boolean;
  milestonesReadOnly?: boolean;
  isTogglingMilestone?: boolean;
  onToggleMilestone: (milestoneId: string, nextCompleted: boolean) => void;
  onEditTask: (task: IBoardTaskItem) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const toLocalDateKey = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const formatDateFull = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

const STATUS_META: Record<
  CalendarItemStatus,
  { label: string; dotClass: string; chipClass: string; badgeClass: string }
> = {
  COMPLETED: {
    label: 'Completed',
    dotClass: 'bg-success',
    chipClass: 'border-success/30 bg-success/10 text-success hover:bg-success/15',
    badgeClass: 'bg-success/10 text-success',
  },
  PENDING: {
    label: 'Pending',
    dotClass: 'bg-pending',
    chipClass: 'border-pending/30 bg-pending/10 text-pending hover:bg-pending/15',
    badgeClass: 'bg-pending/10 text-pending',
  },
  OVERDUE: {
    label: 'Overdue',
    dotClass: 'bg-danger',
    chipClass: 'border-danger/30 bg-danger/10 text-danger hover:bg-danger/15',
    badgeClass: 'bg-danger/10 text-danger',
  },
};

export const ProjectCalendarView: React.FC<ProjectCalendarViewProps> = ({
  milestones,
  tasks,
  readOnly = false,
  milestonesReadOnly = false,
  isTogglingMilestone = false,
  onToggleMilestone,
  onEditTask,
}) => {
  const [cursorDate, setCursorDate] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [activeDetail, setActiveDetail] = useState<CalendarPlotItem | null>(null);
  const [selectedDayModal, setSelectedDayModal] = useState<{
    dateKey: string;
    items: CalendarPlotItem[];
  } | null>(null);

  const calendarItems = useMemo(() => {
    const nowMs = Date.now();
    const list: CalendarPlotItem[] = [];

    milestones.forEach((ms) => {
      if (!ms.dueDate) return;
      const dt = new Date(ms.dueDate);
      if (Number.isNaN(dt.getTime())) return;
      const st: CalendarItemStatus = ms.isCompleted || ms.status === 'COMPLETED'
        ? 'COMPLETED'
        : dt.getTime() < nowMs
          ? 'OVERDUE'
          : 'PENDING';

      list.push({
        id: `ms-${ms.milestoneId || ms.id}`,
        type: 'MILESTONE',
        title: ms.title,
        description: ms.description,
        dueDate: ms.dueDate,
        dateKey: toLocalDateKey(dt),
        status: st,
        rawStatusLabel: st === 'COMPLETED' ? 'Completed' : st === 'OVERDUE' ? 'Overdue' : 'Pending',
        milestoneRef: ms,
      });
    });

    tasks.forEach((t) => {
      if (!t.dueDate) return;
      const dt = new Date(t.dueDate);
      if (Number.isNaN(dt.getTime())) return;
      const isDone = t.status === 'COMPLETED';
      const st: CalendarItemStatus = isDone
        ? 'COMPLETED'
        : dt.getTime() < nowMs
          ? 'OVERDUE'
          : 'PENDING';

      const statusNameMap: Record<string, string> = {
        TODO: 'To Do',
        IN_PROGRESS: 'In Progress',
        UNDER_REVIEW: 'Under Review',
        COMPLETED: 'Completed',
      };

      list.push({
        id: `task-${t.id || t._id}`,
        type: 'TASK',
        title: t.title,
        description: t.description,
        dueDate: t.dueDate,
        dateKey: toLocalDateKey(dt),
        status: st,
        rawStatusLabel: statusNameMap[t.status] || t.status,
        priority: t.priority,
        assignee: typeof t.assigneeId === 'object' ? t.assigneeId : undefined,
        taskRef: t,
      });
    });

    return list;
  }, [milestones, tasks]);

  const itemsByDate = useMemo(() => {
    const map = new Map<string, CalendarPlotItem[]>();
    calendarItems.forEach((item) => {
      const prev = map.get(item.dateKey) || [];
      prev.push(item);
      map.set(item.dateKey, prev);
    });
    return map;
  }, [calendarItems]);

  const year = cursorDate.getFullYear();
  const month = cursorDate.getMonth();
  const monthLabel = cursorDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const gridCells = useMemo(() => {
    const firstDayOfMonth = new Date(year, month, 1);
    const startWeekday = firstDayOfMonth.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthLastDay = new Date(year, month, 0).getDate();

    const cells: Array<{
      date: Date;
      dateKey: string;
      dayNumber: number;
      inCurrentMonth: boolean;
    }> = [];

    for (let i = startWeekday - 1; i >= 0; i--) {
      const dt = new Date(year, month - 1, prevMonthLastDay - i);
      cells.push({
        date: dt,
        dateKey: toLocalDateKey(dt),
        dayNumber: dt.getDate(),
        inCurrentMonth: false,
      });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(year, month, d);
      cells.push({
        date: dt,
        dateKey: toLocalDateKey(dt),
        dayNumber: d,
        inCurrentMonth: true,
      });
    }

    while (cells.length % 7 !== 0) {
      const nextDay = cells.length - (startWeekday + daysInMonth) + 1;
      const dt = new Date(year, month + 1, nextDay);
      cells.push({
        date: dt,
        dateKey: toLocalDateKey(dt),
        dayNumber: dt.getDate(),
        inCurrentMonth: false,
      });
    }

    return cells;
  }, [year, month]);

  const todayKey = toLocalDateKey(new Date());

  // Live reference to active milestone if user just toggled it
  const resolvedActiveMilestone = useMemo(() => {
    if (!activeDetail?.milestoneRef) return null;
    const targetId = activeDetail.milestoneRef.milestoneId || activeDetail.milestoneRef.id;
    return milestones.find((m) => (m.milestoneId || m.id) === targetId) || activeDetail.milestoneRef;
  }, [activeDetail, milestones]);

  return (
    <div className="rounded-xl border-2 border-border bg-card p-6 shadow-xs space-y-5">
      {/* Calendar Header Toolbar */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-bold text-heading">Kanban &amp; Milestone Calendar</h2>
          <p className="text-xs text-text">
            Admin milestone deadlines and Kanban task due dates plotted by status color. Click any item to inspect.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setCursorDate(new Date(now.getFullYear(), now.getMonth(), 1));
            }}
            className="h-8 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
          >
            Today
          </button>

          <div className="inline-flex items-center rounded-lg border border-border bg-bg p-0.5">
            <button
              type="button"
              onClick={() => setCursorDate(new Date(year, month - 1, 1))}
              aria-label="Previous month"
              className="flex h-7 w-7 items-center justify-center rounded-md text-heading hover:bg-card cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[130px] text-center text-xs font-bold text-heading">
              {monthLabel}
            </span>
            <button
              type="button"
              onClick={() => setCursorDate(new Date(year, month + 1, 1))}
              aria-label="Next month"
              className="flex h-7 w-7 items-center justify-center rounded-md text-heading hover:bg-card cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-bg/60 px-4 py-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-semibold text-success">
            <span className="h-2.5 w-2.5 rounded-full bg-success" />
            Completed
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-pending">
            <span className="h-2.5 w-2.5 rounded-full bg-pending" />
            Pending / Upcoming
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-danger">
            <span className="h-2.5 w-2.5 rounded-full bg-danger" />
            Overdue
          </span>
        </div>

        <div className="flex items-center gap-3 text-text">
          <span className="inline-flex items-center gap-1 font-medium">
            <Flag className="h-3 w-3 text-main" />
            Milestone
          </span>
          <span className="inline-flex items-center gap-1 font-medium">
            <Kanban className="h-3 w-3 text-heading" />
            Board Task
          </span>
        </div>
      </div>

      {/* Monthly Grid */}
      <div className="overflow-x-auto">
        <div className="min-w-[720px] rounded-xl border border-border overflow-hidden">
          <div className="grid grid-cols-7 border-b border-border bg-bg/80">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="py-2.5 text-center text-[11px] font-bold uppercase tracking-wider text-text"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-border bg-card">
            {gridCells.map((cell) => {
              const dayItems = itemsByDate.get(cell.dateKey) || [];
              const isToday = cell.dateKey === todayKey;

              return (
                <div
                  key={cell.dateKey}
                  onClick={() => {
                    if (dayItems.length === 1) {
                      setActiveDetail(dayItems[0]);
                    } else if (dayItems.length > 1) {
                      setSelectedDayModal({ dateKey: cell.dateKey, items: dayItems });
                    }
                  }}
                  className={cn(
                    'min-h-[112px] p-2 transition-colors flex flex-col gap-1.5',
                    !cell.inCurrentMonth && 'bg-bg/40 text-text/60',
                    dayItems.length > 0 && 'cursor-pointer hover:bg-bg/50'
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={cn(
                        'inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold',
                        isToday
                          ? 'bg-main text-white'
                          : cell.inCurrentMonth
                            ? 'text-heading'
                            : 'text-text/50'
                      )}
                    >
                      {cell.dayNumber}
                    </span>

                    {dayItems.length > 0 && (
                      <div className="flex items-center gap-0.5">
                        {dayItems.slice(0, 4).map((it) => (
                          <span
                            key={it.id}
                            className={cn('h-1.5 w-1.5 rounded-full', STATUS_META[it.status].dotClass)}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    {dayItems.slice(0, 2).map((item) => {
                      const meta = STATUS_META[item.status];
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveDetail(item);
                          }}
                          className={cn(
                            'w-full flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-left text-[10px] font-semibold transition-colors cursor-pointer truncate',
                            meta.chipClass
                          )}
                        >
                          {item.type === 'MILESTONE' ? (
                            <Flag className="h-2.5 w-2.5 shrink-0" />
                          ) : (
                            <Kanban className="h-2.5 w-2.5 shrink-0" />
                          )}
                          <span className="truncate">{item.title}</span>
                        </button>
                      );
                    })}

                    {dayItems.length > 2 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedDayModal({ dateKey: cell.dateKey, items: dayItems });
                        }}
                        className="w-full rounded-md bg-bg px-1.5 py-0.5 text-left text-[10px] font-bold text-main hover:underline cursor-pointer"
                      >
                        +{dayItems.length - 2} more items
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Day List Modal (when multiple items share one date) */}
      {selectedDayModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <CalendarIcon className="h-4 w-4 text-main" />
                <h3 className="text-sm font-bold text-heading">
                  Items on {formatDateFull(selectedDayModal.items[0].dueDate)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDayModal(null)}
                className="rounded-lg p-1 text-text hover:bg-bg hover:text-heading cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-80 overflow-y-auto">
              {selectedDayModal.items.map((item) => {
                const meta = STATUS_META[item.status];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedDayModal(null);
                      setActiveDetail(item);
                    }}
                    className="w-full flex items-center justify-between gap-3 rounded-xl border border-border bg-bg/40 p-3 text-left hover:border-main/50 cursor-pointer"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-text">
                        {item.type === 'MILESTONE' ? (
                          <>
                            <Flag className="h-3 w-3 text-main" />
                            <span>Admin Milestone</span>
                          </>
                        ) : (
                          <>
                            <Kanban className="h-3 w-3 text-heading" />
                            <span>Kanban Task</span>
                          </>
                        )}
                      </div>
                      <p className="truncate text-xs font-bold text-heading">{item.title}</p>
                    </div>
                    <span className={cn('shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold', meta.badgeClass)}>
                      {meta.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Quick Detail Popover / Modal */}
      {activeDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          {(() => {
            const currentMs = resolvedActiveMilestone;
            const effectiveStatus: CalendarItemStatus =
              activeDetail.type === 'MILESTONE' && currentMs
                ? currentMs.isCompleted || currentMs.status === 'COMPLETED'
                  ? 'COMPLETED'
                  : new Date(currentMs.dueDate).getTime() < Date.now()
                    ? 'OVERDUE'
                    : 'PENDING'
                : activeDetail.status;
            const meta = STATUS_META[effectiveStatus];

            return (
              <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-xl space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-main/10 px-2.5 py-0.5 text-[10px] font-bold text-main">
                        {activeDetail.type === 'MILESTONE' ? (
                          <>
                            <Flag className="h-3 w-3" />
                            <span>Milestone</span>
                          </>
                        ) : (
                          <>
                            <Kanban className="h-3 w-3" />
                            <span>Task</span>
                          </>
                        )}
                      </span>
                      <span className={cn('rounded-full px-2.5 py-0.5 text-[10px] font-bold', meta.badgeClass)}>
                        {meta.label}
                      </span>
                      {activeDetail.type === 'TASK' && activeDetail.rawStatusLabel && (
                        <span className="rounded-full bg-bg px-2.5 py-0.5 text-[10px] font-semibold text-heading">
                          {activeDetail.rawStatusLabel}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-heading">{activeDetail.title}</h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveDetail(null)}
                    className="rounded-lg p-1 text-text hover:bg-bg hover:text-heading cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {activeDetail.description && (
                  <p className="text-xs leading-relaxed text-text">{activeDetail.description}</p>
                )}

                <div className="space-y-2 rounded-xl border border-border bg-bg/50 p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-text font-medium inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      Due Date
                    </span>
                    <span className="font-bold text-heading">{formatDateFull(activeDetail.dueDate)}</span>
                  </div>

                  {activeDetail.type === 'MILESTONE' && currentMs?.templateRef && (
                    <div className="flex items-center justify-between">
                      <span className="text-text font-medium">Template Ref</span>
                      <span className="rounded-full bg-main/10 px-2 py-0.5 text-[11px] font-bold text-main">
                        {currentMs.templateRef}
                      </span>
                    </div>
                  )}

                  {activeDetail.type === 'MILESTONE' && currentMs?.submitTo && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-text font-medium">Submit To</span>
                      <span className="font-bold text-heading text-right">{currentMs.submitTo}</span>
                    </div>
                  )}

                  {activeDetail.type === 'MILESTONE' && currentMs?.completedAt && (currentMs.isCompleted || currentMs.status === 'COMPLETED') && (
                    <div className="flex items-center justify-between">
                      <span className="text-success font-medium inline-flex items-center gap-1.5">
                        <Check className="h-3.5 w-3.5" />
                        Completed On
                      </span>
                      <span className="font-bold text-success">{formatDateFull(currentMs.completedAt)}</span>
                    </div>
                  )}

                  {activeDetail.priority && (
                    <div className="flex items-center justify-between">
                      <span className="text-text font-medium">Priority</span>
                      <span className="font-bold text-heading">{activeDetail.priority}</span>
                    </div>
                  )}

                  {activeDetail.assignee && (
                    <div className="flex items-center justify-between">
                      <span className="text-text font-medium">Assignee</span>
                      <span className="font-bold text-heading">
                        {activeDetail.assignee.firstName} {activeDetail.assignee.lastName}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveDetail(null)}
                    className="h-9 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
                  >
                    Close
                  </button>

                  {!readOnly && !milestonesReadOnly && activeDetail.type === 'MILESTONE' && currentMs && (
                    <button
                      type="button"
                      disabled={isTogglingMilestone}
                      onClick={() =>
                        onToggleMilestone(
                          currentMs.milestoneId || currentMs.id,
                          !(currentMs.isCompleted || currentMs.status === 'COMPLETED')
                        )
                      }
                      className={cn(
                        'inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition-colors cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700',
                        currentMs.isCompleted || currentMs.status === 'COMPLETED'
                          ? 'border border-border bg-card text-heading hover:bg-bg'
                          : 'bg-success text-white hover:opacity-90'
                      )}
                    >
                      {currentMs.isCompleted || currentMs.status === 'COMPLETED' ? (
                        <>
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Undo Completion</span>
                        </>
                      ) : (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Mark as Done</span>
                        </>
                      )}
                    </button>
                  )}

                  {!readOnly && activeDetail.type === 'TASK' && activeDetail.taskRef && (
                    <button
                      type="button"
                      onClick={() => {
                        const task = activeDetail.taskRef!;
                        setActiveDetail(null);
                        onEditTask(task);
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-main px-4 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit Task</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
};
