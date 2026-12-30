import { Types } from 'mongoose';
import {
  ProjectWorkspace,
  IProjectWorkspace,
  WorkspaceStatus,
  FypWorkspacePhase,
  ProjectMilestoneStatus,
  buildStarterProjectData,
} from '../../models/ProjectWorkspace.js';
import { MilestoneTemplate, IMilestoneTemplate, FypMilestonePhase } from '../../models/MilestoneTemplate.js';
import { University } from '../../models/University.js';
import { FYPProposal, ProposalStatus } from '../../models/FYPProposal.js';
import { SupervisorProfile } from '../../models/SupervisorProfile.js';
import { AcademicSemester, SemesterStatus } from '../../models/AcademicSemester.js';
import { Milestone, IMilestone, MilestoneStatus } from '../../models/Milestone.js';
import { Meeting, IMeeting, MeetingStatus } from '../../models/Meeting.js';
import { AppError } from '../../utils/AppError.js';
import { UserRole } from '../../constants/roles.js';
import { FypChatService } from '../fypChat/fypChat.service.js';
import { NotificationService } from '../notifications/notification.service.js';
import {
  CreateMilestoneInput,
  SubmitMilestoneInput,
  ReviewMilestoneInput,
  CreateMeetingInput,
  UpdateMeetingInput,
  CreateMilestoneTemplateInput,
  UpdateMilestoneTemplateInput,
  CreateBoardTaskInput,
  UpdateBoardTaskInput,
} from './workspace.validator.js';

export class WorkspaceService {
  private static buildDefaultMilestonesForUniversity() {
    const now = new Date();
    const addDays = (days: number) => {
      const d = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
      d.setHours(23, 59, 59, 999);
      return d;
    };

    const fyp1 = [
      {
        phase: 'FYP_1' as FypMilestonePhase,
        order: 1,
        title: 'Proposal Acceptance & Team Confirmation',
        description: 'Finalize FYP group formation, supervisor allocation, and approved topic scope.',
        submitTo: 'Project Coordinator',
        templateRef: '',
        dueDate: addDays(-7),
      },
      {
        phase: 'FYP_1' as FypMilestonePhase,
        order: 2,
        title: 'Chapters 1–4 Documentation',
        description: 'Complete Chapters 1–4: Introduction, Literature Review, Methodology, and SRS / System Design.',
        submitTo: 'Supervisor',
        templateRef: '',
        dueDate: addDays(21),
      },
      {
        phase: 'FYP_1' as FypMilestonePhase,
        order: 3,
        title: 'Mid-Term Evaluation',
        description: 'Present functional prototype and interim progress report to the evaluation panel.',
        submitTo: 'Evaluation Panel',
        templateRef: '',
        dueDate: addDays(50),
      },
      {
        phase: 'FYP_1' as FypMilestonePhase,
        order: 4,
        title: 'Final FYP-I Defense & Documentation',
        description: 'Defend FYP-I progress, present architectural deliverables, and submit approved FYP-I report.',
        submitTo: 'Exam Committee / Supervisors',
        templateRef: '',
        dueDate: addDays(85),
      },
    ];

    const fyp2 = [
      {
        phase: 'FYP_2' as FypMilestonePhase,
        order: 1,
        title: 'Monthly Attendance & Performance Report — Oct',
        description: 'Submit monthly attendance and supervisor performance evaluation report for October.',
        submitTo: 'Project Coordinator',
        templateRef: 'Template-08',
        dueDate: new Date(Date.UTC(2026, 9, 5, 18, 59, 59, 999)),
      },
      {
        phase: 'FYP_2' as FypMilestonePhase,
        order: 2,
        title: 'Project Workshop',
        description: 'Mandatory FYP-II project workshop and technical implementation progress review.',
        submitTo: '',
        templateRef: '',
        dueDate: new Date(Date.UTC(2026, 9, 28, 18, 59, 59, 999)),
      },
      {
        phase: 'FYP_2' as FypMilestonePhase,
        order: 3,
        title: 'Monthly Attendance & Performance Report — Nov',
        description: 'Submit monthly attendance and supervisor performance evaluation report for November.',
        submitTo: 'Project Coordinator',
        templateRef: 'Template-08',
        dueDate: new Date(Date.UTC(2026, 10, 1, 18, 59, 59, 999)),
      },
      {
        phase: 'FYP_2' as FypMilestonePhase,
        order: 4,
        title: 'Report in Spiral Binding for Review Desk Check Committee',
        description: 'Submit spiral-bound project report for Review Desk Check Committee inspection.',
        submitTo: 'Project Coordinator',
        templateRef: '',
        dueDate: new Date(Date.UTC(2026, 10, 18, 18, 59, 59, 999)),
      },
      {
        phase: 'FYP_2' as FypMilestonePhase,
        order: 5,
        title: 'Monthly Attendance & Performance Report — Dec',
        description: 'Submit monthly attendance and supervisor performance evaluation report for December.',
        submitTo: 'Project Coordinator',
        templateRef: 'Template-08',
        dueDate: new Date(Date.UTC(2026, 11, 1, 18, 59, 59, 999)),
      },
      {
        phase: 'FYP_2' as FypMilestonePhase,
        order: 6,
        title: 'Complete Project Report — Soft Copy',
        description: 'Submit complete FYP project report soft copy formatted using Template-05.',
        submitTo: 'Project Coordinator',
        templateRef: 'Template-05',
        dueDate: new Date(Date.UTC(2026, 11, 3, 18, 59, 59, 999)),
      },
      {
        phase: 'FYP_2' as FypMilestonePhase,
        order: 7,
        title: 'Final Project Assessment — Final Presentation & Final Report',
        description: 'Assessment window: Jan 1–15, 2027. Deliver Final Presentation (Template-06) and submit Final Report (Template-05).',
        submitTo: 'Exam Committee / Supervisors',
        templateRef: 'Template-06 / Template-05',
        dueDate: new Date(Date.UTC(2027, 0, 15, 18, 59, 59, 999)),
      },
      {
        phase: 'FYP_2' as FypMilestonePhase,
        order: 8,
        title: 'Open House — Complete Software System',
        description: 'Present complete software system with Banners, Posters, Brochure, Prototype, and Project Report.',
        submitTo: 'Institute, Faculty, Students',
        templateRef: '',
        dueDate: new Date(Date.UTC(2027, 0, 17, 18, 59, 59, 999)),
      },
      {
        phase: 'FYP_2' as FypMilestonePhase,
        order: 9,
        title: 'Complete Project Documentation (Hard Binding) + CD',
        description: 'Submit final hard-bound project documentation along with CD containing Source Code and Appendixes PDF.',
        submitTo: 'Project Coordinator',
        templateRef: '',
        dueDate: new Date(Date.UTC(2027, 0, 30, 18, 59, 59, 999)),
      },
    ];

    return { fyp1, fyp2 };
  }

