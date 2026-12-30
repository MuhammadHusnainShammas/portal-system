import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { calendarService } from '../../services/calendarService.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { FormModal } from '../../components/shared/FormModal.js';
import {
  UnifiedCalendarItem,
  CalendarEventType,
  CalendarAudience,
  CreateCalendarEventPayload,
  UpdateCalendarEventPayload,
} from '../../types/calendar.js';
import { Card, CardContent } from '../../components/ui/card.js';
import { Button } from '../../components/ui/button.js';
import { Badge } from '../../components/ui/badge.js';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  CheckCircle2,
  Clock,
  AlertCircle,
  GraduationCap,
  Users,
  Trash2,
  X,
  ListTodo,
  CalendarDays,
  Pencil,
  ShieldCheck,
  Filter,
} from 'lucide-react';
import { cn } from '../../utils/cn.js';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const AUDIENCE_OPTIONS: ReadonlyArray<{
  value: CalendarAudience;
  label: string;
  shortLabel: string;
}> = [
  { value: 'admin', label: 'Admin Only (Personal)', shortLabel: 'Admin Only' },
  { value: 'students', label: 'Students', shortLabel: 'Students' },
  { value: 'teachers', label: 'Teachers', shortLabel: 'Teachers' },
  { value: 'both', label: 'Both (Students & Teachers)', shortLabel: 'Both' },
];

const getAudienceBadgeMeta = (audience?: CalendarAudience) => {
  switch (audience) {
    case 'students':
      return {
        label: 'Students',
        classes:
          'bg-sky-50 text-sky-700 border-sky-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/25',
      };
    case 'teachers':
      return {
        label: 'Teachers',
        classes:
          'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/25',
      };
    case 'both':
      return {
        label: 'Students & Teachers',
        classes:
          'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/25',
      };
    case 'admin':
    default:
      return {
        label: 'Admin Only',
        classes:
          'bg-bg text-text border-border',
      };
  }
};

