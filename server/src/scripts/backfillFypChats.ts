import { Types } from 'mongoose';
import { database } from '../config/database.js';
import { FYPProposal, ProposalStatus } from '../models/FYPProposal.js';
import { ProjectWorkspace, WorkspaceStatus } from '../models/ProjectWorkspace.js';
import { FypConversation } from '../models/FypConversation.js';
import { FypChatService } from '../modules/fypChat/fypChat.service.js';
import { logger } from '../utils/logger.js';

interface BackfillSummary {
  existingConversationsBefore: number;
  existingConversationsAfter: number;
  workspacesProcessed: number;
  workspacesCreatedOrVerified: number;
  proposalGroupsProcessed: number;
  proposalConversationsCreatedOrVerified: number;
}

export const backfillFypConversations = async (): Promise<BackfillSummary> => {
  await database.connect();

  const existingConversationsBefore = await FypConversation.countDocuments();

  // 1. Backfill / verify PROJECT conversations for all ProjectWorkspaces
  const workspaces = await ProjectWorkspace.find({})
    .populate('proposalId', 'title submissionGroupId invitedStudents status')
    .sort({ createdAt: 1 });

  let workspacesCreatedOrVerified = 0;

  for (const ws of workspaces) {
    if (!ws.supervisorId || !ws.studentId || !ws.universityId) continue;
    const proposal: any = ws.proposalId;
    const acceptedFromProposal: Types.ObjectId[] = Array.isArray(proposal?.invitedStudents)
      ? proposal.invitedStudents
          .filter((i: any) => i.status === 'ACCEPTED' && i.studentId)
          .map((i: any) => new Types.ObjectId(i.studentId.toString()))
      : [];

    const studentIds = [...(ws.members || []), ...acceptedFromProposal];
    const conv = await FypChatService.convertProposalToProjectConversation({
      universityId: ws.universityId,
      submissionGroupId: proposal?.submissionGroupId,
      proposalId: (proposal?._id || ws.proposalId) as Types.ObjectId,
      projectId: ws._id,
      title: ws.title || proposal?.title || 'FYP Project',
      supervisorId: ws.supervisorId,
      teamLeaderId: ws.studentId,
      studentIds,
    });

    if (conv && ws.status === WorkspaceStatus.COMPLETED && conv.status !== 'COMPLETED') {
      await FypChatService.syncWorkspaceCompletionStatus({
        universityId: ws.universityId,
        projectId: ws._id,
        isCompleted: true,
      });
    }

    if (conv) {
      workspacesCreatedOrVerified += 1;
    }
  }

  // 2. Backfill / verify PROPOSAL conversations for submitted/pending/revision proposals
  const activeProposalStatuses = [
    ProposalStatus.PENDING,
    ProposalStatus.REVISION_REQUESTED,
    ProposalStatus.ACCEPTED,
    ProposalStatus.COMPLETED,
  ];

  const proposals = await FYPProposal.find({
    status: { $in: activeProposalStatuses },
    targetTeacherId: { $exists: true, $ne: null },
  }).sort({ batchOrder: 1, createdAt: 1 });

  const groupedProposals = new Map<string, typeof proposals>();
  for (const p of proposals) {
    const groupKey = p.submissionGroupId
      ? `${p.universityId.toString()}:${p.submissionGroupId}`
      : `${p.universityId.toString()}:single:${p._id.toString()}`;
    const list = groupedProposals.get(groupKey) || [];
    list.push(p);
    groupedProposals.set(groupKey, list);
  }

  let proposalConversationsCreatedOrVerified = 0;

  for (const items of groupedProposals.values()) {
    const primary = items[0];
    if (!primary || !primary.targetTeacherId) continue;

    // Skip if already covered by an existing project workspace / PROJECT conversation
    const hasProjectAlready = await FypConversation.exists({
      universityId: primary.universityId,
      conversationType: 'PROJECT',
      $or: [
        ...(primary.submissionGroupId ? [{ submissionGroupId: primary.submissionGroupId }] : []),
        { proposalIds: { $in: items.map((i) => i._id) } },
      ],
    });
    if (hasProjectAlready) continue;

    const acceptedStudentIds = (primary.invitedStudents || [])
      .filter((i) => i.status === 'ACCEPTED')
      .map((i) => i.studentId);

    const hasRevision = items.some((i) => i.status === ProposalStatus.REVISION_REQUESTED);

    const conv = await FypChatService.ensureProposalConversation({
      universityId: primary.universityId,
      submissionGroupId: primary.submissionGroupId,
      proposalIds: items.map((i) => i._id),
      title: primary.title,
      supervisorId: primary.targetTeacherId,
      teamLeaderId: primary.studentId,
      studentIds: acceptedStudentIds,
      status: hasRevision ? 'REVISION_REQUESTED' : 'PROPOSAL_SENT',
    });

    if (conv) {
      proposalConversationsCreatedOrVerified += 1;
    }
  }

  const existingConversationsAfter = await FypConversation.countDocuments();

  const summary: BackfillSummary = {
    existingConversationsBefore,
    existingConversationsAfter,
    workspacesProcessed: workspaces.length,
    workspacesCreatedOrVerified,
    proposalGroupsProcessed: groupedProposals.size,
    proposalConversationsCreatedOrVerified,
  };

  logger.info('[BackfillFypChats] Completed FYP chat backfill', { ...summary });
  return summary;
};

const isDirectExecution =
  process.argv[1]?.replace(/\\/g, '/').endsWith('/backfillFypChats.ts') ||
  process.argv[1]?.replace(/\\/g, '/').endsWith('/backfillFypChats.js');

if (isDirectExecution) {
  backfillFypConversations()
    .then((summary) => {
      console.log(JSON.stringify(summary, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error('FYP chat backfill failed:', err);
      process.exit(1);
    });
}
