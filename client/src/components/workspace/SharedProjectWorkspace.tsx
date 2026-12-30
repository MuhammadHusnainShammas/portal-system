import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Calendar,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crown,
  Eye,
  FileText,
  Kanban,
  Plus,
  RotateCcw,
  Search,
  Send,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { workspaceService } from '../../services/workspaceService.js';
import { getStudentProfilePath } from '../../services/studentService.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import {
  BoardTaskPriority,
  BoardTaskStatus,
  FypPhase,
  IBoardTaskItem,
  IProjectMilestoneItem,
  IProjectWorkspace,
  ProjectMilestoneStatus,
  WorkspaceUserRef,
} from '../../types/workspace.js';
import { ProjectCalendarView } from './ProjectCalendarView.js';
import { FormModal } from '../shared/FormModal.js';
import { cn } from '../../utils/cn.js';

interface SharedProjectWorkspaceProps {
  workspace: IProjectWorkspace;
  readOnly?: boolean;
}

const BOARD_COLUMNS: Array<{
  key: BoardTaskStatus;
  label: string;
  dotClass: string;
}> = [
  { key: 'TODO', label: 'To Do', dotClass: 'bg-text' },
  { key: 'IN_PROGRESS', label: 'In Progress', dotClass: 'bg-main' },
  { key: 'UNDER_REVIEW', label: 'Under Review', dotClass: 'bg-pending' },
  { key: 'COMPLETED', label: 'Completed', dotClass: 'bg-success' },
];

const PRIORITY_STYLES: Record<BoardTaskPriority, { label: string; classes: string }> = {
  HIGH: { label: 'High', classes: 'bg-danger/10 text-danger' },
  MEDIUM: { label: 'Medium', classes: 'bg-pending/10 text-pending' },
  LOW: { label: 'Low', classes: 'bg-bg text-text' },
};

type MilestoneVisualStatus = ProjectMilestoneStatus | 'UPCOMING';

const getEffectiveMilestoneStatus = (ms: IProjectMilestoneItem): ProjectMilestoneStatus => {
  if (ms.isCompleted || ms.status === 'COMPLETED') return 'COMPLETED';
  if (ms.dueDate && new Date(ms.dueDate).getTime() < Date.now()) return 'OVERDUE';
  return 'PENDING';
};

const getMilestoneVisualStatus = (
  ms: IProjectMilestoneItem,
  index: number,
  firstUncompletedIdx: number
): MilestoneVisualStatus => {
  if (ms.isCompleted || ms.status === 'COMPLETED') return 'COMPLETED';
  if (index === firstUncompletedIdx) {
    if (ms.dueDate && new Date(ms.dueDate).getTime() < Date.now()) return 'OVERDUE';
    return 'PENDING';
  }
  return 'UPCOMING';
};

const toTodayDateInput = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const toNoonIso = (dateInput: string): string => {
  const [y, m, d] = dateInput.split('-').map(Number);
  if (!y || !m || !d) return new Date(dateInput).toISOString();
  return new Date(y, m - 1, d, 12, 0, 0, 0).toISOString();
};