export const MyCalendarPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'ADMIN';
  const today = useMemo(() => new Date(), []);

  const [currentYear, setCurrentYear] = useState<number>(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState<number>(today.getMonth() + 1); // 1-12
  const [selectedDay, setSelectedDay] = useState<number>(today.getDate());
  const [audienceFilter, setAudienceFilter] = useState<CalendarAudience>('admin');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Quick Add Form State
  const [quickTitle, setQuickTitle] = useState('');
  const [quickType, setQuickType] = useState<CalendarEventType>('TODO');
  const [quickAudience, setQuickAudience] = useState<CalendarAudience>('admin');
  const [quickTime, setQuickTime] = useState('09:00');
  const [quickDescription, setQuickDescription] = useState('');

  // Edit Modal State
  const [editingItem, setEditingItem] = useState<UnifiedCalendarItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editType, setEditType] = useState<CalendarEventType>('TODO');
  const [editAudience, setEditAudience] = useState<CalendarAudience>('admin');
  const [editTime, setEditTime] = useState('09:00');
  const [editDescription, setEditDescription] = useState('');

  // Fetch unified month events (filtered by target audience when Admin)
  const { data: monthData, isLoading, isRefetching } = useQuery({
    queryKey: ['calendarMonth', currentYear, currentMonth, isAdmin ? audienceFilter : 'personal'],
    queryFn: () =>
      calendarService.getEventsForMonth(
        currentYear,
        currentMonth,
        isAdmin ? audienceFilter : undefined
      ),
  });

  const events: UnifiedCalendarItem[] = monthData?.events || [];

  // Mutations
  const createMutation = useMutation({
    mutationFn: (payload: CreateCalendarEventPayload) => calendarService.createEvent(payload),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['calendarMonth', currentYear, currentMonth] });
      setQuickTitle('');
      setQuickDescription('');
      const createdAudience = created?.audience || quickAudience;
      const targetMeta = getAudienceBadgeMeta(createdAudience);
      setFeedback({
        type: 'success',
        message:
          isAdmin && createdAudience !== 'admin'
            ? `Activity scheduled for ${targetMeta.label}!`
            : 'Activity added to your calendar!',
      });
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || err.message || 'Failed to add activity',
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateCalendarEventPayload }) =>
      calendarService.updateEvent(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['calendarMonth', currentYear, currentMonth] });
      setEditingItem(null);
      setFeedback({ type: 'success', message: 'Calendar event updated successfully.' });
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || err.message || 'Failed to update event',
      });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (id: string) => calendarService.toggleCompletion(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['calendarMonth', currentYear, currentMonth] });
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || err.message || 'Failed to toggle status',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => calendarService.deleteEvent(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['calendarMonth', currentYear, currentMonth] });
      setFeedback({ type: 'success', message: 'Event deleted from calendar.' });
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || err.message || 'Failed to delete event',
      });
    },
  });

  // Calendar calculations
  const daysInMonth = new Date(currentYear, currentMonth, 0).getDate();
  const firstDayOfWeek = new Date(currentYear, currentMonth - 1, 1).getDay(); // 0 = Sun

  const prevMonth = () => {
    if (currentMonth === 1) {
      setCurrentMonth(12);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
    setSelectedDay(1);
  };

  const nextMonth = () => {
    if (currentMonth === 12) {
      setCurrentMonth(1);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
    setSelectedDay(1);
  };

  const jumpToToday = () => {
    setCurrentYear(today.getFullYear());
    setCurrentMonth(today.getMonth() + 1);
    setSelectedDay(today.getDate());
  };

  // Group events by day of month
  const eventsByDay = useMemo(() => {
    const map = new Map<number, UnifiedCalendarItem[]>();
    for (const item of events) {
      const d = new Date(item.eventDate);
      if (d.getFullYear() === currentYear && d.getMonth() + 1 === currentMonth) {
        const dayNum = d.getDate();
        if (!map.has(dayNum)) map.set(dayNum, []);
        map.get(dayNum)!.push(item);
      }
    }
    return map;
  }, [events, currentYear, currentMonth]);

  // Selected day items
  const selectedDayItems = useMemo(() => {
    return eventsByDay.get(selectedDay) || [];
  }, [eventsByDay, selectedDay]);

  // Handle Quick Add Submit
  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;

    // Combine current year, month, selectedDay with quickTime
    const [hours, minutes] = quickTime.split(':').map(Number);
    const eventDate = new Date(currentYear, currentMonth - 1, selectedDay, hours || 9, minutes || 0);

    createMutation.mutate({
      title: quickTitle.trim(),
      description: quickDescription.trim() || undefined,
      eventDate: eventDate.toISOString(),
      eventType: quickType,
      audience: isAdmin ? quickAudience : 'admin',
      isCompleted: false,
    });
  };

  const openEditModal = (item: UnifiedCalendarItem) => {
    const dt = item.eventDate ? new Date(item.eventDate) : new Date();
    const hh = String(dt.getHours()).padStart(2, '0');
    const mm = String(dt.getMinutes()).padStart(2, '0');
    setEditingItem(item);
    setEditTitle(item.title);
    setEditType(item.eventType);
    setEditAudience(item.audience || 'admin');
    setEditTime(`${hh}:${mm}`);
    setEditDescription(item.description || '');
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !editTitle.trim()) return;

    const baseDate = editingItem.eventDate ? new Date(editingItem.eventDate) : new Date();
    const [hours, minutes] = editTime.split(':').map(Number);
    const updatedDate = new Date(
      baseDate.getFullYear(),
      baseDate.getMonth(),
      baseDate.getDate(),
      hours || 9,
      minutes || 0
    );

    updateMutation.mutate({
      id: editingItem.id,
      payload: {
        title: editTitle.trim(),
        description: editDescription.trim() || undefined,
        eventDate: updatedDate.toISOString(),
        eventType: editType,
        ...(isAdmin ? { audience: editAudience } : {}),
      },
    });
  };

  const getEventBadgeClass = (type: CalendarEventType) => {
    switch (type) {
      case 'EXAM':
        return 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25';
      case 'DEADLINE':
        return 'bg-rose-100 text-rose-900 border-rose-300 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/25';
      case 'MEETING':
        return 'bg-purple-100 text-purple-900 border-purple-300 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/25';
      case 'TODO':
      default:
        return 'bg-sky-100 text-sky-900 border-sky-300 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/25';
    }
  };

  const isTodayCell = (day: number) => {
    return (
      today.getFullYear() === currentYear &&
      today.getMonth() + 1 === currentMonth &&
      today.getDate() === day
    );
  };

  // Month Statistics
  const stats = useMemo(() => {
    let todos = 0;
    let completed = 0;
    let exams = 0;
    let deadlines = 0;

    for (const ev of events) {
      if (ev.eventType === 'TODO') {
        todos++;
        if (ev.isCompleted) completed++;
      } else if (ev.eventType === 'EXAM') {
        exams++;
      } else if (ev.eventType === 'DEADLINE') {
        deadlines++;
      }
    }
    return { total: events.length, todos, completed, exams, deadlines };
  }, [events]);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Page Header & Month Toolbar */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border-2 border-border bg-card p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-heading">
            To-Do Calendar &amp; Academic Deadlines
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-text">
            Manage personal to-dos, exams, FYP milestone deadlines, and scheduled meetings in one place.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            onClick={jumpToToday}
            variant="outline"
            size="sm"
            className="h-9 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-heading hover:bg-bg"
          >
            Today
          </Button>
          <div className="flex items-center rounded-lg border border-border bg-bg/50 p-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={prevMonth}
              className="h-7 w-7 p-0 text-heading hover:bg-card"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="min-w-[130px] px-3 text-center text-xs sm:text-sm font-bold text-heading">
              {MONTH_NAMES[currentMonth - 1]} {currentYear}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={nextMonth}
              className="h-7 w-7 p-0 text-heading hover:bg-card"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Admin Audience Visibility Filter Bar */}
      {isAdmin && (
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-heading">
            <Filter className="h-4 w-4 text-main" />
            <span>Audience View:</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {AUDIENCE_OPTIONS.map((opt) => {
              const active = audienceFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setAudienceFilter(opt.value);
                    setQuickAudience(opt.value);
                  }}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer border',
                    active
                      ? 'bg-main text-white border-main shadow-xs'
                      : 'bg-bg/70 text-text border-border hover:text-heading hover:bg-bg'
                  )}
                >
                  {opt.value === 'both' ? 'Both (Students & Teachers)' : opt.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-sky-50 text-sky-600 dark:bg-blue-500/15 dark:text-blue-400 dark:border dark:border-blue-500/20">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Month Total</p>
              <p className="text-xl font-black text-slate-800">{stats.total}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600 dark:bg-purple-500/15 dark:text-purple-400 dark:border dark:border-purple-500/20">
              <ListTodo className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Pending Tasks</p>
              <p className="text-xl font-black text-slate-800">{stats.todos - stats.completed}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400 dark:border dark:border-rose-500/20">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Deadlines & Exams</p>
              <p className="text-xl font-black text-slate-800">{stats.deadlines + stats.exams}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border dark:border-emerald-500/20">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-slate-400 uppercase">Completed To-Dos</p>
              <p className="text-xl font-black text-emerald-600">{stats.completed}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-4 rounded-xl flex items-center justify-between text-xs sm:text-sm font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25'
              : 'bg-rose-50 text-rose-800 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/25'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-600">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Calendar View & Day Side Panel Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: 2-column Month Grid */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h2 className="text-base sm:text-lg font-bold text-slate-800 flex items-center gap-2">
              <CalendarIcon className="h-5 w-5 text-sky-600" />
              <span>
                {MONTH_NAMES[currentMonth - 1]} {currentYear}
              </span>
            </h2>
            {isRefetching && (
              <span className="text-xs text-sky-600 animate-pulse font-medium">Syncing...</span>
            )}
          </div>

          {/* Weekday Header */}
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-slate-400 uppercase py-1">
            {WEEKDAY_NAMES.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          {/* Calendar Grid Cells */}
          {isLoading ? (
            <div className="p-16 text-center text-slate-400">
              <CalendarIcon className="h-8 w-8 mx-auto text-sky-600 animate-bounce mb-2" />
              <p className="text-xs font-semibold">Loading calendar schedule...</p>
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {/* Previous month filler cells */}
              {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
                <div
                  key={`empty-${idx}`}
                  className="min-h-[70px] sm:min-h-[95px] p-1.5 rounded-xl bg-slate-50/50 border border-transparent opacity-30"
                />
              ))}

              {/* Current month day cells */}
              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const dayNum = idx + 1;
                const dayEvents = eventsByDay.get(dayNum) || [];
                const isSelected = selectedDay === dayNum;
                const isToday = isTodayCell(dayNum);

                const hasExam = dayEvents.some((e) => e.eventType === 'EXAM');
                const hasDeadline = dayEvents.some((e) => e.eventType === 'DEADLINE');
                const hasMeeting = dayEvents.some((e) => e.eventType === 'MEETING');
                const hasTodo = dayEvents.some((e) => e.eventType === 'TODO');

                return (
                  <div
                    key={`day-${dayNum}`}
                    onClick={() => setSelectedDay(dayNum)}
                    className={`min-h-[70px] sm:min-h-[95px] p-1.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between group ${
                      isSelected
                        ? 'border-sky-500 bg-sky-50/40 dark:bg-blue-500/15 shadow-sm ring-2 ring-sky-500/20'
                        : 'border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/60 dark:border-border dark:bg-card dark:hover:border-white/20 dark:hover:bg-[#171717]'
                    }`}
                  >
                    {/* Day Number & Today indicator */}
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-bold h-6 w-6 rounded-full flex items-center justify-center transition-colors ${
                          isToday
                            ? 'bg-main text-white font-extrabold shadow'
                            : isSelected
                            ? 'bg-main/10 text-main dark:bg-blue-500/20 dark:text-blue-300'
                            : 'text-slate-700'
                        }`}
                      >
                        {dayNum}
                      </span>

                      {/* Event Type Dot Indicators */}
                      <div className="flex items-center gap-1">
                        {hasExam && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" title="Exam" />}
                        {hasDeadline && <span className="h-1.5 w-1.5 rounded-full bg-rose-500" title="Deadline" />}
                        {hasMeeting && <span className="h-1.5 w-1.5 rounded-full bg-purple-500" title="Meeting" />}
                        {hasTodo && <span className="h-1.5 w-1.5 rounded-full bg-sky-500" title="To-Do" />}
                      </div>
                    </div>

                    {/* Preview Event Snippets (Desktop) */}
                    <div className="space-y-1 mt-1 hidden sm:block">
                      {dayEvents.slice(0, 2).map((ev) => (
                        <div
                          key={ev.id}
                          className={`text-[10px] px-1.5 py-0.5 rounded truncate font-medium border ${getEventBadgeClass(
                            ev.eventType
                          )} ${ev.isCompleted ? 'line-through opacity-60' : ''}`}
                        >
                          {!isAdmin && ev.isAdminIssued ? `[Admin] ${ev.title}` : ev.title}
                        </div>
                      ))}
                      {dayEvents.length > 2 && (
                        <span className="text-[9px] text-slate-400 font-bold block pl-1">
                          +{dayEvents.length - 2} more
                        </span>
                      )}
                    </div>

                    {/* Mobile Badge Counter */}
                    <div className="sm:hidden mt-auto">
                      {dayEvents.length > 0 && (
                        <span className="text-[10px] font-bold text-sky-700 bg-sky-100 dark:bg-blue-500/20 dark:text-blue-300 px-1.5 py-0.5 rounded-md">
                          {dayEvents.length}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Selected Day Details & Quick Add Panel */}
        <div className="space-y-5">
          {/* Day Activities Card */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  {MONTH_NAMES[currentMonth - 1]} {selectedDay}, {currentYear}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {selectedDayItems.length} activities scheduled
                </p>
              </div>
              <Badge className="bg-sky-100 text-sky-800 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/30 text-[10px]">Day Details</Badge>
            </div>

            {/* List of day activities */}
            <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
              {selectedDayItems.length === 0 ? (
                <div className="p-8 text-center text-slate-400 border border-dashed border-slate-200 rounded-xl">
                  <ListTodo className="h-6 w-6 mx-auto text-slate-300 mb-1" />
                  <p className="text-xs font-semibold">No activities for this day</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">Use the quick add form below to schedule a to-do.</p>
                </div>
              ) : (
                selectedDayItems.map((item) => {
                  const isOwnPersonal = !item.isAutoSynced && !item.isAdminIssued;
                  const canModify = isAdmin ? !item.isAutoSynced : isOwnPersonal;
                  const audienceMeta = getAudienceBadgeMeta(item.audience);
                  const timeStr = item.eventDate
                    ? new Date(item.eventDate).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '';

                  return (
                    <div
                      key={item.id}
                      className={`p-3 rounded-xl border transition-all space-y-1.5 ${
                        item.isCompleted
                          ? 'bg-slate-50/80 border-slate-200 dark:bg-[#1a1a1a] dark:border-border opacity-75'
                          : item.eventType === 'EXAM'
                          ? 'bg-amber-50/50 border-amber-200 dark:bg-amber-500/10 dark:border-amber-500/25'
                          : item.eventType === 'DEADLINE'
                          ? 'bg-rose-50/50 border-rose-200 dark:bg-rose-500/10 dark:border-rose-500/25'
                          : item.eventType === 'MEETING'
                          ? 'bg-purple-50/50 border-purple-200 dark:bg-purple-500/10 dark:border-purple-500/25'
                          : 'bg-white border-slate-200 dark:bg-card dark:border-border'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2 flex-1">
                          {canModify ? (
                            <input
                              type="checkbox"
                              checked={item.isCompleted}
                              onChange={() => toggleMutation.mutate(item.id)}
                              className="mt-0.5 h-4 w-4 text-sky-600 rounded cursor-pointer"
                            />
                          ) : item.isAdminIssued ? (
                            <ShieldCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                          ) : item.eventType === 'EXAM' ? (
                            <GraduationCap className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                          ) : item.eventType === 'MEETING' ? (
                            <Users className="h-4 w-4 text-purple-600 shrink-0 mt-0.5" />
                          ) : (
                            <Clock className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                          )}

                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h4
                                className={`text-xs font-bold text-slate-900 dark:text-heading ${
                                  item.isCompleted ? 'line-through text-slate-500' : ''
                                }`}
                              >
                                {item.title}
                              </h4>
                              {!isAdmin && item.isAdminIssued && (
                                <Badge
                                  variant="outline"
                                  className="text-[9px] px-1.5 py-0 bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/25"
                                >
                                  Admin
                                </Badge>
                              )}
                            </div>
                            {item.description && (
                              <p className="text-[11px] text-slate-500 dark:text-text line-clamp-2 mt-0.5">
                                {item.description}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Edit & Delete actions */}
                        {canModify && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="text-slate-400 hover:text-main p-1 rounded cursor-pointer"
                              title="Edit event"
                              aria-label="Edit event"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm('Delete this event?')) {
                                  deleteMutation.mutate(item.id);
                                }
                              }}
                              className="text-slate-400 hover:text-rose-600 p-1 rounded cursor-pointer"
                              title="Delete to-do"
                              aria-label="Delete to-do"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Footer Metadata */}
                      <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] text-slate-400 pt-1 border-t border-slate-100 dark:border-border">
                        <span className="flex items-center gap-1 font-medium">
                          <Clock className="h-3 w-3" />
                          {timeStr}
                        </span>

                        <div className="flex flex-wrap items-center gap-1">
                          {isAdmin && !item.isAutoSynced && (
                            <Badge
                              variant="outline"
                              className={`text-[9px] px-1.5 py-0 ${audienceMeta.classes}`}
                            >
                              {audienceMeta.label}
                            </Badge>
                          )}
                          <Badge
                            variant="outline"
                            className={`text-[9px] px-1.5 py-0 ${getEventBadgeClass(item.eventType)}`}
                          >
                            {item.isAutoSynced
                              ? `${item.eventType} (Synced)`
                              : item.eventType}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Quick Add To-Do / Deadline Form */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <Plus className="h-4 w-4 text-sky-600" />
              <h3 className="font-bold text-slate-800 text-xs">
                Quick Add for {MONTH_NAMES[currentMonth - 1]} {selectedDay}
              </h3>
            </div>

            <form onSubmit={handleQuickAdd} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Complete Lab 4 Report"
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-sky-500 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Type</label>
                  <select
                    value={quickType}
                    onChange={(e) => setQuickType(e.target.value as CalendarEventType)}
                    className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-sky-500 text-xs bg-white"
                  >
                    <option value="TODO">Personal To-Do</option>
                    <option value="DEADLINE">Deadline</option>
                    <option value="MEETING">Meeting</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-heading mb-1">Time</label>
                  <input
                    type="time"
                    value={quickTime}
                    onChange={(e) => setQuickTime(e.target.value)}
                    className="w-full p-2 border border-slate-300 dark:border-border rounded-lg focus:ring-2 focus:ring-sky-500 text-xs bg-white dark:bg-[#1a1a1a] dark:text-heading"
                  />
                </div>
              </div>

              {isAdmin && (
                <div>
                  <label
                    htmlFor="quick-audience"
                    className="block font-semibold text-slate-700 dark:text-heading mb-1"
                  >
                    Target Audience (Visible To)
                  </label>
                  <select
                    id="quick-audience"
                    value={quickAudience}
                    onChange={(e) => setQuickAudience(e.target.value as CalendarAudience)}
                    className="w-full p-2 border border-slate-300 dark:border-border rounded-lg focus:ring-2 focus:ring-sky-500 text-xs bg-white dark:bg-[#1a1a1a] dark:text-heading"
                  >
                    {AUDIENCE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 dark:text-heading mb-1">Notes (Optional)</label>
                <textarea
                  rows={2}
                  placeholder="Add specific details or deliverables..."
                  value={quickDescription}
                  onChange={(e) => setQuickDescription(e.target.value)}
                  className="w-full p-2 border border-slate-300 dark:border-border rounded-lg focus:ring-2 focus:ring-sky-500 text-xs dark:bg-[#1a1a1a] dark:text-heading"
                />
              </div>

              <Button
                type="submit"
                disabled={createMutation.isPending || !quickTitle.trim()}
                className="w-full bg-main hover:bg-main-hover text-white text-xs font-semibold h-9"
              >
                {createMutation.isPending ? 'Scheduling...' : 'Add Activity to Calendar'}
              </Button>
            </form>
          </div>
        </div>
      </div>

      {/* Edit Event Modal */}
      <FormModal
        isOpen={Boolean(editingItem)}
        title="Edit Calendar Event"
        subtitle="Update schedule details and audience visibility"
        icon={<Pencil className="h-4 w-4 text-main" />}
        onClose={() => setEditingItem(null)}
        maxWidthClass="max-w-md"
      >
          <form onSubmit={handleEditSubmit} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-heading mb-1">Title *</label>
              <input
                type="text"
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full p-2 border border-border rounded-lg bg-card dark:bg-[#1a1a1a] text-heading text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-heading mb-1">Type</label>
                <select
                  value={editType}
                  onChange={(e) => setEditType(e.target.value as CalendarEventType)}
                  className="w-full p-2 border border-border rounded-lg bg-card dark:bg-[#1a1a1a] text-heading text-xs"
                >
                  <option value="TODO">Personal To-Do</option>
                  <option value="DEADLINE">Deadline</option>
                  <option value="MEETING">Meeting</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-heading mb-1">Time</label>
                <input
                  type="time"
                  value={editTime}
                  onChange={(e) => setEditTime(e.target.value)}
                  className="w-full p-2 border border-border rounded-lg bg-card dark:bg-[#1a1a1a] text-heading text-xs"
                />
              </div>
            </div>

            {isAdmin && (
              <div>
                <label
                  htmlFor="edit-audience"
                  className="block font-semibold text-heading mb-1"
                >
                  Target Audience (Visible To)
                </label>
                <select
                  id="edit-audience"
                  value={editAudience}
                  onChange={(e) => setEditAudience(e.target.value as CalendarAudience)}
                  className="w-full p-2 border border-border rounded-lg bg-card dark:bg-[#1a1a1a] text-heading text-xs"
                >
                  {AUDIENCE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block font-semibold text-heading mb-1">Notes (Optional)</label>
              <textarea
                rows={2}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="w-full p-2 border border-border rounded-lg bg-card dark:bg-[#1a1a1a] text-heading text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditingItem(null)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={updateMutation.isPending || !editTitle.trim()}
                className="bg-main hover:bg-main-hover text-white text-xs"
              >
                {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </FormModal>
    </div>
  );
};
