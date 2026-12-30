import React from 'react';
import { Link } from 'react-router-dom';
import { Users } from 'lucide-react';
import { FormModal } from '../shared/FormModal.js';
import { UserAvatar } from '../shared/UserAvatar.js';
import { FypConversation } from '../../types/fypChat.js';
import { UserRole } from '../../types/auth.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { getTeacherProfilePath } from '../../services/facultyService.js';
import { getStudentProfilePath } from '../../services/studentService.js';

interface FypGroupInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  conversation: FypConversation | null;
  viewerRole: UserRole;
}

export const FypGroupInfoModal: React.FC<FypGroupInfoModalProps> = ({
  isOpen,
  onClose,
  conversation,
  viewerRole,
}) => {
  const currentUser = useAuthStore((state) => state.user);
  if (!conversation) return null;

  const isProject = conversation.conversationType === 'PROJECT';

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      title="Group Information"
      subtitle={conversation.title}
      icon={
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-main/15 text-main">
          <Users className="h-4 w-4" />
        </span>
      }
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-xl border border-border bg-bg px-3.5 py-2.5 text-xs">
          <span className="font-medium text-text">Conversation Type</span>
          <span className="font-semibold text-heading">
            {isProject ? 'Active Project Group' : 'Proposal Discussion Group'}
          </span>
        </div>

        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-text">
            Participants ({conversation.memberCount})
          </p>

          <div className="space-y-2">
            {conversation.participants.map((member) => {
              const isSupervisor = conversation.supervisor?.id === member.id;
              const isLeader = conversation.teamLeader?.id === member.id;
              const roleLabel = isSupervisor
                ? 'Supervisor'
                : isLeader
                  ? 'Team Leader'
                  : 'Member';

              const profileHref = isSupervisor
                ? getTeacherProfilePath(viewerRole, member.id, currentUser?.id)
                : getStudentProfilePath(viewerRole, member.id, currentUser?.id);
              const metaLine = [member.identifier, member.email].filter(Boolean).join(' • ');

              return (
                <div
                  key={member.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-bg-whole px-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <UserAvatar
                      src={member.avatarUrl}
                      firstName={member.firstName}
                      lastName={member.lastName}
                      fallbackInitials={member.initials}
                      size="sm"
                    />
                    <div className="min-w-0">
                      {profileHref ? (
                        <Link
                          to={profileHref}
                          onClick={onClose}
                          className="block truncate text-xs font-bold text-heading hover:text-main"
                        >
                          {member.fullName}
                        </Link>
                      ) : (
                        <p className="truncate text-xs font-bold text-heading">{member.fullName}</p>
                      )}
                      {metaLine && (
                        <p className="truncate text-[11px] text-text">{metaLine}</p>
                      )}
                    </div>
                  </div>

                  <span
                    className={
                      isSupervisor
                        ? 'shrink-0 rounded-full bg-main/12 px-2.5 py-0.5 text-[10px] font-semibold text-main'
                        : 'shrink-0 rounded-full border border-border bg-card px-2.5 py-0.5 text-[10px] font-semibold text-text'
                    }
                  >
                    {roleLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </FormModal>
  );
};