  private static async ensureDefaultMilestoneTemplates(universityId: Types.ObjectId): Promise<void> {
    await MilestoneTemplate.updateMany(
      { universityId, phase: { $exists: false } },
      { $set: { phase: 'FYP_1' } }
    );

    const [fyp1Count, fyp2Count, uni] = await Promise.all([
      MilestoneTemplate.countDocuments({ universityId, phase: 'FYP_1' }),
      MilestoneTemplate.countDocuments({ universityId, phase: 'FYP_2' }),
      University.findById(universityId).select('fypMilestonesInitialized').lean(),
    ]);

    if (fyp1Count > 0 && fyp2Count > 0) {
      if (uni && !uni.fypMilestonesInitialized) {
        await University.updateOne({ _id: universityId }, { $set: { fypMilestonesInitialized: true } });
      }
      return;
    }

    const { fyp1, fyp2 } = this.buildDefaultMilestonesForUniversity();
    const toInsert = [
      ...(!uni?.fypMilestonesInitialized && fyp1Count === 0 ? fyp1 : []),
      ...(fyp2Count === 0 ? fyp2 : []),
    ];

    if (toInsert.length > 0) {
      await MilestoneTemplate.insertMany(
        toInsert.map((item) => ({
          universityId,
          ...item,
          isActive: true,
        }))
      );
    }

    if (uni && !uni.fypMilestonesInitialized) {
      await University.updateOne({ _id: universityId }, { $set: { fypMilestonesInitialized: true } });
    }
  }

  private static resolveMilestonesForWorkspace(
    ws: any,
    templates: any[]
  ): Array<{
    id: string;
    milestoneId: string;
    phase: FypMilestonePhase;
    order: number;
    title: string;
    description: string;
    submitTo: string;
    templateRef: string;
    dueDate: string;
    isCompleted: boolean;
    completedAt?: string;
    completedBy?: string;
    status: ProjectMilestoneStatus;
  }> {
    const completionMap = new Map<string, any>();
    (ws?.completedMilestones || []).forEach((entry: any) => {
      const mId = (entry.milestoneId?._id || entry.milestoneId)?.toString();
      if (mId) completionMap.set(mId, entry);
    });

    const isFyp2Unlocked = ws?.currentPhase === 'FYP_2';
    const nowMs = Date.now();
    return templates
      .filter((t) => t.isActive !== false && (isFyp2Unlocked || (t.phase || 'FYP_1') === 'FYP_1'))
      .sort(
        (a, b) =>
          (a.phase === b.phase ? 0 : a.phase === 'FYP_1' ? -1 : 1) ||
          (a.order || 0) - (b.order || 0) ||
          new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
      )
      .map((tpl) => {
        const mId = (tpl._id || tpl.id).toString();
        const completion = completionMap.get(mId);
        const isCompleted = Boolean(completion);
        const dueTime = new Date(tpl.dueDate).getTime();
        const status: ProjectMilestoneStatus = isCompleted
          ? 'COMPLETED'
          : dueTime < nowMs
            ? 'OVERDUE'
            : 'PENDING';

        return {
          id: mId,
          milestoneId: mId,
          phase: (tpl.phase === 'FYP_2' ? 'FYP_2' : 'FYP_1') as FypMilestonePhase,
          order: tpl.order,
          title: tpl.title,
          description: tpl.description || '',
          submitTo: tpl.submitTo || '',
          templateRef: tpl.templateRef || '',
          dueDate: new Date(tpl.dueDate).toISOString(),
          isCompleted,
          completedAt: completion?.completedAt ? new Date(completion.completedAt).toISOString() : undefined,
          completedBy: completion?.completedBy ? completion.completedBy.toString() : undefined,
          status,
        };
      });
  }

  private static async serializeWorkspaceWithMilestones(ws: any) {
    if (!ws) return ws;
    const uniObjId = new Types.ObjectId(
      ((ws.universityId as any)?._id || ws.universityId).toString()
    );
    await this.ensureDefaultMilestoneTemplates(uniObjId);
    const templates = await MilestoneTemplate.find({ universityId: uniObjId, isActive: true })
      .sort({ phase: 1, order: 1, dueDate: 1 })
      .lean();

    const json = typeof ws.toJSON === 'function' ? ws.toJSON() : { ...ws };
    json.currentPhase = json.currentPhase === 'FYP_2' ? 'FYP_2' : 'FYP_1';
    json.fyp1CompletedByAdmin =
      json.currentPhase === 'FYP_2'
        ? json.fyp1CompletedByAdmin !== false
        : Boolean(json.fyp1CompletedByAdmin);
    json.projectMilestones = this.resolveMilestonesForWorkspace(ws, templates);
    delete json.checklistItems;
    return json;
  }

  private static populateSharedWorkspace(query: any) {
    return query
      .populate('proposalId')
      .populate('studentId', 'firstName lastName email identifier')
      .populate('members', 'firstName lastName email identifier')
      .populate('supervisorId', 'firstName lastName email identifier')
      .populate('boardTasks.assigneeId', 'firstName lastName email identifier');
  }