const CALENDAR_WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const toDateKey = (dt: Date): string => {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const parseDateKey = (key: string): Date => {
  const [y, m, d] = key.split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
};

interface CompletionCalendarPickerProps {
  value: string;
  onChange: (nextDateKey: string) => void;
}

const CompletionCalendarPicker: React.FC<CompletionCalendarPickerProps> = ({ value, onChange }) => {
  const initialDate = parseDateKey(value || toTodayDateInput());
  const [cursorMonth, setCursorMonth] = useState<Date>(
    () => new Date(initialDate.getFullYear(), initialDate.getMonth(), 1)
  );

  const year = cursorMonth.getFullYear();
  const month = cursorMonth.getMonth();
  const todayKey = toTodayDateInput();

  const monthCells = useMemo(() => {
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();

    const cells: Array<{ dateKey: string; day: number; inMonth: boolean; date: Date }> = [];

    for (let i = firstWeekday - 1; i >= 0; i--) {
      const dt = new Date(year, month - 1, prevMonthDays - i);
      cells.push({ dateKey: toDateKey(dt), day: dt.getDate(), inMonth: false, date: dt });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(year, month, d);
      cells.push({ dateKey: toDateKey(dt), day: d, inMonth: true, date: dt });
    }

    while (cells.length % 7 !== 0) {
      const nextDay = cells.length - (firstWeekday + daysInMonth) + 1;
      const dt = new Date(year, month + 1, nextDay);
      cells.push({ dateKey: toDateKey(dt), day: dt.getDate(), inMonth: false, date: dt });
    }

    return cells;
  }, [year, month]);

  const monthTitle = cursorMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const handleSelectDate = (cell: { dateKey: string; date: Date; inMonth: boolean }) => {
    onChange(cell.dateKey);
    if (!cell.inMonth) {
      setCursorMonth(new Date(cell.date.getFullYear(), cell.date.getMonth(), 1));
    }
  };

  return (
    <div className="rounded-xl border border-border bg-bg/40 p-3 space-y-2.5 dark:bg-[#161616]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-heading">{monthTitle}</span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setCursorMonth(new Date(now.getFullYear(), now.getMonth(), 1));
              onChange(toDateKey(now));
            }}
            className="rounded-md border border-border bg-card px-2 py-1 text-[11px] font-semibold text-heading hover:bg-bg cursor-pointer"
          >
            Today
          </button>
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setCursorMonth(new Date(year, month - 1, 1))}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-card text-text hover:bg-bg hover:text-heading cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => setCursorMonth(new Date(year, month + 1, 1))}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-card text-text hover:bg-bg hover:text-heading cursor-pointer"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {CALENDAR_WEEKDAYS.map((wd) => (
          <div key={wd} className="py-1 text-[10px] font-semibold uppercase text-text">
            {wd}
          </div>
        ))}

        {monthCells.map((cell) => {
          const isSelected = cell.dateKey === value;
          const isToday = cell.dateKey === todayKey;

          return (
            <button
              key={cell.dateKey}
              type="button"
              onClick={() => handleSelectDate(cell)}
              className={cn(
                'flex h-8 w-full items-center justify-center rounded-lg text-xs transition-colors cursor-pointer',
                isSelected
                  ? 'bg-main font-bold text-white shadow-xs'
                  : isToday
                    ? 'border border-main/50 bg-main/10 font-semibold text-main hover:bg-main/15'
                    : cell.inMonth
                      ? 'font-medium text-heading hover:bg-card dark:hover:bg-[#222222]'
                      : 'text-text/45 hover:bg-card/60'
              )}
            >
              {cell.day}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between border-t border-border pt-2 text-[11px]">
        <span className="text-text">Selected completion date</span>
        <span className="font-semibold text-heading">
          {value ? formatDateShort(toNoonIso(value)) : 'None'}
        </span>
      </div>
    </div>
  );
};

const getInitials = (u?: WorkspaceUserRef | string): string => {
  if (!u || typeof u === 'string') return 'TM';
  const f = (u.firstName || '').trim()[0] || '';
  const l = (u.lastName || '').trim()[0] || '';
  return (f + l).toUpperCase() || 'TM';
};

const formatDateShort = (dateStr?: string): string => {
  if (!dateStr) return 'No due date';
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const toDateInputValue = (dateStr?: string): string => {
  if (!dateStr) return '';
  return new Date(dateStr).toISOString().split('T')[0];
};

const toEndOfDayIso = (dateInput: string): string => {
  const [y, m, d] = dateInput.split('-').map(Number);
  if (!y || !m || !d) return new Date(dateInput).toISOString();
  return new Date(y, m - 1, d, 23, 59, 59, 999).toISOString();
};

export const SharedProjectWorkspace: React.FC<SharedProjectWorkspaceProps> = ({
  workspace,
  readOnly = false,
}) => {
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuthStore();

  const isFyp2Unlocked = workspace.currentPhase === 'FYP_2';
  const currentPhase: FypPhase = isFyp2Unlocked ? 'FYP_2' : 'FYP_1';
  const [viewMode, setViewMode] = useState<'BOARD' | 'CALENDAR'>('BOARD');
  const [selectedPhase, setSelectedPhase] = useState<FypPhase>(currentPhase);
  const [selectedMilestoneId, setSelectedMilestoneId] = useState<string>('');

  useEffect(() => {
    setSelectedPhase(workspace.currentPhase === 'FYP_2' ? 'FYP_2' : 'FYP_1');
  }, [workspace.id, workspace.currentPhase]);

  const effectivePhase: FypPhase = isFyp2Unlocked ? selectedPhase : 'FYP_1';
  const isPhaseHistoryReadOnly = isFyp2Unlocked && effectivePhase === 'FYP_1';
  const isMilestonesReadOnly = readOnly || isPhaseHistoryReadOnly;
  const [boardSearch, setBoardSearch] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | BoardTaskPriority>('ALL');
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<BoardTaskStatus | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Kanban task modal state
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<IBoardTaskItem | null>(null);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskStatus, setTaskStatus] = useState<BoardTaskStatus>('TODO');
  const [taskPriority, setTaskPriority] = useState<BoardTaskPriority>('MEDIUM');
  const [taskTagsInput, setTaskTagsInput] = useState('');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskAssigneeId, setTaskAssigneeId] = useState('');

  // Milestone completion date prompt modal state
  const [completionModalMilestone, setCompletionModalMilestone] =
    useState<IProjectMilestoneItem | null>(null);
  const [completionDateInput, setCompletionDateInput] = useState(toTodayDateInput);
  const [completionDateError, setCompletionDateError] = useState<string | null>(null);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  };

  const syncWorkspaceQueries = (updated: IProjectWorkspace) => {
    queryClient.setQueryData(['myStudentWorkspace'], (old: any) =>
      old ? { ...old, workspace: updated } : old
    );
    queryClient.setQueryData(['workspaceDetail', workspace.id], updated);
    queryClient.invalidateQueries({ queryKey: ['myStudentWorkspace'] });
    queryClient.invalidateQueries({ queryKey: ['workspaceDetail', workspace.id] });
    queryClient.invalidateQueries({ queryKey: ['supervisorWorkspaces'] });
  };

  const projectTitle = workspace.title || workspace.proposalId?.title || 'Shared FYP Project';
  const projectSummary =
    workspace.summary || workspace.proposalId?.summary || workspace.proposalId?.abstract || '';
  const projectCategory =
    workspace.category || workspace.proposalId?.category || 'Software Engineering';
  const technologies =
    workspace.technologies && workspace.technologies.length > 0
      ? workspace.technologies
      : workspace.proposalId?.technologies || [];

  const allMilestones: IProjectMilestoneItem[] = useMemo(
    () =>
      [...(workspace.projectMilestones || [])].sort(
        (a, b) => (a.order || 0) - (b.order || 0)
      ),
    [workspace.projectMilestones]
  );

  const phaseCounts = useMemo(
    () => ({
      FYP_1: allMilestones.filter((m) => (m.phase || 'FYP_1') === 'FYP_1').length,
      FYP_2: allMilestones.filter((m) => m.phase === 'FYP_2').length,
    }),
    [allMilestones]
  );

  const milestones: IProjectMilestoneItem[] = useMemo(
    () => allMilestones.filter((m) => (m.phase || 'FYP_1') === effectivePhase),
    [allMilestones, effectivePhase]
  );

  const boardTasks: IBoardTaskItem[] = workspace.boardTasks || [];

  const teamMembers = useMemo(() => {
    const map = new Map<string, { user: WorkspaceUserRef; isLeader: boolean }>();
    if (workspace.studentId) {
      const id = workspace.studentId.id || workspace.studentId._id || '';
      if (id) map.set(id, { user: workspace.studentId, isLeader: true });
    }
    (workspace.members || []).forEach((m) => {
      const id = m?.id || m?._id || '';
      if (id && !map.has(id)) {
        map.set(id, { user: m, isLeader: false });
      }
    });
    return Array.from(map.entries()).map(([id, entry]) => ({ id, ...entry }));
  }, [workspace.studentId, workspace.members]);

  useEffect(() => {
    if (milestones.length === 0) return;
    const exists = milestones.some((m) => (m.milestoneId || m.id || m._id) === selectedMilestoneId);
    if (!exists) {
      const preferred =
        milestones.find((m) => getEffectiveMilestoneStatus(m) === 'OVERDUE') ||
        milestones.find((m) => getEffectiveMilestoneStatus(m) === 'PENDING') ||
        milestones[0];
      setSelectedMilestoneId(preferred.milestoneId || preferred.id || preferred._id || '');
    }
  }, [milestones, selectedMilestoneId]);

  const firstUncompletedIndex = useMemo(
    () => milestones.findIndex((m) => !(m.isCompleted || m.status === 'COMPLETED')),
    [milestones]
  );

  const selectedMilestoneIndex = useMemo(() => {
    const idx = milestones.findIndex(
      (m) => (m.milestoneId || m.id || m._id) === selectedMilestoneId
    );
    return idx >= 0 ? idx : 0;
  }, [milestones, selectedMilestoneId]);

  const selectedMilestone = milestones[selectedMilestoneIndex] || null;

  // Metrics (based on selected FYP phase milestones + board tasks)
  const completedMilestonesCount = milestones.filter(
    (m) => getEffectiveMilestoneStatus(m) === 'COMPLETED'
  ).length;
  const completedTasksCount = boardTasks.filter((t) => t.status === 'COMPLETED').length;
  const totalProgressUnits = milestones.length + boardTasks.length;
  const completedProgressUnits = completedMilestonesCount + completedTasksCount;
  const overallProgress =
    totalProgressUnits > 0 ? Math.round((completedProgressUnits / totalProgressUnits) * 100) : 0;

  // --- Mutations ---
  const toggleMilestoneMutation = useMutation({
    mutationFn: ({
      milestoneId,
      completed,
      completedAt,
    }: {
      milestoneId: string;
      completed: boolean;
      completedAt?: string;
    }) => workspaceService.toggleWorkspaceMilestone(workspace.id, milestoneId, completed, completedAt),
    onSuccess: (updated, vars) => {
      syncWorkspaceQueries(updated);
      if (vars.completed) {
        setCompletionModalMilestone(null);
        setCompletionDateError(null);
      }
      showToast(
        'success',
        vars.completed ? 'Milestone marked as done.' : 'Milestone completion undone.'
      );
    },
    onError: (err: any) => {
      showToast('error', err?.response?.data?.message || 'Unable to update milestone.');
    },
  });

  const openCompletionDateModal = (ms: IProjectMilestoneItem) => {
    setCompletionModalMilestone(ms);
    setCompletionDateInput(toTodayDateInput());
    setCompletionDateError(null);
  };

  const handleMilestoneToggleRequest = (milestoneId: string, nextCompleted: boolean) => {
    if (isMilestonesReadOnly) return;
    if (!nextCompleted) {
      toggleMilestoneMutation.mutate({ milestoneId, completed: false });
      return;
    }
    const target = milestones.find((m) => (m.milestoneId || m.id || m._id) === milestoneId);
    if (target) {
      openCompletionDateModal(target);
    }
  };

  const handleConfirmCompletion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!completionModalMilestone) return;
    if (!completionDateInput) {
      setCompletionDateError('Please select a completion date.');
      return;
    }
    const targetId =
      completionModalMilestone.milestoneId ||
      completionModalMilestone.id ||
      completionModalMilestone._id ||
      '';
    if (!targetId) return;

    toggleMilestoneMutation.mutate({
      milestoneId: targetId,
      completed: true,
      completedAt: toNoonIso(completionDateInput),
    });
  };

  const saveTaskMutation = useMutation({
    mutationFn: async () => {
      const parsedTags = taskTagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const payload = {
        title: taskTitle.trim(),
        description: taskDesc.trim(),
        status: taskStatus,
        priority: taskPriority,
        tags: parsedTags,
        dueDate: taskDueDate ? toEndOfDayIso(taskDueDate) : null,
        assigneeId: taskAssigneeId || null,
      };
      if (editingTask) {
        return workspaceService.updateBoardTask(
          workspace.id,
          editingTask.id || editingTask._id || '',
          payload
        );
      }
      return workspaceService.createBoardTask(workspace.id, payload);
    },
    onSuccess: (updated) => {
      syncWorkspaceQueries(updated);
      setTaskModalOpen(false);
      setEditingTask(null);
      showToast('success', editingTask ? 'Task updated.' : 'Task created.');
    },
    onError: (err: any) => {
      showToast('error', err?.response?.data?.message || 'Unable to save task.');
    },
  });

  const moveTaskMutation = useMutation({
    mutationFn: ({ taskId, status }: { taskId: string; status: BoardTaskStatus }) =>
      workspaceService.updateBoardTask(workspace.id, taskId, { status }),
    onSuccess: (updated) => {
      syncWorkspaceQueries(updated);
    },
    onError: (err: any) => {
      showToast('error', err?.response?.data?.message || 'Unable to move task.');
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: (taskId: string) => workspaceService.deleteBoardTask(workspace.id, taskId),
    onSuccess: (updated) => {
      syncWorkspaceQueries(updated);
      setTaskModalOpen(false);
      setEditingTask(null);
      showToast('success', 'Task deleted.');
    },
    onError: (err: any) => {
      showToast('error', err?.response?.data?.message || 'Unable to delete task.');
    },
  });

  const openAddTask = (defaultStatus: BoardTaskStatus = 'TODO') => {
    setEditingTask(null);
    setTaskTitle('');
    setTaskDesc('');
    setTaskStatus(defaultStatus);
    setTaskPriority('MEDIUM');
    setTaskTagsInput('');
    setTaskDueDate('');
    setTaskAssigneeId(teamMembers[0]?.id || '');
    setTaskModalOpen(true);
  };

  const openEditTask = (task: IBoardTaskItem) => {
    if (readOnly) return;
    setEditingTask(task);
    setTaskTitle(task.title);
    setTaskDesc(task.description || '');
    setTaskStatus(task.status);
    setTaskPriority(task.priority);
    setTaskTagsInput((task.tags || []).join(', '));
    setTaskDueDate(toDateInputValue(task.dueDate));
    const currentAssignee =
      typeof task.assigneeId === 'object'
        ? task.assigneeId?.id || task.assigneeId?._id || ''
        : task.assigneeId || '';
    setTaskAssigneeId(currentAssignee);
    setTaskModalOpen(true);
  };

  // Filtered Board Tasks
  const filteredTasks = useMemo(() => {
    const q = boardSearch.trim().toLowerCase();
    return boardTasks.filter((t) => {
      if (priorityFilter !== 'ALL' && t.priority !== priorityFilter) return false;
      if (assigneeFilter !== 'ALL') {
        const tAssigneeId =
          typeof t.assigneeId === 'object'
            ? t.assigneeId?.id || t.assigneeId?._id || ''
            : t.assigneeId || '';
        if (tAssigneeId !== assigneeFilter) return false;
      }
      if (!q) return true;
      const tagsMatch = (t.tags || []).some((tag) => tag.toLowerCase().includes(q));
      return (
        t.title.toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        tagsMatch
      );
    });
  }, [boardTasks, boardSearch, priorityFilter, assigneeFilter]);

  const handleDropOnColumn = (targetStatus: BoardTaskStatus) => {
    setDragOverColumn(null);
    if (readOnly || !draggedTaskId) return;
    const task = boardTasks.find((t) => (t.id || t._id) === draggedTaskId);
    setDraggedTaskId(null);
    if (!task || task.status === targetStatus) return;
    moveTaskMutation.mutate({ taskId: task.id || task._id || '', status: targetStatus });
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      {/* 1. PROJECT OVERVIEW HERO CARD */}
      <div className="rounded-xl border-2 border-border bg-card p-6 shadow-xs space-y-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-main/10 px-3 py-1 text-xs font-semibold text-main">
                {projectCategory}
              </span>
              <span className="rounded-full border border-border bg-bg px-3 py-1 text-xs font-semibold text-heading">
                {currentPhase === 'FYP_2' ? 'FYP II (8th Sem)' : 'FYP I (7th Sem)'}
              </span>
              <span className="rounded-full border border-border bg-bg px-3 py-1 text-xs font-medium text-heading">
                Supervisor: {workspace.supervisorId?.firstName} {workspace.supervisorId?.lastName}
              </span>
              {workspace.status === 'COMPLETED' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-3 py-1 text-xs font-bold text-success">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Completed
                </span>
              )}
              {readOnly && workspace.status !== 'COMPLETED' && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-main/30 bg-main/5 px-3 py-1 text-xs font-semibold text-main">
                  <Eye className="h-3.5 w-3.5" />
                  Read-Only Supervisor View
                </span>
              )}
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-heading">{projectTitle}</h1>
            {projectSummary && (
              <p className="max-w-3xl text-xs leading-relaxed text-text">{projectSummary}</p>
            )}

            {technologies.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {technologies.map((tech) => (
                  <span
                    key={tech}
                    className="rounded-full bg-bg px-2.5 py-0.5 text-[11px] font-medium text-heading/80"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Team Member Chips (Clickable links to student profiles) */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {teamMembers.map((member) => (
              <Link
                key={member.id}
                to={getStudentProfilePath(currentUser?.role, member.id, currentUser?.id)}
                className="flex items-center gap-2 rounded-full border border-border bg-bg/60 py-1 pl-1.5 pr-3 transition-colors hover:border-main/50 hover:bg-bg"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-main text-[11px] font-bold text-white">
                  {getInitials(member.user)}
                </div>
                <div className="leading-tight">
                  <p className="text-xs font-semibold text-heading hover:text-main">
                    {member.user.firstName} {member.user.lastName}
                  </p>
                  <p className="flex items-center gap-1 text-[10px] text-text">
                    {member.isLeader ? (
                      <>
                        <Crown className="h-2.5 w-2.5 text-pending" />
                        <span>Group Leader</span>
                      </>
                    ) : (
                      <>
                        <User className="h-2.5 w-2.5" />
                        <span>Member</span>
                      </>
                    )}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Bottom Metrics Strip */}
        <div className="grid grid-cols-1 gap-4 border-t border-border pt-4 sm:grid-cols-3 sm:items-center">
          <div className="flex items-center gap-2.5 text-xs">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-success/10 text-success">
              <CheckCircle2 className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[11px] font-medium text-text">Milestones</p>
              <p className="font-bold text-heading">
                {completedMilestonesCount}/{milestones.length} Completed
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-main/10 text-main">
              <Kanban className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[11px] font-medium text-text">Board Tasks</p>
              <p className="font-bold text-heading">
                {completedTasksCount}/{boardTasks.length} Completed
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-text">Overall Progress</span>
              <span className="font-bold text-main">{overallProgress}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-bg">
              <div
                className="h-full rounded-full bg-main transition-all duration-500"
                style={{ width: `${overallProgress}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2. WORKSPACE VIEW SWITCHER BAR (Alongside Milestones / Board Header) */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border-2 border-border bg-card px-6 py-4 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-bold text-heading">
            {viewMode === 'BOARD' ? 'Project Milestones & Board' : 'Project Schedule Calendar'}
          </h2>
          <p className="text-xs text-text">
            {viewMode === 'BOARD'
              ? 'Track official university FYP milestones and organize team sprints on the Kanban board.'
              : 'Monthly overview of global university milestone deadlines and Kanban task due dates.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {isFyp2Unlocked && (
            <div
              role="tablist"
              aria-label="FYP Phase Switcher"
              className="inline-flex rounded-xl border border-border bg-bg p-1"
            >
              {(
                [
                  { id: 'FYP_1', label: 'FYP I — 7th Semester', count: phaseCounts.FYP_1 },
                  { id: 'FYP_2', label: 'FYP II — 8th Semester', count: phaseCounts.FYP_2 },
                ] as const
              ).map((tab) => {
                const active = effectivePhase === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedPhase(tab.id)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                      active ? 'bg-card text-heading shadow-xs' : 'text-text hover:text-heading'
                    )}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={cn(
                        'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                        active ? 'bg-main/15 text-main' : 'bg-card text-text'
                      )}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div
            role="tablist"
            aria-label="Workspace view switcher"
            className="inline-flex rounded-xl border border-border bg-bg p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'BOARD'}
              onClick={() => setViewMode('BOARD')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                viewMode === 'BOARD'
                  ? 'bg-main text-white shadow-xs'
                  : 'text-text hover:text-heading'
              )}
            >
              <Kanban className="h-3.5 w-3.5" />
              <span>Milestones / Board View</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'CALENDAR'}
              onClick={() => setViewMode('CALENDAR')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                viewMode === 'CALENDAR'
                  ? 'bg-main text-white shadow-xs'
                  : 'text-text hover:text-heading'
              )}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              <span>Calendar View</span>
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'CALENDAR' ? (
        <ProjectCalendarView
          milestones={milestones}
          tasks={boardTasks}
          readOnly={readOnly}
          milestonesReadOnly={isMilestonesReadOnly}
          isTogglingMilestone={toggleMilestoneMutation.isPending}
          onToggleMilestone={handleMilestoneToggleRequest}
          onEditTask={openEditTask}
        />
      ) : (
        <>
          {/* 3. PROJECT MILESTONES TIMELINE CARD (Admin-Managed Templates, Student Mark Done Only) */}
          <div className="rounded-xl border-2 border-border bg-card p-6 shadow-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-heading">Project Milestones</h2>
                <p className="text-xs text-text">
                  {isPhaseHistoryReadOnly
                    ? 'FYP I (7th Semester) — completed semester history (read-only).'
                    : `Global FYP stages managed by university administration${
                        readOnly ? '.' : ' — click a stage to inspect or mark it as done.'
                      }`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <div className="hidden sm:flex items-center gap-3 text-[11px]">
                  <span className="inline-flex items-center gap-1 font-medium text-success">
                    <span className="h-2 w-2 rounded-full bg-success" />
                    Completed
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-pending">
                    <span className="h-2 w-2 rounded-full bg-pending" />
                    Current / Pending
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-text">
                    <span className="h-2 w-2 rounded-full bg-zinc-400 dark:bg-zinc-600" />
                    Upcoming
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-danger">
                    <span className="h-2 w-2 rounded-full bg-danger" />
                    Overdue
                  </span>
                </div>

                <span className="rounded-full bg-bg px-3 py-1 text-xs font-semibold text-heading whitespace-nowrap">
                  {completedMilestonesCount} of {milestones.length} completed
                </span>
              </div>
            </div>

            {milestones.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-bg/40 p-8 text-center text-xs text-text">
                No global university milestones are currently scheduled by the administrator.
              </div>
            ) : (
              <>
                {/* Horizontal Scrollable Stepper */}
                <div className="overflow-x-auto pt-4 pb-3 px-2 -mx-2">
                  <div className="flex min-w-[700px] items-start justify-between gap-2">
                    {milestones.map((ms, idx) => {
                      const mId = ms.milestoneId || ms.id || ms._id || String(idx);
                      const isSelected =
                        (selectedMilestone?.milestoneId ||
                          selectedMilestone?.id ||
                          selectedMilestone?._id) === mId;
                      const st = getMilestoneVisualStatus(ms, idx, firstUncompletedIndex);
                      const isDone = st === 'COMPLETED';
                      const isOverdue = st === 'OVERDUE';
                      const isCurrentPending = st === 'PENDING';

                      return (
                        <div key={mId} className="relative flex flex-1 flex-col items-center text-center">
                          {/* Connector line */}
                          {idx < milestones.length - 1 && (
                            <div
                              className={cn(
                                'absolute left-1/2 top-4.5 h-0.5 w-full -z-0',
                                isDone ? 'bg-success' : 'bg-border'
                              )}
                            />
                          )}

                          <button
                            type="button"
                            onClick={() => setSelectedMilestoneId(mId)}
                            className={cn(
                              'relative z-10 flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold transition-all cursor-pointer',
                              isDone
                                ? 'bg-emerald-500 text-white'
                                : isOverdue
                                  ? 'bg-danger text-white'
                                  : isCurrentPending
                                    ? 'bg-orange-500 text-white'
                                    : 'bg-zinc-300 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-300',
                              isSelected && 'ring-4 ring-main/25 scale-105'
                            )}
                          >
                            {isDone ? <Check className="h-4 w-4" /> : ms.order || idx + 1}
                          </button>

                          <button
                            type="button"
                            onClick={() => setSelectedMilestoneId(mId)}
                            className={cn(
                              'mt-2 max-w-[120px] text-[11px] font-semibold leading-tight cursor-pointer',
                              isSelected ? 'text-main' : 'text-heading'
                            )}
                          >
                            {ms.title}
                          </button>

                          <span className="mt-0.5 text-[10px] text-text">
                            {formatDateShort(ms.dueDate)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Milestone Summary Strip */}
                {selectedMilestone && (
                  (() => {
                    const st = getMilestoneVisualStatus(
                      selectedMilestone,
                      selectedMilestoneIndex,
                      firstUncompletedIndex
                    );
                    const isDone = st === 'COMPLETED';
                    const isOverdue = st === 'OVERDUE';
                    const isCurrentPending = st === 'PENDING';
                    const mId =
                      selectedMilestone.milestoneId ||
                      selectedMilestone.id ||
                      selectedMilestone._id ||
                      '';

                    return (
                      <div className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-bg/60 p-4 lg:flex-row lg:items-center">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-heading">
                              {selectedMilestone.title}
                            </span>
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                                isDone
                                  ? 'bg-success/10 text-success'
                                  : isOverdue
                                    ? 'bg-danger/10 text-danger'
                                    : isCurrentPending
                                      ? 'bg-pending/10 text-pending'
                                      : 'bg-bg text-text border border-border'
                              )}
                            >
                              <span
                                className={cn(
                                  'h-1.5 w-1.5 rounded-full',
                                  isDone
                                    ? 'bg-success'
                                    : isOverdue
                                      ? 'bg-danger'
                                      : isCurrentPending
                                        ? 'bg-pending'
                                        : 'bg-zinc-400 dark:bg-zinc-500'
                                )}
                              />
                              {isDone
                                ? 'Completed'
                                : isOverdue
                                  ? 'Overdue'
                                  : isCurrentPending
                                    ? 'Current / Pending'
                                    : 'Upcoming'}
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs text-text">
                              <Calendar className="h-3.5 w-3.5" />
                              Due {formatDateShort(selectedMilestone.dueDate)}
                            </span>
                            {isDone && selectedMilestone.completedAt && (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Completed {formatDateShort(selectedMilestone.completedAt)}
                              </span>
                            )}
                            {selectedMilestone.templateRef && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-main/10 px-2.5 py-0.5 text-[11px] font-semibold text-main">
                                <FileText className="h-3 w-3" />
                                {selectedMilestone.templateRef}
                              </span>
                            )}
                            {selectedMilestone.submitTo && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-0.5 text-[11px] font-medium text-heading">
                                <Send className="h-3 w-3 text-main" />
                                Submit to: {selectedMilestone.submitTo}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-text leading-relaxed">
                            {selectedMilestone.description ||
                              'No description provided for this milestone.'}
                          </p>
                        </div>

                        {!isMilestonesReadOnly && (
                          <div className="shrink-0">
                            <button
                              type="button"
                              disabled={toggleMilestoneMutation.isPending}
                              onClick={() => handleMilestoneToggleRequest(mId, !isDone)}
                              className={cn(
                                'inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition-colors cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700',
                                isDone
                                  ? 'border border-border bg-card text-heading hover:bg-bg'
                                  : 'bg-success text-white hover:opacity-90'
                              )}
                            >
                              {isDone ? (
                                <>
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  <span>Completed (Undo)</span>
                                </>
                              ) : (
                                <>
                                  <Check className="h-3.5 w-3.5" />
                                  <span>Mark as Done</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()
                )}
              </>
            )}
          </div>

          {/* 4. PROJECT BOARD (KANBAN) CARD */}
          <div className="rounded-xl border-2 border-border bg-card p-6 shadow-xs space-y-5">
            <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-bold text-heading">Project Board</h2>
                <span className="rounded-full bg-bg px-2.5 py-0.5 text-xs font-bold text-heading">
                  {boardTasks.length}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[200px] sm:w-56">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text" />
                  <input
                    type="text"
                    value={boardSearch}
                    onChange={(e) => setBoardSearch(e.target.value)}
                    placeholder="Search tasks or tags..."
                    className="h-9 w-full rounded-lg border border-border bg-card pl-8.5 pr-3 text-xs text-heading"
                  />
                </div>

                <select
                  aria-label="Filter by assignee"
                  value={assigneeFilter}
                  onChange={(e) => setAssigneeFilter(e.target.value)}
                  className="h-9 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-heading"
                >
                  <option value="ALL">All Assignees</option>
                  {teamMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.user.firstName} {m.user.lastName}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by priority"
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value as 'ALL' | BoardTaskPriority)}
                  className="h-9 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-heading"
                >
                  <option value="ALL">All Priorities</option>
                  <option value="HIGH">High</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="LOW">Low</option>
                </select>

                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => openAddTask('TODO')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-main px-3.5 text-xs font-semibold text-white transition-colors hover:bg-main-hover cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>New Task</span>
                  </button>
                )}
              </div>
            </div>

            {/* 4 Kanban Columns */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              {BOARD_COLUMNS.map((col) => {
                const colTasks = filteredTasks.filter((t) => t.status === col.key);
                const isOver = dragOverColumn === col.key;

                return (
                  <div
                    key={col.key}
                    onDragOver={(e) => {
                      if (readOnly) return;
                      e.preventDefault();
                      setDragOverColumn(col.key);
                    }}
                    onDragLeave={() => setDragOverColumn(null)}
                    onDrop={() => handleDropOnColumn(col.key)}
                    className={cn(
                      'flex min-h-[280px] flex-col rounded-xl border border-border bg-bg/50 p-3 transition-colors',
                      isOver && !readOnly && 'border-main bg-main/5 ring-2 ring-main/20'
                    )}
                  >
                    {/* Column Header */}
                    <div className="mb-3 flex items-center justify-between px-1">
                      <div className="flex items-center gap-2">
                        <span className={cn('h-2 w-2 rounded-full', col.dotClass)} />
                        <span className="text-xs font-bold text-heading">{col.label}</span>
                        <span className="rounded-full bg-card px-2 py-0.5 text-[10px] font-bold text-text border border-border">
                          {colTasks.length}
                        </span>
                      </div>

                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => openAddTask(col.key)}
                          title={`Add task to ${col.label}`}
                          className="flex h-6 w-6 items-center justify-center rounded-md text-text hover:bg-card hover:text-heading cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Task Cards */}
                    <div className="space-y-2.5 flex-1">
                      {colTasks.length === 0 ? (
                        <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-border text-[11px] text-text">
                          No tasks in {col.label}
                        </div>
                      ) : (
                        colTasks.map((task) => {
                          const taskId = task.id || task._id || '';
                          const pStyle = PRIORITY_STYLES[task.priority] || PRIORITY_STYLES.MEDIUM;
                          const assigneeObj =
                            typeof task.assigneeId === 'object' ? task.assigneeId : undefined;

                          return (
                            <div
                              key={taskId}
                              draggable={!readOnly}
                              onDragStart={() => !readOnly && setDraggedTaskId(taskId)}
                              onDragEnd={() => {
                                setDraggedTaskId(null);
                                setDragOverColumn(null);
                              }}
                              onClick={() => openEditTask(task)}
                              className={cn(
                                'rounded-xl border border-border bg-card p-3.5 shadow-xs transition-all space-y-2.5',
                                !readOnly && 'cursor-pointer hover:border-main/50 hover:shadow-sm'
                              )}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={cn(
                                    'rounded-full px-2 py-0.5 text-[10px] font-bold',
                                    pStyle.classes
                                  )}
                                >
                                  {pStyle.label}
                                </span>

                                {!readOnly && (
                                  <span className="text-[10px] text-text">Edit</span>
                                )}
                              </div>

                              <div>
                                <h3 className="text-xs font-bold text-heading leading-snug">
                                  {task.title}
                                </h3>
                                {task.description && (
                                  <p className="mt-1 line-clamp-2 text-[11px] text-text leading-relaxed">
                                    {task.description}
                                  </p>
                                )}
                              </div>

                              {task.tags && task.tags.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {task.tags.slice(0, 3).map((tag) => (
                                    <span
                                      key={tag}
                                      className="rounded-full bg-bg px-2 py-0.5 text-[10px] font-medium text-heading/80"
                                    >
                                      {tag}
                                    </span>
                                  ))}
                                </div>
                              )}

                              <div className="flex items-center justify-between border-t border-border pt-2">
                                <span className="inline-flex items-center gap-1 text-[10px] text-text">
                                  <Calendar className="h-3 w-3" />
                                  <span>
                                    {task.dueDate ? formatDateShort(task.dueDate) : 'No date'}
                                  </span>
                                </span>

                                {assigneeObj && (
                                  <div
                                    title={`${assigneeObj.firstName} ${assigneeObj.lastName}`}
                                    className="flex h-6 w-6 items-center justify-center rounded-full bg-main text-[10px] font-bold text-white"
                                  >
                                    {getInitials(assigneeObj)}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* KANBAN TASK MODAL (Students Only) */}
      {!readOnly && taskModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-border bg-card p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-heading">
                {editingTask ? 'Edit Board Task' : 'New Board Task'}
              </h3>
              <button
                type="button"
                onClick={() => setTaskModalOpen(false)}
                className="rounded-lg p-1 text-text hover:bg-bg hover:text-heading cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-heading">Task Title *</label>
                <input
                  type="text"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="e.g. Build authentication API"
                  className="h-9 w-full rounded-lg border border-border px-3 text-xs text-heading"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-heading">Description</label>
                <textarea
                  rows={3}
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  placeholder="Describe task deliverables or notes..."
                  className="w-full rounded-lg border border-border p-2.5 text-xs text-heading"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-heading">Column / Status</label>
                  <select
                    value={taskStatus}
                    onChange={(e) => setTaskStatus(e.target.value as BoardTaskStatus)}
                    className="h-9 w-full rounded-lg border border-border bg-card px-2.5 text-xs text-heading"
                  >
                    <option value="TODO">To Do</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="UNDER_REVIEW">Under Review</option>
                    <option value="COMPLETED">Completed</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-heading">Priority</label>
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as BoardTaskPriority)}
                    className="h-9 w-full rounded-lg border border-border bg-card px-2.5 text-xs text-heading"
                  >
                    <option value="HIGH">High</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="LOW">Low</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-heading">Assignee</label>
                  <select
                    value={taskAssigneeId}
                    onChange={(e) => setTaskAssigneeId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-border bg-card px-2.5 text-xs text-heading"
                  >
                    <option value="">Unassigned</option>
                    {teamMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.user.firstName} {m.user.lastName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-heading">Due Date</label>
                  <input
                    type="date"
                    value={taskDueDate}
                    onChange={(e) => setTaskDueDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-border px-2.5 text-xs text-heading"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-heading">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={taskTagsInput}
                  onChange={(e) => setTaskTagsInput(e.target.value)}
                  placeholder="e.g. Frontend, API, Testing"
                  className="h-9 w-full rounded-lg border border-border px-3 text-xs text-heading"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div>
                {editingTask && (
                  <button
                    type="button"
                    disabled={deleteTaskMutation.isPending}
                    onClick={() =>
                      deleteTaskMutation.mutate(editingTask.id || editingTask._id || '')
                    }
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-danger/30 bg-card px-3 text-xs font-semibold text-danger hover:bg-danger/10 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTaskModalOpen(false)}
                  className="h-9 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={taskTitle.trim().length < 2 || saveTaskMutation.isPending}
                  onClick={() => saveTaskMutation.mutate()}
                  className="h-9 rounded-lg bg-main px-4 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700"
                >
                  {saveTaskMutation.isPending ? 'Saving...' : 'Save Task'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Milestone Completion Date Modal */}
      <FormModal
        isOpen={Boolean(completionModalMilestone)}
        onClose={() => {
          if (!toggleMilestoneMutation.isPending) {
            setCompletionModalMilestone(null);
            setCompletionDateError(null);
          }
        }}
        title="Record Milestone Completion"
        subtitle={completionModalMilestone?.title}
        icon={
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-500">
            <CheckCircle2 className="h-4 w-4" />
          </span>
        }
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleConfirmCompletion} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-heading">
              Completion Date
            </label>
            <CompletionCalendarPicker
              value={completionDateInput}
              onChange={(nextKey) => {
                setCompletionDateInput(nextKey);
                if (completionDateError) setCompletionDateError(null);
              }}
            />
            {completionDateError && (
              <p className="text-[11px] font-medium text-danger">{completionDateError}</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <button
              type="button"
              disabled={toggleMilestoneMutation.isPending}
              onClick={() => {
                setCompletionModalMilestone(null);
                setCompletionDateError(null);
              }}
              className="h-9 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!completionDateInput || toggleMilestoneMutation.isPending}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-success px-4 text-xs font-semibold text-white hover:opacity-90 cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700"
            >
              <Check className="h-3.5 w-3.5" />
              <span>{toggleMilestoneMutation.isPending ? 'Saving...' : 'Confirm Completion'}</span>
            </button>
          </div>
        </form>
      </FormModal>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className={cn(
            'fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold shadow-lg',
            toast.type === 'success'
              ? 'border-success/30 bg-card text-success'
              : 'border-danger/30 bg-card text-danger'
          )}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span className="text-heading">{toast.message}</span>
        </div>
      )}
    </div>
  );
};
