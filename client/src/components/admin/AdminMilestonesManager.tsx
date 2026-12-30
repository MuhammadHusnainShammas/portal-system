import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Calendar,
  CheckCircle2,
  Clock,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { workspaceService } from '../../services/workspaceService.js';
import { FypPhase, IMilestoneTemplate } from '../../types/workspace.js';
import { cn } from '../../utils/cn.js';

const toDateInputValue = (iso?: string): string => {
  if (!iso) return '';
  return new Date(iso).toISOString().split('T')[0];
};

const toEndOfDayIso = (dateInput: string): string => {
  const [y, m, d] = dateInput.split('-').map(Number);
  if (!y || !m || !d) return new Date(dateInput).toISOString();
  const dt = new Date(y, m - 1, d, 23, 59, 59, 999);
  return dt.toISOString();
};

const formatDateShort = (iso?: string): string => {
  if (!iso) return 'No date';
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export const AdminMilestonesManager: React.FC = () => {
  const queryClient = useQueryClient();

  const [activePhase, setActivePhase] = useState<FypPhase>('FYP_1');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<IMilestoneTemplate | null>(null);
  const [phase, setPhase] = useState<FypPhase>('FYP_1');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [submitTo, setSubmitTo] = useState('');
  const [templateRef, setTemplateRef] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<IMilestoneTemplate | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  };

  const { data: templates = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['adminMilestoneTemplates'],
    queryFn: () => workspaceService.getMilestoneTemplates(),
  });

  const phaseCounts = useMemo(
    () => ({
      FYP_1: templates.filter((t) => (t.phase || 'FYP_1') === 'FYP_1').length,
      FYP_2: templates.filter((t) => t.phase === 'FYP_2').length,
    }),
    [templates]
  );

  const sortedTemplates = useMemo(
    () =>
      templates
        .filter((t) => (t.phase || 'FYP_1') === activePhase)
        .sort(
          (a, b) =>
            (a.order || 0) - (b.order || 0) ||
            new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
        ),
    [templates, activePhase]
  );

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['adminMilestoneTemplates'] });
    queryClient.invalidateQueries({ queryKey: ['myStudentWorkspace'] });
    queryClient.invalidateQueries({ queryKey: ['supervisorWorkspaces'] });
    queryClient.invalidateQueries({ queryKey: ['workspaceDetail'] });
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        phase,
        title: title.trim(),
        description: description.trim(),
        submitTo: submitTo.trim(),
        templateRef: templateRef.trim(),
        dueDate: toEndOfDayIso(dueDate),
        isActive,
      };
      if (editing) {
        return workspaceService.updateMilestoneTemplate(editing.id || editing._id || '', payload);
      }
      return workspaceService.createMilestoneTemplate({
        ...payload,
        order:
          templates.filter((t) => (t.phase || 'FYP_1') === phase).length + 1,
      });
    },
    onSuccess: () => {
      invalidateAll();
      setModalOpen(false);
      setEditing(null);
      setActivePhase(phase);
      showToast('success', editing ? 'Global milestone updated.' : 'Global milestone created.');
    },
    onError: (err: any) => {
      showToast('error', err?.response?.data?.message || 'Unable to save milestone template.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => workspaceService.deleteMilestoneTemplate(id),
    onSuccess: () => {
      invalidateAll();
      setDeleteTarget(null);
      showToast('success', 'Global milestone deleted.');
    },
    onError: (err: any) => {
      showToast('error', err?.response?.data?.message || 'Unable to delete milestone.');
    },
  });

  const reorderMutation = useMutation({
    mutationFn: (orderedIds: string[]) =>
      workspaceService.reorderMilestoneTemplates(orderedIds, activePhase),
    onSuccess: () => {
      invalidateAll();
      showToast('success', 'Milestone sequence updated.');
    },
    onError: (err: any) => {
      showToast('error', err?.response?.data?.message || 'Unable to reorder milestones.');
    },
  });

  const openCreate = () => {
    setEditing(null);
    setPhase(activePhase);
    setTitle('');
    setDescription('');
    setSubmitTo('');
    setTemplateRef('');
    setDueDate(new Date().toISOString().split('T')[0]);
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (tpl: IMilestoneTemplate) => {
    setEditing(tpl);
    setPhase(tpl.phase || 'FYP_1');
    setTitle(tpl.title);
    setDescription(tpl.description || '');
    setSubmitTo(tpl.submitTo || '');
    setTemplateRef(tpl.templateRef || '');
    setDueDate(toDateInputValue(tpl.dueDate));
    setIsActive(tpl.isActive !== false);
    setModalOpen(true);
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= sortedTemplates.length) return;
    const copy = [...sortedTemplates];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, moved);
    const orderedIds = copy.map((m) => m.id || m._id || '');
    reorderMutation.mutate(orderedIds);
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar Card */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border-2 border-border bg-card p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-bold text-heading">
            Global University FYP Milestones &amp; Deadlines
          </h2>
          <p className="mt-0.5 text-xs text-text">
            Define official FYP stage deadlines across all student projects. Students can mark stages
            as done, while supervisors monitor progress read-only.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-main px-4 text-xs font-semibold text-white transition-colors hover:bg-main-hover cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Milestone</span>
        </button>
      </div>

      {/* Phase Switcher Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="FYP Phase Filter"
          className="inline-flex rounded-xl border border-border bg-bg p-1"
        >
          {(
            [
              { id: 'FYP_1', label: 'FYP I (7th Semester)', count: phaseCounts.FYP_1 },
              { id: 'FYP_2', label: 'FYP II (8th Semester)', count: phaseCounts.FYP_2 },
            ] as const
          ).map((tab) => {
            const selected = activePhase === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActivePhase(tab.id)}
                className={cn(
                  'inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                  selected ? 'bg-card text-heading shadow-xs' : 'text-text hover:text-heading'
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 text-[10px] font-bold',
                    selected ? 'bg-main/15 text-main' : 'bg-card text-text'
                  )}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Color Legend */}
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-bg/60 px-4 py-2.5 text-xs">
        <span className="font-semibold text-heading">Timeline Color Rules:</span>
        <span className="inline-flex items-center gap-1.5 font-medium text-success">
          <span className="h-2.5 w-2.5 rounded-full bg-success" />
          Completed (Green)
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-pending">
          <span className="h-2.5 w-2.5 rounded-full bg-pending" />
          Pending / Upcoming (Orange)
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-danger">
          <span className="h-2.5 w-2.5 rounded-full bg-danger" />
          Overdue (Red)
        </span>
      </div>

      {/* Milestones List */}
      <div className="rounded-xl border-2 border-border bg-card shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-lg bg-bg" />
            ))}
          </div>
        ) : isError ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-xs text-danger font-semibold">Failed to load milestone templates.</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="h-8 rounded-lg bg-main px-3 text-xs font-semibold text-white cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : sortedTemplates.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Clock className="mx-auto h-8 w-8 text-text/60" />
            <p className="text-sm font-semibold text-heading">No Global FYP Milestones Defined</p>
            <p className="text-xs text-text">
              Add official university milestones to track student and supervisor project timelines.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-bg/70 text-[11px] font-bold uppercase tracking-wider text-text">
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Milestone Title &amp; Description</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3">Deadline Status</th>
                  <th className="px-4 py-3">Visibility</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sortedTemplates.map((tpl, idx) => {
                  const id = tpl.id || tpl._id || '';
                  const isPast = new Date(tpl.dueDate).getTime() < Date.now();
                  return (
                    <tr key={id} className="hover:bg-bg/40 transition-colors">
                      <td className="px-4 py-3.5 align-top">
                        <div className="flex items-center gap-1.5">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-main/10 text-[11px] font-bold text-main">
                            {idx + 1}
                          </span>
                          <div className="flex flex-col gap-0.5">
                            <button
                              type="button"
                              disabled={idx === 0 || reorderMutation.isPending}
                              onClick={() => moveItem(idx, -1)}
                              aria-label="Move up"
                              className="rounded p-0.5 text-text hover:bg-bg hover:text-heading disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === sortedTemplates.length - 1 || reorderMutation.isPending}
                              onClick={() => moveItem(idx, 1)}
                              aria-label="Move down"
                              className="rounded p-0.5 text-text hover:bg-bg hover:text-heading disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 max-w-md align-top">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-bold text-heading text-xs">{tpl.title}</p>
                          {tpl.templateRef && (
                            <span className="rounded-full bg-main/10 px-2 py-0.5 text-[10px] font-semibold text-main">
                              {tpl.templateRef}
                            </span>
                          )}
                        </div>
                        {tpl.description && (
                          <p className="mt-1 text-[11px] text-text leading-relaxed">
                            {tpl.description}
                          </p>
                        )}
                        {tpl.submitTo && (
                          <p className="mt-1 text-[10px] font-semibold text-heading/75">
                            Submit to: {tpl.submitTo}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap align-top">
                        <span className="inline-flex items-center gap-1.5 font-medium text-heading">
                          <Calendar className="h-3.5 w-3.5 text-main" />
                          {formatDateShort(tpl.dueDate)}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap align-top">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                            isPast
                              ? 'bg-danger/10 text-danger'
                              : 'bg-pending/10 text-pending'
                          )}
                        >
                          <span
                            className={cn(
                              'h-1.5 w-1.5 rounded-full',
                              isPast ? 'bg-danger' : 'bg-pending'
                            )}
                          />
                          {isPast ? 'Past Deadline' : 'Upcoming'}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap align-top">
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                            tpl.isActive !== false
                              ? 'bg-success/10 text-success'
                              : 'bg-bg text-text'
                          )}
                        >
                          {tpl.isActive !== false ? 'Active' : 'Hidden'}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap align-top">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(tpl)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-[11px] font-semibold text-heading hover:bg-bg cursor-pointer"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeleteTarget(tpl)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-danger/20 bg-card text-danger hover:bg-danger/10 cursor-pointer"
                            aria-label="Delete milestone"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-heading">
                {editing ? 'Edit Global Milestone' : 'Create Global Milestone'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-text hover:bg-bg hover:text-heading cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-heading">FYP Phase *</label>
                <select
                  value={phase}
                  onChange={(e) => setPhase(e.target.value as FypPhase)}
                  className="h-9 w-full rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-heading"
                >
                  <option value="FYP_1">FYP I (7th Semester)</option>
                  <option value="FYP_2">FYP II (8th Semester)</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-heading">Milestone Title *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Complete Project Report — Soft Copy"
                  className="h-9 w-full rounded-lg border border-border px-3 text-xs text-heading"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-heading">Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Explain deliverables or submission expectations for students..."
                  className="w-full rounded-lg border border-border p-2.5 text-xs text-heading"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-heading">
                    Submit To <span className="font-normal text-text">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={submitTo}
                    onChange={(e) => setSubmitTo(e.target.value)}
                    placeholder="e.g. Project Coordinator"
                    className="h-9 w-full rounded-lg border border-border px-3 text-xs text-heading"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-heading">
                    Template Ref <span className="font-normal text-text">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={templateRef}
                    onChange={(e) => setTemplateRef(e.target.value)}
                    placeholder="e.g. Template-08"
                    className="h-9 w-full rounded-lg border border-border px-3 text-xs text-heading"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-heading">Due Date *</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-border px-2.5 text-xs text-heading"
                  />
                </div>

                <div className="flex items-end pb-1">
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="h-4 w-4 rounded border-border accent-main"
                    />
                    <span className="font-semibold text-heading">Active in student timelines</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-9 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={title.trim().length < 2 || !dueDate || saveMutation.isPending}
                onClick={() => saveMutation.mutate()}
                className="h-9 rounded-lg bg-main px-4 text-xs font-semibold text-white hover:bg-main-hover cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700"
              >
                {saveMutation.isPending ? 'Saving...' : 'Save Milestone'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-heading">Delete Global Milestone?</h3>
            <p className="text-xs leading-relaxed text-text">
              Are you sure you want to remove <strong className="text-heading">{deleteTarget.title}</strong>?
              It will be removed from all student and supervisor project timelines.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-9 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(deleteTarget.id || deleteTarget._id || '')}
                className="h-9 rounded-lg bg-danger px-4 text-xs font-semibold text-white hover:opacity-90 cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700"
              >
                {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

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