  private static async hydrateWorkspaceSnapshot(ws: IProjectWorkspace | null): Promise<void> {
    if (!ws) return;
    let changed = false;

    const proposal: any =
      ws.proposalId && typeof ws.proposalId === 'object' && (ws.proposalId as any).title
        ? ws.proposalId
        : await FYPProposal.findById(ws.proposalId).lean();

    if (proposal) {
      if (!ws.title) {
        ws.title = proposal.title;
        changed = true;
      }
      if (!ws.summary && (proposal.summary || proposal.abstract)) {
        ws.summary = proposal.summary || proposal.abstract;
        changed = true;
      }
      if (!ws.category && proposal.category) {
        ws.category = proposal.category;
        changed = true;
      }
      if ((!ws.technologies || ws.technologies.length === 0) && proposal.technologies?.length) {
        ws.technologies = proposal.technologies;
        changed = true;
      }
      if ((!ws.members || ws.members.length === 0) && proposal.invitedStudents?.length) {
        const acceptedIds = proposal.invitedStudents
          .filter((i: any) => i.status === 'ACCEPTED' && i.studentId)
          .map((i: any) => new Types.ObjectId((i.studentId._id || i.studentId).toString()));
        if (acceptedIds.length > 0) {
          ws.members = acceptedIds;
          changed = true;
        }
      }
    }

    if (!ws.boardTasks || ws.boardTasks.length === 0) {
      const starter = buildStarterProjectData(
        (ws.studentId as any)?._id || ws.studentId,
        { title: ws.title, technologies: ws.technologies }
      );
      ws.boardTasks = starter.boardTasks as any;
      changed = true;
    }

    if (changed) {
      await ws.save();
    }
  }

