import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldBan, ShieldCheck } from 'lucide-react';
import { BlockedUserEntry, userService } from '../../services/userService.js';
import { FormModal } from './FormModal.js';
import { cn } from '../../utils/cn.js';

const DISABLED_BTN_CLASSES =
  'disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700';

export interface StudentBlockToggleProps {
  studentId: string;
  studentName?: string;
  initialBlocked?: boolean;
  reason?: string;
  compact?: boolean;
  showBlockedBadge?: boolean;
  onStatusChange?: (isBlocked: boolean, message: string) => void;
}

export const StudentBlockToggle: React.FC<StudentBlockToggleProps> = ({
  studentId,
  studentName,
  initialBlocked = false,
  reason = 'Blocked by supervisor',
  compact = false,
  showBlockedBadge = true,
  onStatusChange,
}) => {
  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [optimisticBlocked, setOptimisticBlocked] = useState<boolean | null>(null);

  const { data: blockedUsers } = useQuery({
    queryKey: ['blockedUsers'],
    queryFn: () => userService.getBlockedUsers(),
    staleTime: 10000,
  });

  const isBlocked =
    optimisticBlocked !== null
      ? optimisticBlocked
      : blockedUsers !== undefined
        ? blockedUsers.some((entry) => entry.userId === studentId)
        : Boolean(initialBlocked);

  const syncAfterChange = (nextBlocked: boolean) => {
    setOptimisticBlocked(nextBlocked);
    queryClient.setQueryData<BlockedUserEntry[]>(['blockedUsers'], (prev) => {
      const list = prev || [];
      if (nextBlocked) {
        if (list.some((b) => b.userId === studentId)) return list;
        const nameParts = (studentName || 'Student').trim().split(/\s+/);
        return [
          {
            blockId: `temp-${studentId}`,
            userId: studentId,
            firstName: nameParts[0] || 'Student',
            lastName: nameParts.slice(1).join(' '),
            email: '',
            role: 'STUDENT',
            reason,
            blockedAt: new Date().toISOString(),
          },
          ...list,
        ];
      }
      return list.filter((b) => b.userId !== studentId);
    });

    queryClient.invalidateQueries({ queryKey: ['blockedUsers'] });
    queryClient.invalidateQueries({ queryKey: ['teacherGroupedProposals'] });
    queryClient.invalidateQueries({ queryKey: ['teacherProposalDetail'] });
    queryClient.invalidateQueries({ queryKey: ['studentProfile', studentId] });
  };

  const blockMutation = useMutation({
    mutationFn: () => userService.blockUser(studentId, reason),
    onSuccess: () => {
      syncAfterChange(true);
      setConfirmOpen(false);
      setModalError(null);
      onStatusChange?.(
        true,
        `${studentName || 'Student'} blocked. You can unblock them anytime.`
      );
    },
    onError: (err: any) => {
      setModalError(err?.response?.data?.message || 'Unable to block student.');
    },
  });

  const unblockMutation = useMutation({
    mutationFn: () => userService.unblockUser(studentId),
    onSuccess: () => {
      syncAfterChange(false);
      onStatusChange?.(false, `${studentName || 'Student'} has been unblocked.`);
    },
    onError: (err: any) => {
      onStatusChange?.(
        true,
        err?.response?.data?.message || 'Unable to unblock student.'
      );
    },
  });

  if (!studentId) return null;

  return (
    <>
      <div className="inline-flex items-center gap-2 shrink-0">
        {isBlocked ? (
          <>
            {showBlockedBadge && (
              <span className="inline-flex items-center gap-1 rounded-full border border-danger/25 bg-danger/10 px-2.5 py-0.5 text-[11px] font-semibold text-danger">
                <ShieldBan className="h-3 w-3" />
                <span>Blocked</span>
              </span>
            )}
            <button
              type="button"
              disabled={unblockMutation.isPending}
              onClick={() => unblockMutation.mutate()}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg border border-border bg-card font-semibold text-heading transition-colors hover:border-success/40 hover:text-success cursor-pointer',
                compact ? 'h-8 px-2.5 text-xs' : 'h-8 px-3 text-xs',
                DISABLED_BTN_CLASSES
              )}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{unblockMutation.isPending ? 'Unblocking...' : 'Unblock Student'}</span>
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={blockMutation.isPending}
            onClick={() => {
              setModalError(null);
              setConfirmOpen(true);
            }}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg border border-border bg-card font-medium text-text transition-colors hover:border-danger/40 hover:text-danger cursor-pointer',
              compact ? 'h-8 px-2.5 text-xs' : 'h-8 px-3 text-xs',
              DISABLED_BTN_CLASSES
            )}
          >
            <ShieldBan className="h-3.5 w-3.5" />
            <span>Block Student</span>
          </button>
        )}
      </div>

      {confirmOpen && (
        <FormModal
          isOpen={confirmOpen}
          onClose={() => !blockMutation.isPending && setConfirmOpen(false)}
          title={`Block ${studentName || 'Student'}?`}
          maxWidthClass="max-w-sm"
        >
          <div className="space-y-4 text-xs">
            <p className="text-text leading-relaxed">
              Once blocked, {studentName || 'this student'} will not see you in the supervisor directory and cannot send you proposals. You can unblock them anytime from here or Settings.
            </p>
            {modalError && <p className="font-medium text-danger">{modalError}</p>}
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="h-9 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={blockMutation.isPending}
                onClick={() => blockMutation.mutate()}
                className={cn(
                  'h-9 rounded-lg bg-danger px-4 text-xs font-semibold text-white hover:opacity-90 cursor-pointer',
                  DISABLED_BTN_CLASSES
                )}
              >
                {blockMutation.isPending ? 'Blocking...' : 'Confirm Block'}
              </button>
            </div>
          </div>
        </FormModal>
      )}
    </>
  );
};