  private static computeProjectProgress(wsJson: any) {
    const milestones = wsJson.projectMilestones || [];
    const tasks = wsJson.boardTasks || [];
    const totalMilestones = milestones.length;
    const completedMilestones = milestones.filter((m: any) => m.status === 'COMPLETED').length;
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t: any) => t.status === 'COMPLETED').length;

    const totalUnits = totalMilestones + totalTasks;
    const completedUnits = completedMilestones + completedTasks;
    const overallProgress = totalUnits > 0 ? Math.round((completedUnits / totalUnits) * 100) : 0;

    return {
      totalMilestones,
      completedMilestones,
      totalTasks,
      completedTasks,
      overallProgress,
    };
  }

  private static async assertStudentProjectEditor(
    workspaceId: string,
    callerUserId: string,
    callerRole: string,
    universityId: string
  ): Promise<IProjectWorkspace> {
    if (callerRole !== UserRole.STUDENT) {
      throw new AppError(
        'Supervisors and admins have read-only access to the shared project board, checklist, and milestones.',
        403,
        'FORBIDDEN'
      );
    }

    if (!Types.ObjectId.isValid(workspaceId)) {
      throw new AppError('Invalid workspace ID format', 400, 'INVALID_ID');
    }

    const workspace = await ProjectWorkspace.findOne({
      _id: new Types.ObjectId(workspaceId),
      universityId: new Types.ObjectId(universityId),
    });

    if (!workspace) {
      throw new AppError('Workspace not found in your university', 404, 'NOT_FOUND');
    }

    const isLeader = workspace.studentId.toString() === callerUserId;
    const isMember = (workspace.members || []).some((m) => m.toString() === callerUserId);

    if (!isLeader && !isMember) {
      throw new AppError('Unauthorized: Only team members can modify this project workspace', 403, 'FORBIDDEN');
    }

    if (workspace.status === WorkspaceStatus.COMPLETED) {
      throw new AppError(
        'This FYP project is completed and read-only. Board tasks and milestones cannot be modified.',
        403,
        'WORKSPACE_READ_ONLY'
      );
    }

    return workspace;
  }

  /**
   * Student fetches their own active project workspace (leader OR accepted teammate)
   */
  public static async getMyStudentWorkspace(
    studentUserId: string,
    universityId: string
  ): Promise<{
    workspace: IProjectWorkspace | null;
    milestoneStats: {
      total: number;
      approved: number;
      submitted: number;
      pending: number;
      progressPercentage: number;
    } | null;
    upcomingMeeting: IMeeting | null;
  }> {
    const studentObjId = new Types.ObjectId(studentUserId);
    const uniObjId = new Types.ObjectId(universityId);

    let workspace = await this.populateSharedWorkspace(
      ProjectWorkspace.findOne({
        $or: [{ studentId: studentObjId }, { members: studentObjId }],
        universityId: uniObjId,
      })
    );

    // Backfill if student has an ACCEPTED proposal whose workspace wasn't created yet
    if (!workspace) {
      const acceptedProposal = await FYPProposal.findOne({
        universityId: uniObjId,
        status: ProposalStatus.ACCEPTED,
        $or: [
          { studentId: studentObjId },
          { invitedStudents: { $elemMatch: { studentId: studentObjId, status: 'ACCEPTED' } } },
        ],
      });

      if (acceptedProposal && acceptedProposal.targetTeacherId) {
        const acceptedMembers = (acceptedProposal.invitedStudents || [])
          .filter((i) => i.status === 'ACCEPTED')
          .map((i) => i.studentId);
        const starter = buildStarterProjectData(acceptedProposal.studentId, {
          title: acceptedProposal.title,
          technologies: acceptedProposal.technologies || [],
        });

        const upsertedWs = await ProjectWorkspace.findOneAndUpdate(
          { proposalId: acceptedProposal._id },
          {
            $setOnInsert: {
              proposalId: acceptedProposal._id,
              studentId: acceptedProposal.studentId,
              members: acceptedMembers,
              supervisorId: acceptedProposal.targetTeacherId,
              universityId: uniObjId,
              title: acceptedProposal.title,
              summary: acceptedProposal.summary || acceptedProposal.abstract || '',
              category: acceptedProposal.category || 'Software Engineering',
              technologies: acceptedProposal.technologies || [],
              ...starter,
              status: WorkspaceStatus.IN_PROGRESS,
            },
          },
          { upsert: true, new: true }
        );

        if (upsertedWs) {
          await FypChatService.convertProposalToProjectConversation({
            universityId: uniObjId,
            submissionGroupId: acceptedProposal.submissionGroupId,
            proposalId: acceptedProposal._id,
            projectId: upsertedWs._id,
            title: upsertedWs.title || acceptedProposal.title,
            supervisorId: upsertedWs.supervisorId || acceptedProposal.targetTeacherId,
            teamLeaderId: upsertedWs.studentId || acceptedProposal.studentId,
            studentIds: acceptedMembers,
          });
        }

        workspace = await this.populateSharedWorkspace(
          ProjectWorkspace.findOne({
            $or: [{ studentId: studentObjId }, { members: studentObjId }],
            universityId: uniObjId,
          })
        );
      }
    }

    if (!workspace) {
      return {
        workspace: null,
        milestoneStats: null,
        upcomingMeeting: null,
      };
    }

    await this.hydrateWorkspaceSnapshot(workspace);
    workspace = await this.populateSharedWorkspace(ProjectWorkspace.findById(workspace._id));
    const serializedWorkspace = await this.serializeWorkspaceWithMilestones(workspace);

    const upcomingMeeting = await Meeting.findOne({
      workspaceId: workspace!._id,
      status: MeetingStatus.SCHEDULED,
      scheduledAt: { $gte: new Date(Date.now() - 3600000) },
    }).sort({ scheduledAt: 1 });

    const projectMetrics = this.computeProjectProgress(serializedWorkspace);

    return {
      workspace: serializedWorkspace,
      milestoneStats: {
        total: projectMetrics.totalMilestones,
        approved: projectMetrics.completedMilestones,
        submitted: 0,
        pending: Math.max(0, projectMetrics.totalMilestones - projectMetrics.completedMilestones),
        progressPercentage: projectMetrics.overallProgress,
      },
      upcomingMeeting,
    };
  }

  /**
   * Teacher fetches all active workspaces supervised by them (Read-Only overview)
   */
  public static async getSupervisorWorkspaces(
    supervisorUserId: string,
    universityId: string
  ): Promise<any[]> {
    const workspaces = await this.populateSharedWorkspace(
      ProjectWorkspace.find({
        supervisorId: new Types.ObjectId(supervisorUserId),
        universityId: new Types.ObjectId(universityId),
      }).sort({ updatedAt: -1 })
    );

    const results = await Promise.all(
      workspaces.map(async (ws: IProjectWorkspace) => {
        await this.hydrateWorkspaceSnapshot(ws);
        const refreshed = await this.populateSharedWorkspace(ProjectWorkspace.findById(ws._id));
        const serializedWorkspace = await this.serializeWorkspaceWithMilestones(refreshed);
        const metrics = this.computeProjectProgress(serializedWorkspace);

        const nextMeeting = await Meeting.findOne({
          workspaceId: ws._id,
          status: MeetingStatus.SCHEDULED,
        }).sort({ scheduledAt: 1 });

        return {
          workspace: serializedWorkspace,
          stats: {
            totalMilestones: metrics.totalMilestones,
            approvedMilestones: metrics.completedMilestones,
            totalTasks: metrics.totalTasks,
            completedTasks: metrics.completedTasks,
            submittedAwaitingReview: 0,
            progressPercentage: metrics.overallProgress,
          },
          nextMeeting,
        };
      })
    );

    return results;
  }

  /**
   * Get single workspace by ID with role & tenant security checks
   */
  public static async getWorkspaceById(
    workspaceId: string,
    callerUserId: string,
    callerRole: string,
    universityId: string
  ): Promise<IProjectWorkspace> {
    if (!Types.ObjectId.isValid(workspaceId)) {
      throw new AppError('Invalid workspace ID format', 400, 'INVALID_ID');
    }

    let workspace = await this.populateSharedWorkspace(
      ProjectWorkspace.findOne({
        _id: new Types.ObjectId(workspaceId),
        universityId: new Types.ObjectId(universityId),
      })
    );

    if (!workspace) {
      throw new AppError('Workspace not found in your university', 404, 'NOT_FOUND');
    }

    const ownerId = (workspace.studentId as any)?._id?.toString() || workspace.studentId?.toString();
    const isMember = (workspace.members || []).some(
      (m: any) => (m?._id?.toString() || m?.toString()) === callerUserId
    );
    const supervisorId =
      (workspace.supervisorId as any)?._id?.toString() || workspace.supervisorId?.toString();
    const isAdmin = callerRole === UserRole.ADMIN;

    if (ownerId !== callerUserId && !isMember && supervisorId !== callerUserId && !isAdmin) {
      throw new AppError('Unauthorized access to project workspace', 403, 'FORBIDDEN');
    }

    await this.hydrateWorkspaceSnapshot(workspace);
    workspace = await this.populateSharedWorkspace(ProjectWorkspace.findById(workspace._id));

    return this.serializeWorkspaceWithMilestones(workspace);
  }

  /**
   * Update workspace status (fixes save-on-plain-object bug & syncs proposal/chat completion)
   */
  public static async updateWorkspaceStatus(
    workspaceId: string,
    status: WorkspaceStatus,
    callerUserId: string,
    callerRole: string,
    universityId: string
  ): Promise<IProjectWorkspace> {
    if (!Types.ObjectId.isValid(workspaceId)) {
      throw new AppError('Invalid workspace ID format', 400, 'INVALID_ID');
    }

    const uniObjId = new Types.ObjectId(universityId);
    const workspace = await ProjectWorkspace.findOne({
      _id: new Types.ObjectId(workspaceId),
      universityId: uniObjId,
    });

    if (!workspace) {
      throw new AppError('Workspace not found in your university', 404, 'NOT_FOUND');
    }

    // Only supervisor or admin can change status
    if (callerRole !== UserRole.ADMIN && workspace.supervisorId.toString() !== callerUserId) {
      throw new AppError(
        'Only the assigned supervisor or administrator can update workspace status',
        403,
        'FORBIDDEN'
      );
    }

    const previousStatus = workspace.status;
    workspace.status = status;
    await workspace.save();

    if (status === WorkspaceStatus.COMPLETED && previousStatus !== WorkspaceStatus.COMPLETED) {
      const proposal = await FYPProposal.findOne({
        _id: workspace.proposalId,
        universityId: uniObjId,
      });
      if (proposal && proposal.status === ProposalStatus.ACCEPTED) {
        proposal.status = ProposalStatus.COMPLETED;
        await proposal.save();
        if (proposal.targetTeacherId) {
          await SupervisorProfile.updateOne(
            {
              userId: proposal.targetTeacherId,
              universityId: uniObjId,
              currentSupervisionLoad: { $gt: 0 },
            },
            { $inc: { currentSupervisionLoad: -1 } }
          );
        }
      }
    } else if (
      previousStatus === WorkspaceStatus.COMPLETED &&
      status !== WorkspaceStatus.COMPLETED
    ) {
      const proposal = await FYPProposal.findOne({
        _id: workspace.proposalId,
        universityId: uniObjId,
      });
      if (proposal && proposal.status === ProposalStatus.COMPLETED) {
        proposal.status = ProposalStatus.ACCEPTED;
        await proposal.save();
        if (proposal.targetTeacherId) {
          await SupervisorProfile.updateOne(
            {
              userId: proposal.targetTeacherId,
              universityId: uniObjId,
            },
            { $inc: { currentSupervisionLoad: 1 } }
          );
        }
      }
    }

    await FypChatService.syncWorkspaceCompletionStatus({
      universityId,
      projectId: workspace._id,
      isCompleted: status === WorkspaceStatus.COMPLETED,
    });

    if (status === WorkspaceStatus.COMPLETED && previousStatus !== WorkspaceStatus.COMPLETED) {
      void NotificationService.notifyUsers({
        universityId,
        recipientIds: [workspace.studentId, ...(workspace.members || [])],
        actorId: callerUserId,
        type: 'PROJECT_COMPLETED',
        title: 'FYP Project Completed',
        message: `Your project "${workspace.title || 'FYP Project'}" has been marked as COMPLETED.`,
        link: '/student/project',
        entityType: 'ProjectWorkspace',
        entityId: workspace._id.toString(),
      });
    }

    const populated = await this.populateSharedWorkspace(ProjectWorkspace.findById(workspace._id));
    return this.serializeWorkspaceWithMilestones(populated);
  }

  /**
   * Promote or change workspace FYP phase ('FYP_1' | 'FYP_2') — strictly ADMIN only
   */
  public static async updateWorkspacePhase(
    workspaceId: string,
    phase: FypWorkspacePhase,
    callerUserId: string,
    callerRole: string,
    universityId: string
  ): Promise<IProjectWorkspace> {
    if (callerRole !== UserRole.ADMIN) {
      throw new AppError(
        'Only university administrators can approve FYP I completion and unlock FYP II.',
        403,
        'FORBIDDEN'
      );
    }

    if (!Types.ObjectId.isValid(workspaceId)) {
      throw new AppError('Invalid workspace ID format', 400, 'INVALID_ID');
    }

    const uniObjId = new Types.ObjectId(universityId);
    const workspace = await ProjectWorkspace.findOne({
      _id: new Types.ObjectId(workspaceId),
      universityId: uniObjId,
    });

    if (!workspace) {
      throw new AppError('Workspace not found in your university', 404, 'NOT_FOUND');
    }

    if (workspace.status === WorkspaceStatus.COMPLETED) {
      throw new AppError(
        'Cannot change phase on a completed project workspace',
        400,
        'WORKSPACE_READ_ONLY'
      );
    }

    if (phase === 'FYP_2') {
      const sem7 = await AcademicSemester.findOne({
        universityId: uniObjId,
        $or: [{ semesterNumber: 7 }, { name: /\b(sem(ester)?\s*7|7th)\b/i }],
      })
        .select('name academicYear status semesterNumber')
        .lean();

      if (sem7 && sem7.status !== SemesterStatus.COMPLETED) {
        throw new AppError(
          `Cannot unlock FYP II yet: "${sem7.name} ${sem7.academicYear}" (Semester 7) must be marked COMPLETED in Academic Semesters first.`,
          400,
          'SEMESTER_7_NOT_COMPLETED'
        );
      }

      workspace.currentPhase = 'FYP_2';
      workspace.fyp1CompletedByAdmin = true;
      workspace.fyp1ApprovedAt = new Date();
      workspace.fyp1ApprovedBy = new Types.ObjectId(callerUserId);
    } else {
      workspace.currentPhase = 'FYP_1';
      workspace.fyp1CompletedByAdmin = false;
      workspace.fyp1ApprovedAt = undefined;
      workspace.fyp1ApprovedBy = undefined;
    }

    await workspace.save();

    if (phase === 'FYP_2') {
      const projName = workspace.title || 'FYP Project';
      void NotificationService.notifyUsers({
        universityId,
        recipientIds: [workspace.studentId, ...(workspace.members || [])],
        actorId: callerUserId,
        type: 'FYP2_UNLOCKED',
        title: 'FYP II (8th Semester) Unlocked!',
        message: `Admin approved FYP I completion for "${projName}". FYP II milestones are now available.`,
        link: '/student/project',
        entityType: 'ProjectWorkspace',
        entityId: workspace._id.toString(),
      });
      void NotificationService.notifyUsers({
        universityId,
        recipientIds: [workspace.supervisorId],
        actorId: callerUserId,
        type: 'FYP2_UNLOCKED',
        title: 'FYP II Unlocked for Supervised Project',
        message: `Admin unlocked FYP II (8th Semester) milestones for "${projName}".`,
        link: `/teacher/projects/${workspace._id.toString()}`,
        entityType: 'ProjectWorkspace',
        entityId: workspace._id.toString(),
      });
    }

    const populated = await this.populateSharedWorkspace(ProjectWorkspace.findById(workspace._id));
    return this.serializeWorkspaceWithMilestones(populated);
  }

  // ============================================================
  // MILESTONES API
  // ============================================================

  /**
   * Supervisor adds a new milestone to a project workspace
   */
  public static async createMilestone(
    workspaceId: string,
    supervisorUserId: string,
    callerRole: string,
    universityId: string,
    input: CreateMilestoneInput
  ): Promise<IMilestone> {
    const workspace = await this.getWorkspaceById(workspaceId, supervisorUserId, callerRole, universityId);

    // Only supervisor (or admin) can create milestones
    if (callerRole !== UserRole.ADMIN && workspace.supervisorId._id.toString() !== supervisorUserId) {
      throw new AppError('Only the assigned supervisor can create milestones for this workspace', 403, 'FORBIDDEN');
    }

    const count = await Milestone.countDocuments({ workspaceId: workspace._id });

    const milestone = await Milestone.create({
      workspaceId: workspace._id,
      universityId: new Types.ObjectId(universityId),
      title: input.title,
      description: input.description,
      dueDate: input.dueDate,
      order: input.order !== undefined ? input.order : count + 1,
      status: MilestoneStatus.PENDING,
    });

    return milestone;
  }

  /**
   * List all milestones for a workspace
   */
  public static async getWorkspaceMilestones(
    workspaceId: string,
    callerUserId: string,
    callerRole: string,
    universityId: string
  ): Promise<IMilestone[]> {
    await this.getWorkspaceById(workspaceId, callerUserId, callerRole, universityId);

    return Milestone.find({
      workspaceId: new Types.ObjectId(workspaceId),
      universityId: new Types.ObjectId(universityId),
    }).sort({ order: 1, dueDate: 1 });
  }

  /**
   * Student submits work for a milestone
   */
  public static async submitMilestone(
    milestoneId: string,
    studentUserId: string,
    universityId: string,
    input: SubmitMilestoneInput
  ): Promise<IMilestone> {
    if (!Types.ObjectId.isValid(milestoneId)) {
      throw new AppError('Invalid milestone ID format', 400, 'INVALID_ID');
    }

    const milestone = await Milestone.findOne({
      _id: new Types.ObjectId(milestoneId),
      universityId: new Types.ObjectId(universityId),
    });

    if (!milestone) {
      throw new AppError('Milestone not found', 404, 'NOT_FOUND');
    }

    const workspace = await ProjectWorkspace.findById(milestone.workspaceId);
    if (!workspace) {
      throw new AppError('Associated workspace not found', 404, 'NOT_FOUND');
    }

    // Security check: Only the assigned student can submit
    if (workspace.studentId.toString() !== studentUserId) {
      throw new AppError('Only the assigned student can submit work for this milestone', 403, 'FORBIDDEN');
    }

    if (milestone.status === MilestoneStatus.APPROVED) {
      throw new AppError('Cannot submit work for an already approved milestone', 400, 'ALREADY_APPROVED');
    }

    milestone.submissionUrl = input.submissionUrl;
    milestone.submissionNotes = input.submissionNotes;
    milestone.submittedAt = new Date();
    milestone.status = MilestoneStatus.SUBMITTED;

    await milestone.save();
    return milestone;
  }

  /**
   * Supervisor reviews a submitted milestone (APPROVED or REVISION_REQUIRED)
   */
  public static async reviewMilestone(
    milestoneId: string,
    supervisorUserId: string,
    universityId: string,
    input: ReviewMilestoneInput
  ): Promise<IMilestone> {
    if (!Types.ObjectId.isValid(milestoneId)) {
      throw new AppError('Invalid milestone ID format', 400, 'INVALID_ID');
    }

    const milestone = await Milestone.findOne({
      _id: new Types.ObjectId(milestoneId),
      universityId: new Types.ObjectId(universityId),
    });

    if (!milestone) {
      throw new AppError('Milestone not found', 404, 'NOT_FOUND');
    }

    const workspace = await ProjectWorkspace.findById(milestone.workspaceId);
    if (!workspace) {
      throw new AppError('Associated workspace not found', 404, 'NOT_FOUND');
    }

    // Security check: Only the assigned supervisor can review
    if (workspace.supervisorId.toString() !== supervisorUserId) {
      throw new AppError('Only the assigned supervisor can review this milestone', 403, 'FORBIDDEN');
    }

    milestone.status = input.decision;
    milestone.teacherFeedback = input.teacherFeedback;
    milestone.reviewedAt = new Date();
    milestone.reviewedBy = new Types.ObjectId(supervisorUserId);

    await milestone.save();
    return milestone;
  }

  // ============================================================
  // MEETINGS API
  // ============================================================

  /**
   * Supervisor schedules a meeting with the supervised student
   */
  public static async scheduleMeeting(
    workspaceId: string,
    supervisorUserId: string,
    callerRole: string,
    universityId: string,
    input: CreateMeetingInput
  ): Promise<IMeeting> {
    const workspace = await this.getWorkspaceById(workspaceId, supervisorUserId, callerRole, universityId);

    // Only supervisor or admin can schedule meetings
    if (callerRole !== UserRole.ADMIN && workspace.supervisorId._id.toString() !== supervisorUserId) {
      throw new AppError('Only the assigned supervisor can schedule meetings for this workspace', 403, 'FORBIDDEN');
    }

    const meeting = await Meeting.create({
      workspaceId: workspace._id,
      universityId: new Types.ObjectId(universityId),
      supervisorId: new Types.ObjectId(supervisorUserId),
      studentId: workspace.studentId._id,
      title: input.title,
      agenda: input.agenda,
      scheduledAt: input.scheduledAt,
      meetingLink: input.meetingLink,
      status: MeetingStatus.SCHEDULED,
    });

    return meeting;
  }

  /**
   * List all meetings for a workspace
   */
  public static async getWorkspaceMeetings(
    workspaceId: string,
    callerUserId: string,
    callerRole: string,
    universityId: string
  ): Promise<IMeeting[]> {
    await this.getWorkspaceById(workspaceId, callerUserId, callerRole, universityId);

    return Meeting.find({
      workspaceId: new Types.ObjectId(workspaceId),
      universityId: new Types.ObjectId(universityId),
    }).sort({ scheduledAt: -1 });
  }

  /**
   * Get all meetings for authenticated user
   */
  public static async getMyMeetings(
    callerUserId: string,
    callerRole: string,
    universityId: string
  ): Promise<IMeeting[]> {
    const filter: Record<string, any> = {
      universityId: new Types.ObjectId(universityId),
    };

    if (callerRole === UserRole.STUDENT) {
      filter.studentId = new Types.ObjectId(callerUserId);
    } else if (callerRole === UserRole.TEACHER) {
      filter.supervisorId = new Types.ObjectId(callerUserId);
    }

    return Meeting.find(filter)
      .populate('workspaceId', 'status')
      .populate('studentId', 'firstName lastName email identifier')
      .populate('supervisorId', 'firstName lastName email identifier')
      .sort({ scheduledAt: 1 });
  }

  /**
   * Supervisor updates meeting (status, notes, link)
   */
  public static async updateMeeting(
    meetingId: string,
    supervisorUserId: string,
    callerRole: string,
    universityId: string,
    input: UpdateMeetingInput
  ): Promise<IMeeting> {
    if (!Types.ObjectId.isValid(meetingId)) {
      throw new AppError('Invalid meeting ID format', 400, 'INVALID_ID');
    }

    const meeting = await Meeting.findOne({
      _id: new Types.ObjectId(meetingId),
      universityId: new Types.ObjectId(universityId),
    });

    if (!meeting) {
      throw new AppError('Meeting not found', 404, 'NOT_FOUND');
    }

    // Role check: Only assigned supervisor or Admin
    if (callerRole !== UserRole.ADMIN && meeting.supervisorId.toString() !== supervisorUserId) {
      throw new AppError('Only the assigned supervisor can update this meeting record', 403, 'FORBIDDEN');
    }

    if (input.status) {
      meeting.status = input.status;
      if (input.status === MeetingStatus.COMPLETED) {
        meeting.completedAt = new Date();
      }
    }

    if (input.notes !== undefined) {
      meeting.notes = input.notes;
    }

    if (input.meetingLink !== undefined) {
      meeting.meetingLink = input.meetingLink;
    }

    await meeting.save();
    return meeting;
  }

  // ============================================================
  // ADMIN-MANAGED GLOBAL FYP MILESTONE TEMPLATES
  // ============================================================

  public static async getMilestoneTemplates(
    universityId: string,
    callerRole: string
  ): Promise<IMilestoneTemplate[]> {
    const uniObjId = new Types.ObjectId(universityId);
    await this.ensureDefaultMilestoneTemplates(uniObjId);

    const filter: Record<string, any> = { universityId: uniObjId };
    if (callerRole !== UserRole.ADMIN) {
      filter.isActive = true;
    }

    return MilestoneTemplate.find(filter).sort({ phase: 1, order: 1, dueDate: 1 });
  }

  public static async createMilestoneTemplate(
    universityId: string,
    adminUserId: string,
    input: CreateMilestoneTemplateInput
  ): Promise<IMilestoneTemplate> {
    const uniObjId = new Types.ObjectId(universityId);
    await this.ensureDefaultMilestoneTemplates(uniObjId);

    const phase: FypMilestonePhase = input.phase === 'FYP_2' ? 'FYP_2' : 'FYP_1';
    let nextOrder = input.order;
    if (!nextOrder) {
      const last = await MilestoneTemplate.findOne({ universityId: uniObjId, phase })
        .sort({ order: -1 })
        .select('order')
        .lean();
      nextOrder = (last?.order || 0) + 1;
    }

    const template = await MilestoneTemplate.create({
      universityId: uniObjId,
      phase,
      title: input.title,
      description: input.description || '',
      submitTo: input.submitTo || '',
      templateRef: input.templateRef || '',
      dueDate: input.dueDate,
      order: nextOrder,
      isActive: input.isActive !== undefined ? input.isActive : true,
      createdBy: new Types.ObjectId(adminUserId),
    });

    await University.updateOne({ _id: uniObjId }, { $set: { fypMilestonesInitialized: true } });
    return template;
  }

  public static async updateMilestoneTemplate(
    templateId: string,
    universityId: string,
    input: UpdateMilestoneTemplateInput
  ): Promise<IMilestoneTemplate> {
    if (!Types.ObjectId.isValid(templateId)) {
      throw new AppError('Invalid milestone template ID', 400, 'INVALID_ID');
    }

    const template = await MilestoneTemplate.findOne({
      _id: new Types.ObjectId(templateId),
      universityId: new Types.ObjectId(universityId),
    });

    if (!template) {
      throw new AppError('Milestone template not found', 404, 'NOT_FOUND');
    }

    if (input.phase !== undefined) template.phase = input.phase;
    if (input.title !== undefined) template.title = input.title;
    if (input.description !== undefined) template.description = input.description;
    if (input.submitTo !== undefined) template.submitTo = input.submitTo;
    if (input.templateRef !== undefined) template.templateRef = input.templateRef;
    if (input.dueDate !== undefined) template.dueDate = input.dueDate;
    if (input.order !== undefined) template.order = input.order;
    if (input.isActive !== undefined) template.isActive = input.isActive;

    await template.save();
    return template;
  }

  public static async deleteMilestoneTemplate(
    templateId: string,
    universityId: string
  ): Promise<void> {
    if (!Types.ObjectId.isValid(templateId)) {
      throw new AppError('Invalid milestone template ID', 400, 'INVALID_ID');
    }

    const uniObjId = new Types.ObjectId(universityId);
    const deleted = await MilestoneTemplate.findOneAndDelete({
      _id: new Types.ObjectId(templateId),
      universityId: uniObjId,
    });

    if (!deleted) {
      throw new AppError('Milestone template not found', 404, 'NOT_FOUND');
    }

    await University.updateOne({ _id: uniObjId }, { $set: { fypMilestonesInitialized: true } });

    await ProjectWorkspace.updateMany(
      { universityId: uniObjId },
      { $pull: { completedMilestones: { milestoneId: new Types.ObjectId(templateId) } } }
    );
  }

  public static async reorderMilestoneTemplates(
    universityId: string,
    orderedIds: string[]
  ): Promise<IMilestoneTemplate[]> {
    const uniObjId = new Types.ObjectId(universityId);
    const invalidId = orderedIds.find((id) => !Types.ObjectId.isValid(id));
    if (invalidId) {
      throw new AppError('Invalid milestone template ID in reorder list', 400, 'INVALID_ID');
    }

    await Promise.all(
      orderedIds.map((id, index) =>
        MilestoneTemplate.updateOne(
          { _id: new Types.ObjectId(id), universityId: uniObjId },
          { $set: { order: index + 1 } }
        )
      )
    );

    return MilestoneTemplate.find({ universityId: uniObjId }).sort({ phase: 1, order: 1, dueDate: 1 });
  }

  // ============================================================
  // SHARED FYP WORKSPACE: STUDENT MILESTONE TOGGLE & KANBAN BOARD
  // Strictly Editable by Team Students; Strictly Read-Only for Teachers
  // ============================================================

  public static async toggleWorkspaceMilestone(
    workspaceId: string,
    milestoneId: string,
    callerUserId: string,
    callerRole: string,
    universityId: string,
    completed: boolean,
    completedAt?: Date
  ): Promise<any> {
    const workspace = await this.assertStudentProjectEditor(
      workspaceId,
      callerUserId,
      callerRole,
      universityId
    );
    await this.hydrateWorkspaceSnapshot(workspace);

    if (!Types.ObjectId.isValid(milestoneId)) {
      throw new AppError('Invalid milestone ID format', 400, 'INVALID_ID');
    }

    const template = await MilestoneTemplate.findOne({
      _id: new Types.ObjectId(milestoneId),
      universityId: new Types.ObjectId(universityId),
      isActive: true,
    });

    if (!template) {
      throw new AppError('Global FYP milestone not found or inactive', 404, 'NOT_FOUND');
    }

    const workspacePhase: FypWorkspacePhase =
      workspace.currentPhase === 'FYP_2' ? 'FYP_2' : 'FYP_1';
    const templatePhase: FypMilestonePhase = template.phase === 'FYP_2' ? 'FYP_2' : 'FYP_1';

    if (workspacePhase === 'FYP_1' && templatePhase === 'FYP_2') {
      throw new AppError(
        'FYP II (8th Semester) milestones are locked until the Administrator marks 7th Semester complete and approves FYP I completion.',
        403,
        'FYP_2_LOCKED'
      );
    }

    if (workspacePhase === 'FYP_2' && templatePhase === 'FYP_1') {
      throw new AppError(
        'FYP I (7th Semester) milestones are read-only history after unlocking FYP II.',
        403,
        'FYP_1_READ_ONLY'
      );
    }

    const existing = workspace.completedMilestones || [];
    const filtered = existing.filter((entry) => entry.milestoneId.toString() !== milestoneId);

    if (completed) {
      const validCompletedAt =
        completedAt instanceof Date && !Number.isNaN(completedAt.getTime())
          ? completedAt
          : new Date();

      filtered.push({
        milestoneId: new Types.ObjectId(milestoneId),
        completedAt: validCompletedAt,
        completedBy: new Types.ObjectId(callerUserId),
      });
    }

    workspace.completedMilestones = filtered;
    await workspace.save();

    if (completed) {
      const projName = workspace.title || 'FYP Project';
      void NotificationService.notifyUsers({
        universityId,
        recipientIds: [workspace.supervisorId],
        actorId: callerUserId,
        type: 'MILESTONE_COMPLETED',
        title: 'Project Milestone Completed',
        message: `"${template.title}" was marked completed in "${projName}".`,
        link: `/teacher/projects/${workspace._id.toString()}`,
        entityType: 'ProjectWorkspace',
        entityId: workspace._id.toString(),
      });
      void NotificationService.notifyUsers({
        universityId,
        recipientIds: [workspace.studentId, ...(workspace.members || [])],
        actorId: callerUserId,
        type: 'MILESTONE_COMPLETED',
        title: 'Team Milestone Marked Done',
        message: `A teammate marked "${template.title}" as completed in "${projName}".`,
        link: '/student/project',
        entityType: 'ProjectWorkspace',
        entityId: workspace._id.toString(),
      });
    }

    const populated = await this.populateSharedWorkspace(ProjectWorkspace.findById(workspace._id));
    return this.serializeWorkspaceWithMilestones(populated);
  }

  public static async createBoardTask(
    workspaceId: string,
    callerUserId: string,
    callerRole: string,
    universityId: string,
    input: CreateBoardTaskInput
  ): Promise<any> {
    const workspace = await this.assertStudentProjectEditor(
      workspaceId,
      callerUserId,
      callerRole,
      universityId
    );
    await this.hydrateWorkspaceSnapshot(workspace);

    const validMemberIds = new Set<string>([
      workspace.studentId.toString(),
      ...(workspace.members || []).map((m) => m.toString()),
    ]);

    let assigneeObjId: Types.ObjectId | undefined;
    if (input.assigneeId && Types.ObjectId.isValid(input.assigneeId)) {
      if (!validMemberIds.has(input.assigneeId)) {
        throw new AppError('Assignee must be a member of this FYP project team', 400, 'INVALID_ASSIGNEE');
      }
      assigneeObjId = new Types.ObjectId(input.assigneeId);
    }

    const colCount = workspace.boardTasks.filter((t) => t.status === input.status).length;

    workspace.boardTasks.push({
      _id: new Types.ObjectId(),
      title: input.title,
      description: input.description || '',
      status: input.status || 'TODO',
      priority: input.priority || 'MEDIUM',
      tags: Array.from(new Set((input.tags || []).map((t) => t.trim()).filter(Boolean))),
      dueDate: input.dueDate,
      assigneeId: assigneeObjId,
      order: colCount + 1,
      createdBy: new Types.ObjectId(callerUserId),
    } as any);

    await workspace.save();
    const populated = await this.populateSharedWorkspace(ProjectWorkspace.findById(workspace._id));
    return this.serializeWorkspaceWithMilestones(populated);
  }

  public static async updateBoardTask(
    workspaceId: string,
    taskId: string,
    callerUserId: string,
    callerRole: string,
    universityId: string,
    input: UpdateBoardTaskInput
  ): Promise<any> {
    const workspace = await this.assertStudentProjectEditor(
      workspaceId,
      callerUserId,
      callerRole,
      universityId
    );
    await this.hydrateWorkspaceSnapshot(workspace);

    const task = (workspace.boardTasks || []).find((t) => t._id.toString() === taskId);
    if (!task) {
      throw new AppError('Board task not found', 404, 'NOT_FOUND');
    }

    if (input.title !== undefined) task.title = input.title;
    if (input.description !== undefined) task.description = input.description;
    if (input.status !== undefined) task.status = input.status;
    if (input.priority !== undefined) task.priority = input.priority;
    if (input.tags !== undefined) {
      task.tags = Array.from(new Set(input.tags.map((t) => t.trim()).filter(Boolean)));
    }
    if (input.dueDate !== undefined) task.dueDate = input.dueDate;
    if (input.order !== undefined) task.order = input.order;
    if (input.assigneeId !== undefined) {
      if (!input.assigneeId) {
        task.assigneeId = undefined;
      } else if (Types.ObjectId.isValid(input.assigneeId)) {
        const validMemberIds = new Set<string>([
          workspace.studentId.toString(),
          ...(workspace.members || []).map((m) => m.toString()),
        ]);
        if (!validMemberIds.has(input.assigneeId)) {
          throw new AppError('Assignee must be a member of this FYP project team', 400, 'INVALID_ASSIGNEE');
        }
        task.assigneeId = new Types.ObjectId(input.assigneeId);
      }
    }

    await workspace.save();
    const populated = await this.populateSharedWorkspace(ProjectWorkspace.findById(workspace._id));
    return this.serializeWorkspaceWithMilestones(populated);
  }

  public static async deleteBoardTask(
    workspaceId: string,
    taskId: string,
    callerUserId: string,
    callerRole: string,
    universityId: string
  ): Promise<any> {
    const workspace = await this.assertStudentProjectEditor(
      workspaceId,
      callerUserId,
      callerRole,
      universityId
    );
    await this.hydrateWorkspaceSnapshot(workspace);

    const beforeLen = workspace.boardTasks.length;
    workspace.boardTasks = workspace.boardTasks.filter((t) => t._id.toString() !== taskId);
    if (workspace.boardTasks.length === beforeLen) {
      throw new AppError('Board task not found', 404, 'NOT_FOUND');
    }

    await workspace.save();
    const populated = await this.populateSharedWorkspace(ProjectWorkspace.findById(workspace._id));
    return this.serializeWorkspaceWithMilestones(populated);
  }
}
