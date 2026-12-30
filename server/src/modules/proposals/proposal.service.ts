import { Types, FilterQuery } from 'mongoose';
import { FYPProposal, IFYPProposal, ProposalStatus } from '../../models/FYPProposal.js';
import { ProjectWorkspace, WorkspaceStatus, buildStarterProjectData } from '../../models/ProjectWorkspace.js';
import { SupervisorProfile } from '../../models/SupervisorProfile.js';
import { TeacherProfile } from '../../models/TeacherProfile.js';
import { ResearchExpertise } from '../../models/ResearchExpertise.js';
import { ResearchPublication } from '../../models/ResearchPublication.js';
import { ResearchProject } from '../../models/ResearchProject.js';
import { User } from '../../models/User.js';
import { Department } from '../../models/Department.js';
import { BlockedUser } from '../../models/BlockedUser.js';
import { AIService } from '../../services/ai/ai.service.js';
import { FypChatService } from '../fypChat/fypChat.service.js';
import { NotificationService } from '../notifications/notification.service.js';
import { AppError } from '../../utils/AppError.js';
import { UserRole } from '../../constants/roles.js';
import { VerificationStatus } from '../../constants/teacher.js';
import { resolveStudentCurrentSemesterNumber } from '../../utils/studentAcademicValidation.js';
import {
  SubmitProposalInput,
  UpdateProposalInput,
  ReviewProposalInput,
  ProposalQueryInput,
  SaveOrSubmitBatchInput,
} from './proposal.validator.js';

const ACTIVE_PROPOSAL_STATUSES = [
  ProposalStatus.AWAITING_TEAM_APPROVAL,
  ProposalStatus.PENDING,
  ProposalStatus.REVISION_REQUESTED,
  ProposalStatus.ACCEPTED,
];

const TEACHER_VISIBLE_STATUSES = [
  ProposalStatus.PENDING,
  ProposalStatus.REVISION_REQUESTED,
  ProposalStatus.ACCEPTED,
  ProposalStatus.REJECTED,
  ProposalStatus.COMPLETED,
];

let batchIndexesEnsured = false;

const inferCategory = (category?: string, technologies: string[] = []): string => {
  if (category && category.trim()) return category.trim();
  const joined = technologies.join(' ').toLowerCase();
  if (/pytorch|tensorflow|machine learning|deep learning|ai|nlp/.test(joined)) {
    return 'Artificial Intelligence';
  }
  if (/flutter|react native|android|ios/.test(joined)) {
    return 'Mobile Development';
  }
  if (/docker|kubernetes|aws|cloud|linux/.test(joined)) {
    return 'Cloud & DevOps';
  }
  if (/react|node|express|typescript|javascript|tailwind|mongodb|postgresql/.test(joined)) {
    return 'Web Development';
  }
  return 'Software Engineering';
};

export class ProposalService {
  /**
   * Ensures legacy unique `studentId_1` partial index is dropped once so grouped
   * batches (2-3 proposals sharing a submissionGroupId) can persist cleanly.
   */
  private static async ensureBatchIndexesReady(): Promise<void> {
    if (batchIndexesEnsured) return;
    try {
      const indexes = await FYPProposal.collection.indexes();
      const legacyUniqueStudentIdx = indexes.find(
        (idx: any) => idx.name === 'studentId_1' && idx.unique
      );
      if (legacyUniqueStudentIdx) {
        await FYPProposal.collection.dropIndex('studentId_1');
      }
      await FYPProposal.syncIndexes();
      batchIndexesEnsured = true;
    } catch {
      batchIndexesEnsured = true;
    }
  }

  /**
   * Checks whether either user blocked the other within the university.
   */
  private static async assertNotBlocked(
    userA: Types.ObjectId,
    userB: Types.ObjectId,
    universityId: Types.ObjectId,
    contextMessage = 'Action blocked due to user block settings'
  ): Promise<void> {
    const blocked = await BlockedUser.exists({
      universityId,
      $or: [
        { blockerId: userA, blockedId: userB },
        { blockerId: userB, blockedId: userA },
      ],
    });
    if (blocked) {
      throw new AppError(contextMessage, 403, 'BLOCKED_RELATIONSHIP');
    }
  }

  /**
   * Ensures a student who already belongs to an accepted proposal or active FYP project
   * (as creator OR accepted teammate) cannot create, send, or join new proposals.
   */
  private static async assertStudentNotLockedByAcceptedProject(
    studentObjId: Types.ObjectId,
    universityId: Types.ObjectId
  ): Promise<void> {
    const [acceptedProposal, activeWorkspace] = await Promise.all([
      FYPProposal.findOne({
        universityId,
        status: ProposalStatus.ACCEPTED,
        $or: [
          { studentId: studentObjId },
          {
            invitedStudents: {
              $elemMatch: { studentId: studentObjId, status: 'ACCEPTED' },
            },
          },
        ],
      }).select('title'),
      ProjectWorkspace.findOne({
        universityId,
        status: { $in: [WorkspaceStatus.IN_PROGRESS, WorkspaceStatus.COMPLETED] },
        $or: [{ studentId: studentObjId }, { members: studentObjId }],
      }).select('_id title'),
    ]);

    if (acceptedProposal || activeWorkspace) {
      throw new AppError(
        'You are already part of an accepted FYP project. Creating or sending new proposals is locked.',
        403,
        'POST_ACCEPTANCE_LOCK'
      );
    }
  }

  /**
   * Ensures only 7th Semester students can create/save drafts, submit proposals, or form FYP teams.
   */
  private static async assertStudentInSemester7(
    studentObjId: Types.ObjectId,
    universityId: Types.ObjectId,
    customMessage = 'FYP proposals are only open to 7th Semester students.'
  ): Promise<void> {
    const currentSemester = await resolveStudentCurrentSemesterNumber(studentObjId, universityId);
    if (currentSemester !== 7) {
      throw new AppError(customMessage, 403, 'SEMESTER_7_REQUIRED');
    }
  }

  /**
   * Validates invited student IDs (same university, not self, not blocked, not already in active FYP).
   */
  private static async validateInvitedStudents(
    ownerId: Types.ObjectId,
    universityId: Types.ObjectId,
    invitedIds: string[],
    excludeProposalId?: Types.ObjectId,
    excludeSubmissionGroupId?: string
  ): Promise<Types.ObjectId[]> {
    const uniqueIds = Array.from(new Set(invitedIds)).filter((id) => id !== ownerId.toString());
    if (uniqueIds.length === 0) return [];

    const objectIds = uniqueIds.map((id) => new Types.ObjectId(id));

    const students = await User.find({
      _id: { $in: objectIds },
      universityId,
      role: UserRole.STUDENT,
      isApproved: true,
    }).select('_id firstName lastName semesterLabel status');

    if (students.length !== objectIds.length) {
      throw new AppError(
        'One or more invited teammates are invalid or unapproved students in your university',
        400,
        'INVALID_TEAMMATE'
      );
    }

    const invitedSemesters = await Promise.all(
      students.map(async (st) => ({
        student: st,
        semester: await resolveStudentCurrentSemesterNumber(st._id, universityId, st),
      }))
    );
    const nonSem7Teammates = invitedSemesters.filter((entry) => entry.semester !== 7);
    if (nonSem7Teammates.length > 0) {
      const names = nonSem7Teammates
        .map((entry) => `${entry.student.firstName} ${entry.student.lastName}`.trim())
        .join(', ');
      throw new AppError(
        `Only 7th Semester students can be invited as FYP teammates (ineligible: ${names}).`,
        403,
        'SEMESTER_7_REQUIRED'
      );
    }

    // Check block relationships
    const blockExists = await BlockedUser.exists({
      universityId,
      $or: [
        { blockerId: ownerId, blockedId: { $in: objectIds } },
        { blockerId: { $in: objectIds }, blockedId: ownerId },
      ],
    });

    if (blockExists) {
      throw new AppError(
        'Cannot invite a student due to an active block relationship',
        403,
        'BLOCKED_RELATIONSHIP'
      );
    }

    // Check if any invited student already has an active proposal or active workspace
    const activeProposalFilter: any = {
      universityId,
      status: { $in: ACTIVE_PROPOSAL_STATUSES },
      $or: [
        { studentId: { $in: objectIds } },
        {
          invitedStudents: {
            $elemMatch: { studentId: { $in: objectIds }, status: 'ACCEPTED' },
          },
        },
      ],
    };
    if (excludeProposalId) {
      activeProposalFilter._id = { $ne: excludeProposalId };
    }
    if (excludeSubmissionGroupId) {
      activeProposalFilter.submissionGroupId = { $ne: excludeSubmissionGroupId };
    }

    const [lockedProposal, busyProposal, busyWorkspace] = await Promise.all([
      FYPProposal.findOne({
        universityId,
        status: ProposalStatus.ACCEPTED,
        $or: [
          { studentId: { $in: objectIds } },
          {
            invitedStudents: {
              $elemMatch: { studentId: { $in: objectIds }, status: 'ACCEPTED' },
            },
          },
        ],
      }).select('title'),
      FYPProposal.findOne(activeProposalFilter).select('title'),
      ProjectWorkspace.findOne({
        universityId,
        status: { $in: [WorkspaceStatus.IN_PROGRESS, WorkspaceStatus.COMPLETED] },
        $or: [{ studentId: { $in: objectIds } }, { members: { $in: objectIds } }],
      }).select('_id'),
    ]);

    if (lockedProposal || busyWorkspace) {
      throw new AppError(
        'One or more invited students already belong to an accepted FYP project and cannot be invited',
        403,
        'INVITED_STUDENT_LOCKED'
      );
    }

    if (busyProposal) {
      throw new AppError(
        'One or more invited students are already part of an active proposal',
        409,
        'INVITED_STUDENT_BUSY'
      );
    }

    return objectIds;
  }

  /**
   * Validates target teacher eligibility and computes AI compatibility analysis.
   */
  private static async validateTeacherAndAnalyze(
    studentObjId: Types.ObjectId,
    teacherObjId: Types.ObjectId,
    universityObjId: Types.ObjectId,
    content: {
      title: string;
      abstractText: string;
      objectivesText: string;
      methodologyText: string;
      departmentId?: string;
    }
  ) {
    // Block check
    await this.assertNotBlocked(
      studentObjId,
      teacherObjId,
      universityObjId,
      'You cannot send a proposal to this faculty member due to block settings'
    );

    const teacherUser = await User.findOne({
      _id: teacherObjId,
      universityId: universityObjId,
      role: UserRole.TEACHER,
    });

    if (!teacherUser) {
      throw new AppError(
        'Target faculty supervisor does not exist or does not belong to your university',
        404,
        'TEACHER_NOT_FOUND'
      );
    }

    const supervisorProfile = await SupervisorProfile.findOne({
      userId: teacherObjId,
      universityId: universityObjId,
    });

    if (!supervisorProfile) {
      throw new AppError(
        'Selected faculty member has not been designated as an FYP supervisor by administration',
        400,
        'NOT_A_SUPERVISOR'
      );
    }

    if (!supervisorProfile.isActive || supervisorProfile.supervisorStatus !== VerificationStatus.VERIFIED) {
      throw new AppError(
        'Target supervisor is not currently verified for academic supervision',
        400,
        'SUPERVISOR_NOT_VERIFIED'
      );
    }

    if (!supervisorProfile.isAvailableForSupervision) {
      throw new AppError(
        'Target supervisor is currently not accepting new project proposals',
        400,
        'SUPERVISOR_UNAVAILABLE'
      );
    }

    if (supervisorProfile.currentSupervisionLoad >= supervisorProfile.maximumSupervisionCapacity) {
      throw new AppError(
        `Target supervisor has reached maximum intake capacity (${supervisorProfile.maximumSupervisionCapacity}/${supervisorProfile.maximumSupervisionCapacity} active projects)`,
        400,
        'CAPACITY_EXCEEDED'
      );
    }

    const [_teacherProfile, expertises, publications, projects, department] = await Promise.all([
      TeacherProfile.findOne({ userId: teacherObjId, universityId: universityObjId }),
      ResearchExpertise.find({ userId: teacherObjId }),
      ResearchPublication.find({
        teacherProfileId: supervisorProfile.teacherProfileId,
        verificationStatus: VerificationStatus.VERIFIED,
      }),
      ResearchProject.find({ teacherProfileId: supervisorProfile.teacherProfileId, status: 'ONGOING' }),
      Department.findById(content.departmentId || supervisorProfile.departmentId),
    ]);

    const aiAnalysis = await AIService.analyzeProposal({
      title: content.title,
      abstract: content.abstractText,
      objectives: content.objectivesText,
      methodology: content.methodologyText,
      teacherName: `${teacherUser.firstName} ${teacherUser.lastName}`,
      departmentName: department?.name,
      supervisionAreas: supervisorProfile.supervisionAreas || [],
      preferredTopics: supervisorProfile.preferredResearchTopics || [],
      verifiedExpertise: expertises.map((e) => ({
        name: e.expertiseName,
        category: e.category,
        keywords: e.researchKeywords,
        proficiency: e.proficiencyLevel,
      })),
      publications: publications.map((p) => ({
        title: p.title,
        publicationType: p.publicationType,
        publicationYear: p.publicationYear,
      })),
      ongoingProjects: projects.map((pr) => ({
        title: pr.title,
        role: pr.role,
      })),
    });

    return { supervisorProfile, aiAnalysis };
  }

  private static populateProposalQuery(query: any) {
    return query
      .populate('studentId', 'firstName lastName email identifier')
      .populate('targetTeacherId', 'firstName lastName email identifier')
      .populate('departmentId', 'name code')
      .populate('programId', 'name code')
      .populate('invitedStudents.studentId', 'firstName lastName email identifier');
  }

  /**
   * Create/Submit a new FYP proposal (DRAFT or PENDING) with Single Active Lock and AI Analysis.
   */
  public static async submitProposal(
    studentUserId: string,
    universityId: string,
    input: SubmitProposalInput
  ): Promise<IFYPProposal> {
    const studentObjId = new Types.ObjectId(studentUserId);
    const universityObjId = new Types.ObjectId(universityId);

    await this.assertStudentInSemester7(studentObjId, universityObjId);
    await this.assertStudentNotLockedByAcceptedProject(studentObjId, universityObjId);
    const targetStatus = input.status || ProposalStatus.PENDING;

    const cleanSummary = (input.summary || input.abstract || '').trim();
    const cleanAbstract = (input.abstract || input.summary || '').trim();
    const technologies = Array.from(new Set((input.technologies || []).map((t) => t.trim()).filter(Boolean)));
    const category = inferCategory(input.category, technologies);

    const invitedObjIds = await this.validateInvitedStudents(
      studentObjId,
      universityObjId,
      input.invitedStudentIds || []
    );

    const projectType =
      input.projectType || (invitedObjIds.length > 0 ? 'Team FYP' : 'Individual FYP');

    const invitedSubdocs = invitedObjIds.map((id) => ({
      studentId: id,
      status: 'PENDING' as const,
      invitedAt: new Date(),
    }));

    // Handle Draft Creation
    if (targetStatus === ProposalStatus.DRAFT) {
      let teacherObjId: Types.ObjectId | undefined;
      let deptObjId: Types.ObjectId | undefined = input.departmentId
        ? new Types.ObjectId(input.departmentId)
        : undefined;

      if (input.targetTeacherId && Types.ObjectId.isValid(input.targetTeacherId)) {
        teacherObjId = new Types.ObjectId(input.targetTeacherId);
        await this.assertNotBlocked(
          studentObjId,
          teacherObjId,
          universityObjId,
          'Cannot assign this supervisor due to block settings'
        );
        if (!deptObjId) {
          const sup = await SupervisorProfile.findOne({ userId: teacherObjId, universityId: universityObjId });
          if (sup) deptObjId = sup.departmentId;
        }
      }

      const draft = await FYPProposal.create({
        studentId: studentObjId,
        targetTeacherId: teacherObjId,
        universityId: universityObjId,
        departmentId: deptObjId,
        programId: input.programId ? new Types.ObjectId(input.programId) : undefined,
        academicSemesterId: input.academicSemesterId
          ? new Types.ObjectId(input.academicSemesterId)
          : undefined,
        title: input.title,
        summary: cleanSummary,
        abstract: cleanAbstract,
        objectives: input.objectives?.trim() || '',
        methodology: input.methodology?.trim() || '',
        category,
        projectType,
        technologies,
        invitedStudents: invitedSubdocs,
        status: ProposalStatus.DRAFT,
        currentStep: input.currentStep ?? 1,
      });

      return this.populateProposalQuery(FYPProposal.findById(draft._id));
    }

    // Sending Proposal (PENDING): Enforce Single Active Proposal Lock
    const existingActive = await FYPProposal.findOne({
      studentId: studentObjId,
      status: { $in: ACTIVE_PROPOSAL_STATUSES },
    });

    if (existingActive) {
      throw new AppError(
        `You already have an active FYP proposal (${existingActive.status}: "${existingActive.title}"). ` +
          `A student may only have one active proposal at a time. You may still save drafts.`,
        409,
        'ACTIVE_PROPOSAL_EXISTS'
      );
    }

    if (!input.targetTeacherId || !Types.ObjectId.isValid(input.targetTeacherId)) {
      throw new AppError('Please select a target faculty supervisor', 400, 'TEACHER_REQUIRED');
    }

    const teacherObjId = new Types.ObjectId(input.targetTeacherId);
    const objectivesText =
      input.objectives?.trim() ||
      (technologies.length > 0
        ? `Build and validate ${input.title} utilizing ${technologies.join(', ')}.`
        : cleanSummary);
    const methodologyText =
      input.methodology?.trim() ||
      (technologies.length > 0
        ? `Iterative engineering and evaluation using ${technologies.join(', ')}.`
        : cleanSummary);

    const { supervisorProfile, aiAnalysis } = await this.validateTeacherAndAnalyze(
      studentObjId,
      teacherObjId,
      universityObjId,
      {
        title: input.title,
        abstractText: cleanAbstract || cleanSummary,
        objectivesText,
        methodologyText,
        departmentId: input.departmentId,
      }
    );

    const hasTeamInvites = invitedSubdocs.length > 0;
    const resolvedStatus = hasTeamInvites
      ? ProposalStatus.AWAITING_TEAM_APPROVAL
      : ProposalStatus.PENDING;

    try {
      const proposal = await FYPProposal.create({
        studentId: studentObjId,
        targetTeacherId: teacherObjId,
        universityId: universityObjId,
        departmentId: input.departmentId
          ? new Types.ObjectId(input.departmentId)
          : supervisorProfile.departmentId,
        programId: input.programId ? new Types.ObjectId(input.programId) : undefined,
        academicSemesterId: input.academicSemesterId
          ? new Types.ObjectId(input.academicSemesterId)
          : undefined,
        title: input.title,
        summary: cleanSummary,
        abstract: cleanAbstract || cleanSummary,
        objectives: objectivesText,
        methodology: methodologyText,
        category,
        projectType,
        technologies,
        invitedStudents: invitedSubdocs,
        status: resolvedStatus,
        currentStep: input.currentStep ?? 4,
        sentAt: hasTeamInvites ? undefined : new Date(),
        aiAnalysis,
      });

      if (resolvedStatus === ProposalStatus.PENDING) {
        await FypChatService.ensureProposalConversation({
          universityId: universityObjId,
          proposalIds: [proposal._id],
          title: proposal.title,
          supervisorId: teacherObjId,
          teamLeaderId: studentObjId,
          studentIds: (proposal.invitedStudents || [])
            .filter((i) => i.status === 'ACCEPTED')
            .map((i) => i.studentId),
          status: 'PROPOSAL_SENT',
        });

        void NotificationService.notifyUsers({
          universityId: universityObjId,
          recipientIds: [teacherObjId],
          actorId: studentObjId,
          type: 'PROPOSAL_SUBMITTED',
          title: 'New FYP Proposal Submitted',
          message: `A new FYP proposal "${proposal.title}" has been submitted for your supervision review.`,
          link: '/teacher/proposals',
          entityType: 'FYPProposal',
          entityId: proposal._id.toString(),
        });
      } else if (resolvedStatus === ProposalStatus.AWAITING_TEAM_APPROVAL) {
        const pendingInviteIds = (proposal.invitedStudents || [])
          .filter((i) => i.status === 'PENDING')
          .map((i) => i.studentId);
        void NotificationService.notifyUsers({
          universityId: universityObjId,
          recipientIds: pendingInviteIds,
          actorId: studentObjId,
          type: 'TEAM_INVITE',
          title: 'FYP Team Invitation',
          message: `You were invited to join the FYP group for "${proposal.title}".`,
          link: '/student/proposals',
          entityType: 'FYPProposal',
          entityId: proposal._id.toString(),
        });
      }

      return this.populateProposalQuery(FYPProposal.findById(proposal._id));
    } catch (error: any) {
      if (error.code === 11000) {
        throw new AppError(
          'An active FYP proposal already exists for this student. Only one active proposal is allowed.',
          409,
          'ACTIVE_PROPOSAL_EXISTS'
        );
      }
      throw error;
    }
  }

  /**
   * Edit a DRAFT or REVISION_REQUESTED proposal, optionally sending it (transitioning to PENDING).
   */
  public static async updateProposal(
    proposalId: string,
    studentUserId: string,
    universityId: string,
    input: UpdateProposalInput
  ): Promise<IFYPProposal> {
    if (!Types.ObjectId.isValid(proposalId)) {
      throw new AppError('Invalid proposal ID format', 400, 'INVALID_ID');
    }

    const studentObjId = new Types.ObjectId(studentUserId);
    const universityObjId = new Types.ObjectId(universityId);

    await this.assertStudentInSemester7(studentObjId, universityObjId);
    await this.assertStudentNotLockedByAcceptedProject(studentObjId, universityObjId);

    const proposal = await FYPProposal.findOne({
      _id: new Types.ObjectId(proposalId),
      universityId: universityObjId,
    });

    if (!proposal) {
      throw new AppError('Proposal not found', 404, 'NOT_FOUND');
    }

    if (proposal.studentId.toString() !== studentUserId) {
      throw new AppError('Only the proposal author can edit this proposal', 403, 'FORBIDDEN');
    }

    if (
      proposal.status !== ProposalStatus.DRAFT &&
      proposal.status !== ProposalStatus.REVISION_REQUESTED &&
      proposal.status !== ProposalStatus.AWAITING_TEAM_APPROVAL
    ) {
      throw new AppError(
        `Only DRAFT, AWAITING_TEAM_APPROVAL, or REVISION_REQUESTED proposals can be edited (current status: ${proposal.status})`,
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }

    if (input.title !== undefined) proposal.title = input.title;
    if (input.summary !== undefined) {
      proposal.summary = input.summary;
      proposal.abstract = input.abstract ?? input.summary;
    } else if (input.abstract !== undefined) {
      proposal.abstract = input.abstract;
      if (!proposal.summary) proposal.summary = input.abstract.slice(0, 500);
    }
    if (input.objectives !== undefined) proposal.objectives = input.objectives;
    if (input.methodology !== undefined) proposal.methodology = input.methodology;
    if (input.technologies !== undefined) {
      proposal.technologies = Array.from(
        new Set(input.technologies.map((t) => t.trim()).filter(Boolean))
      );
    }
    if (input.category !== undefined) {
      proposal.category = input.category;
    } else if (input.technologies !== undefined) {
      proposal.category = inferCategory(proposal.category, proposal.technologies);
    }

    if (input.invitedStudentIds !== undefined) {
      const invitedObjIds = await this.validateInvitedStudents(
        studentObjId,
        universityObjId,
        input.invitedStudentIds,
        proposal._id
      );

      // Preserve response status for already-invited teammates
      const existingStatusMap = new Map<string, any>();
      (proposal.invitedStudents || []).forEach((inv) => {
        existingStatusMap.set(inv.studentId.toString(), inv);
      });

      proposal.invitedStudents = invitedObjIds.map((id) => {
        const prev = existingStatusMap.get(id.toString());
        return prev || { studentId: id, status: 'PENDING', invitedAt: new Date() };
      });
      proposal.projectType =
        input.projectType || (invitedObjIds.length > 0 ? 'Team FYP' : 'Individual FYP');
    } else if (input.projectType !== undefined) {
      proposal.projectType = input.projectType;
    }

    if (input.targetTeacherId === null || input.targetTeacherId === '') {
      proposal.targetTeacherId = undefined;
    } else if (input.targetTeacherId && Types.ObjectId.isValid(input.targetTeacherId)) {
      const teacherObjId = new Types.ObjectId(input.targetTeacherId);
      await this.assertNotBlocked(
        studentObjId,
        teacherObjId,
        universityObjId,
        'Cannot assign this supervisor due to block settings'
      );
      proposal.targetTeacherId = teacherObjId;
    }

    if (input.currentStep !== undefined) {
      proposal.currentStep = input.currentStep;
    }

    if (input.action === 'SEND') {
      // Enforce Single Active Batch/Proposal Lock excluding current proposal or its sibling batch items
      const otherActiveFilter: FilterQuery<IFYPProposal> = {
        _id: { $ne: proposal._id },
        studentId: studentObjId,
        universityId: universityObjId,
        status: { $in: ACTIVE_PROPOSAL_STATUSES },
      };
      if (proposal.submissionGroupId) {
        otherActiveFilter.submissionGroupId = { $ne: proposal.submissionGroupId };
      }

      const otherActive = await FYPProposal.findOne(otherActiveFilter);

      if (otherActive) {
        throw new AppError(
          `You already have an active proposal ("${otherActive.title}"). Withdraw or await conclusion before sending another.`,
          409,
          'ACTIVE_PROPOSAL_EXISTS'
        );
      }

      if (!proposal.targetTeacherId) {
        throw new AppError('Please select a target supervisor before sending', 400, 'TEACHER_REQUIRED');
      }

      const summaryOrAbstract = (proposal.summary || proposal.abstract || '').trim();
      if (summaryOrAbstract.length < 10) {
        throw new AppError('Summary must be at least 10 characters before sending', 400, 'SUMMARY_REQUIRED');
      }

      const objectivesText =
        proposal.objectives?.trim() ||
        (proposal.technologies.length > 0
          ? `Build and validate ${proposal.title} utilizing ${proposal.technologies.join(', ')}.`
          : summaryOrAbstract);
      const methodologyText =
        proposal.methodology?.trim() ||
        (proposal.technologies.length > 0
          ? `Iterative engineering and evaluation using ${proposal.technologies.join(', ')}.`
          : summaryOrAbstract);

      const { supervisorProfile, aiAnalysis } = await this.validateTeacherAndAnalyze(
        studentObjId,
        proposal.targetTeacherId,
        universityObjId,
        {
          title: proposal.title,
          abstractText: proposal.abstract || summaryOrAbstract,
          objectivesText,
          methodologyText,
        }
      );

      proposal.departmentId = proposal.departmentId || supervisorProfile.departmentId;
      proposal.objectives = objectivesText;
      proposal.methodology = methodologyText;
      proposal.aiAnalysis = aiAnalysis;
      proposal.revisionFeedback = undefined;
      proposal.revisionNotes = undefined;

      const hasPendingOrRejectedTeammates =
        (proposal.invitedStudents || []).length > 0 &&
        !(proposal.invitedStudents || []).every((i) => i.status === 'ACCEPTED');

      if (hasPendingOrRejectedTeammates) {
        proposal.status = ProposalStatus.AWAITING_TEAM_APPROVAL;
        proposal.sentAt = undefined;
      } else {
        proposal.status = ProposalStatus.PENDING;
        proposal.sentAt = new Date();
      }
    } else if (input.action === 'SAVE_DRAFT') {
      proposal.status = ProposalStatus.DRAFT;
      proposal.sentAt = undefined;
    }

    await proposal.save();

    if (proposal.status === ProposalStatus.PENDING && proposal.targetTeacherId) {
      await FypChatService.ensureProposalConversation({
        universityId: proposal.universityId,
        submissionGroupId: proposal.submissionGroupId,
        proposalIds: [proposal._id],
        title: proposal.title,
        supervisorId: proposal.targetTeacherId,
        teamLeaderId: proposal.studentId,
        studentIds: (proposal.invitedStudents || [])
          .filter((i) => i.status === 'ACCEPTED')
          .map((i) => i.studentId),
        status: 'PROPOSAL_SENT',
      });

      void NotificationService.notifyUsers({
        universityId: proposal.universityId,
        recipientIds: [proposal.targetTeacherId],
        actorId: proposal.studentId,
        type: 'PROPOSAL_SUBMITTED',
        title: 'FYP Proposal Submitted',
        message: `Proposal "${proposal.title}" is ready for your supervision review.`,
        link: '/teacher/proposals',
        entityType: 'FYPProposal',
        entityId: proposal._id.toString(),
      });
    } else if (proposal.status === ProposalStatus.AWAITING_TEAM_APPROVAL) {
      const pendingInviteIds = (proposal.invitedStudents || [])
        .filter((i) => i.status === 'PENDING')
        .map((i) => i.studentId);
      void NotificationService.notifyUsers({
        universityId: proposal.universityId,
        recipientIds: pendingInviteIds,
        actorId: proposal.studentId,
        type: 'TEAM_INVITE',
        title: 'FYP Team Invitation',
        message: `You have a pending FYP team invitation for "${proposal.title}".`,
        link: '/student/proposals',
        entityType: 'FYPProposal',
        entityId: proposal._id.toString(),
      });
    }

    return this.populateProposalQuery(FYPProposal.findById(proposal._id));
  }

  /**
   * Transitions an AWAITING_TEAM_APPROVAL proposal to PENDING once ALL invited teammates have ACCEPTED.
   */
  public static async sendToSupervisor(
    proposalId: string,
    studentUserId: string,
    universityId: string
  ): Promise<IFYPProposal> {
    if (!Types.ObjectId.isValid(proposalId)) {
      throw new AppError('Invalid proposal ID format', 400, 'INVALID_ID');
    }

    const studentObjId = new Types.ObjectId(studentUserId);
    const universityObjId = new Types.ObjectId(universityId);

    await this.assertStudentInSemester7(studentObjId, universityObjId);
    await this.assertStudentNotLockedByAcceptedProject(studentObjId, universityObjId);

    const proposal = await FYPProposal.findOne({
      _id: new Types.ObjectId(proposalId),
      universityId: universityObjId,
    });

    if (!proposal) {
      throw new AppError('Proposal not found', 404, 'NOT_FOUND');
    }

    if (proposal.studentId.toString() !== studentUserId) {
      throw new AppError(
        'Only the proposal creator can send this proposal to the supervisor',
        403,
        'FORBIDDEN'
      );
    }

    if (proposal.status !== ProposalStatus.AWAITING_TEAM_APPROVAL) {
      throw new AppError(
        `Only proposals awaiting team approval can be sent via this action (current status: ${proposal.status})`,
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }

    const invites = proposal.invitedStudents || [];
    if (invites.some((i) => i.status === 'REJECTED')) {
      throw new AppError(
        'One or more invited teammates declined the invitation. Remove or replace them before sending to a supervisor.',
        400,
        'TEAM_APPROVAL_REJECTED'
      );
    }

    if (invites.some((i) => i.status !== 'ACCEPTED')) {
      const pendingCount = invites.filter((i) => i.status !== 'ACCEPTED').length;
      throw new AppError(
        `Waiting for ${pendingCount} teammate${pendingCount === 1 ? '' : 's'} to accept before sending to supervisor.`,
        400,
        'TEAM_APPROVAL_PENDING'
      );
    }

    // Verify Single Active Proposal/Batch Lock excluding current proposal or its batch
    const otherActiveFilter: FilterQuery<IFYPProposal> = {
      _id: { $ne: proposal._id },
      studentId: studentObjId,
      universityId: universityObjId,
      status: { $in: ACTIVE_PROPOSAL_STATUSES },
    };
    if (proposal.submissionGroupId) {
      otherActiveFilter.submissionGroupId = { $ne: proposal.submissionGroupId };
    }
    const otherActive = await FYPProposal.findOne(otherActiveFilter);

    if (otherActive) {
      throw new AppError(
        `You already have another active proposal ("${otherActive.title}"). Withdraw or resolve it before sending.`,
        409,
        'ACTIVE_PROPOSAL_EXISTS'
      );
    }

    if (!proposal.targetTeacherId) {
      throw new AppError('Please select a target supervisor before sending', 400, 'TEACHER_REQUIRED');
    }
    const defaultTeacherId = proposal.targetTeacherId;

    const targets = proposal.submissionGroupId
      ? await FYPProposal.find({
          universityId: universityObjId,
          submissionGroupId: proposal.submissionGroupId,
          status: ProposalStatus.AWAITING_TEAM_APPROVAL,
        }).sort({ batchOrder: 1, createdAt: 1 })
      : [proposal];

      if (proposal.submissionGroupId && (targets.length < 1 || targets.length > 3)) {
        throw new AppError(
          'A grouped batch submission must include between 1 and 3 proposals before sending to a supervisor.',
          400,
          'INVALID_BATCH_SIZE'
        );
      }

    const sentAt = new Date();
    const preparedTargets = await Promise.all(
      targets.map(async (target) => {
        const targetTeacher = target.targetTeacherId || defaultTeacherId;
        const summaryOrAbstract = (target.summary || target.abstract || '').trim();
        const objectivesText =
          target.objectives?.trim() ||
          (target.technologies.length > 0
            ? `Build and validate ${target.title} utilizing ${target.technologies.join(', ')}.`
            : summaryOrAbstract);
        const methodologyText =
          target.methodology?.trim() ||
          (target.technologies.length > 0
            ? `Iterative engineering and evaluation using ${target.technologies.join(', ')}.`
            : summaryOrAbstract);

        const { supervisorProfile, aiAnalysis } = await this.validateTeacherAndAnalyze(
          studentObjId,
          targetTeacher,
          universityObjId,
          {
            title: target.title,
            abstractText: target.abstract || summaryOrAbstract,
            objectivesText,
            methodologyText,
          }
        );

        target.targetTeacherId = targetTeacher;
        target.departmentId = target.departmentId || supervisorProfile.departmentId;
        target.objectives = objectivesText;
        target.methodology = methodologyText;
        target.aiAnalysis = aiAnalysis;
        target.status = ProposalStatus.PENDING;
        target.sentAt = sentAt;

        return {
          updateOne: {
            filter: { _id: target._id, universityId: universityObjId },
            update: {
              $set: {
                targetTeacherId: target.targetTeacherId,
                departmentId: target.departmentId,
                objectives: target.objectives,
                methodology: target.methodology,
                aiAnalysis: target.aiAnalysis,
                status: ProposalStatus.PENDING,
                sentAt,
              },
            },
          },
        };
      })
    );

    if (preparedTargets.length > 0) {
      await FYPProposal.bulkWrite(preparedTargets);
    }

    if (targets.length > 0 && (targets[0].targetTeacherId || proposal.targetTeacherId)) {
      const leadTarget = targets[0];
      await FypChatService.ensureProposalConversation({
        universityId: proposal.universityId,
        submissionGroupId: proposal.submissionGroupId,
        proposalIds: targets.map((t) => t._id),
        title: leadTarget.title || proposal.title,
        supervisorId: (leadTarget.targetTeacherId || proposal.targetTeacherId)!,
        teamLeaderId: proposal.studentId,
        studentIds: (proposal.invitedStudents || [])
          .filter((i) => i.status === 'ACCEPTED')
          .map((i) => i.studentId),
        status: 'PROPOSAL_SENT',
        systemMessage:
          targets.length > 1
            ? `Proposal batch (${targets.length} proposals) submitted to supervisor.`
            : 'Proposal submitted to supervisor.',
      });

      void NotificationService.notifyUsers({
        universityId: proposal.universityId,
        recipientIds: [leadTarget.targetTeacherId || proposal.targetTeacherId],
        actorId: proposal.studentId,
        type: 'PROPOSAL_SUBMITTED',
        title:
          targets.length > 1
            ? `New Proposal Batch (${targets.length})`
            : 'New FYP Proposal Submitted',
        message: `Submitted "${leadTarget.title || proposal.title}" for your supervision review.`,
        link: '/teacher/proposals',
        entityType: 'FYPProposal',
        entityId: leadTarget._id.toString(),
      });
    }

    return this.populateProposalQuery(FYPProposal.findById(proposal._id));
  }

  /**
   * Create/Update a grouped batch of 1-3 drafts OR submit 2-3 proposals together under one submissionGroupId.
   */
  public static async saveOrSubmitBatch(
    studentUserId: string,
    universityId: string,
    submissionGroupIdParam: string | null,
    input: SaveOrSubmitBatchInput
  ): Promise<{ submissionGroupId: string; proposals: IFYPProposal[] }> {
    await this.ensureBatchIndexesReady();

    const studentObjId = new Types.ObjectId(studentUserId);
    const universityObjId = new Types.ObjectId(universityId);

    await this.assertStudentInSemester7(studentObjId, universityObjId);
    await this.assertStudentNotLockedByAcceptedProject(studentObjId, universityObjId);

    const groupId = (submissionGroupIdParam || '').trim() || new Types.ObjectId().toString();
    const candidateItemIds = input.proposals
      .map((item) => item.id)
      .filter((id): id is string => Boolean(id && Types.ObjectId.isValid(id)))
      .map((id) => new Types.ObjectId(id));

    const existingDocs = submissionGroupIdParam
      ? await FYPProposal.find({
          universityId: universityObjId,
          submissionGroupId: groupId,
        }).sort({ batchOrder: 1, createdAt: 1 })
      : candidateItemIds.length > 0
        ? await FYPProposal.find({
            universityId: universityObjId,
            studentId: studentObjId,
            _id: { $in: candidateItemIds },
            status: ProposalStatus.DRAFT,
          }).sort({ batchOrder: 1, createdAt: 1 })
        : [];

    if (submissionGroupIdParam && existingDocs.length === 0) {
      throw new AppError('Proposal batch not found', 404, 'NOT_FOUND');
    }

    if (existingDocs.some((doc) => doc.studentId.toString() !== studentUserId)) {
      throw new AppError('Only the proposal batch creator can edit this batch', 403, 'FORBIDDEN');
    }

    const nonEditableDoc = existingDocs.find(
      (doc) =>
        doc.status !== ProposalStatus.DRAFT &&
        doc.status !== ProposalStatus.AWAITING_TEAM_APPROVAL
    );
    if (nonEditableDoc) {
      throw new AppError(
        `This proposal batch cannot be modified because one of its items is already '${nonEditableDoc.status}'`,
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }

    if (input.action === 'SEND') {
      if (input.proposals.length < 1 || input.proposals.length > 3) {
        throw new AppError(
          'Students must submit between 1 and 3 proposals in a batch',
          400,
          'INVALID_BATCH_SIZE'
        );
      }

      const otherActive = await FYPProposal.findOne({
        studentId: studentObjId,
        universityId: universityObjId,
        submissionGroupId: { $ne: groupId },
        status: { $in: ACTIVE_PROPOSAL_STATUSES },
      });

      if (otherActive) {
        throw new AppError(
          `You already have an active proposal batch ("${otherActive.title}" in ${otherActive.status} status).`,
          409,
          'ACTIVE_PROPOSAL_EXISTS'
        );
      }
    }

    const invitedObjIds = await this.validateInvitedStudents(
      studentObjId,
      universityObjId,
      input.invitedStudentIds || [],
      undefined,
      groupId
    );

    const existingInviteStatusMap = new Map<string, any>();
    existingDocs.forEach((doc) => {
      (doc.invitedStudents || []).forEach((inv) => {
        existingInviteStatusMap.set(inv.studentId.toString(), inv);
      });
    });

    const invitedSubdocs = invitedObjIds.map((id) => {
      const prev = existingInviteStatusMap.get(id.toString());
      return prev || { studentId: id, status: 'PENDING' as const, invitedAt: new Date() };
    });

    const projectType = invitedObjIds.length > 0 ? 'Team FYP' : 'Individual FYP';

    let teacherObjId: Types.ObjectId | undefined;
    let deptObjId: Types.ObjectId | undefined = input.departmentId
      ? new Types.ObjectId(input.departmentId)
      : undefined;

    if (input.targetTeacherId && Types.ObjectId.isValid(input.targetTeacherId)) {
      teacherObjId = new Types.ObjectId(input.targetTeacherId);
      await this.assertNotBlocked(
        studentObjId,
        teacherObjId,
        universityObjId,
        'Cannot assign this supervisor due to block settings'
      );
      if (!deptObjId) {
        const sup = await SupervisorProfile.findOne({
          userId: teacherObjId,
          universityId: universityObjId,
        });
        if (sup) deptObjId = sup.departmentId;
      }
    }

    const rawItems =
      input.proposals.length > 0
        ? input.proposals.slice(0, 3)
        : [
            {
              title: 'Draft Proposal 1',
              summary: '',
              category: 'Web Development',
              technologies: [],
            },
          ];

    const plannedSize =
      input.action === 'SEND'
        ? rawItems.length
        : Math.min(3, Math.max(input.plannedCount || rawItems.length, rawItems.length));

    const existingById = new Map<string, IFYPProposal>();
    existingDocs.forEach((d) => existingById.set(d._id.toString(), d));

    const keptIds = new Set<string>();
    const hasPendingOrRejectedTeammates =
      invitedSubdocs.length > 0 && !invitedSubdocs.every((i) => i.status === 'ACCEPTED');

    const preparedItems = await Promise.all(
      rawItems.map(async (item, index) => {
        const rawTitle = (item.title || '').trim();
        const resolvedTitle =
          input.action === 'SEND'
            ? rawTitle
            : rawTitle.length >= 3
              ? rawTitle
              : `Draft Proposal ${index + 1}`;
        const cleanSummary = (item.summary || item.abstract || '').trim();
        const cleanAbstract = (item.abstract || item.summary || '').trim();
        const technologies = Array.from(
          new Set((item.technologies || []).map((t) => t.trim()).filter(Boolean))
        );
        const category = inferCategory(item.category, technologies);

        let aiAnalysis: any;
        let supervisorDeptId = deptObjId;
        let objectivesText = item.objectives?.trim() || '';
        let methodologyText = item.methodology?.trim() || '';

        if (input.action === 'SEND') {
          if (!teacherObjId) {
            throw new AppError('Please select a target faculty supervisor', 400, 'TEACHER_REQUIRED');
          }
          if (!objectivesText) {
            objectivesText =
              technologies.length > 0
                ? `Build and validate ${resolvedTitle} utilizing ${technologies.join(', ')}.`
                : cleanSummary;
          }
          if (!methodologyText) {
            methodologyText =
              technologies.length > 0
                ? `Iterative engineering and evaluation using ${technologies.join(', ')}.`
                : cleanSummary;
          }

          const analysis = await this.validateTeacherAndAnalyze(
            studentObjId,
            teacherObjId,
            universityObjId,
            {
              title: resolvedTitle,
              abstractText: cleanAbstract || cleanSummary,
              objectivesText,
              methodologyText,
              departmentId: input.departmentId,
            }
          );
          aiAnalysis = analysis.aiAnalysis;
          supervisorDeptId = supervisorDeptId || analysis.supervisorProfile.departmentId;
        }

        const resolvedStatus =
          input.action === 'SAVE_DRAFT'
            ? ProposalStatus.DRAFT
            : hasPendingOrRejectedTeammates
              ? ProposalStatus.AWAITING_TEAM_APPROVAL
              : ProposalStatus.PENDING;

        return {
          existingId: item.id,
          index,
          title: resolvedTitle,
          summary: cleanSummary,
          abstract: cleanAbstract || cleanSummary,
          objectives: objectivesText,
          methodology: methodologyText,
          category,
          technologies,
          aiAnalysis,
          supervisorDeptId,
          resolvedStatus,
        };
      })
    );

    const savedIds: Types.ObjectId[] = [];

    for (const item of preparedItems) {
      const existingDoc =
        (item.existingId && existingById.get(item.existingId)) ||
        (!item.existingId ? existingDocs[item.index] : undefined);

      if (existingDoc) {
        keptIds.add(existingDoc._id.toString());
        existingDoc.targetTeacherId = teacherObjId;
        existingDoc.departmentId = item.supervisorDeptId;
        existingDoc.title = item.title;
        existingDoc.summary = item.summary;
        existingDoc.abstract = item.abstract;
        existingDoc.objectives = item.objectives;
        existingDoc.methodology = item.methodology;
        existingDoc.category = item.category;
        existingDoc.projectType = projectType;
        existingDoc.technologies = item.technologies;
        existingDoc.invitedStudents = invitedSubdocs as any;
        existingDoc.status = item.resolvedStatus;
        existingDoc.submissionGroupId = groupId;
        existingDoc.batchSize = plannedSize;
        existingDoc.batchOrder = item.index + 1;
        existingDoc.currentStep = input.action === 'SEND' ? 5 : input.currentStep;
        existingDoc.sentAt = item.resolvedStatus === ProposalStatus.PENDING ? new Date() : undefined;
        if (item.aiAnalysis) existingDoc.aiAnalysis = item.aiAnalysis;
        await existingDoc.save();
        savedIds.push(existingDoc._id);
      } else {
        const created = await FYPProposal.create({
          studentId: studentObjId,
          targetTeacherId: teacherObjId,
          universityId: universityObjId,
          departmentId: item.supervisorDeptId,
          programId: input.programId ? new Types.ObjectId(input.programId) : undefined,
          academicSemesterId: input.academicSemesterId
            ? new Types.ObjectId(input.academicSemesterId)
            : undefined,
          title: item.title,
          summary: item.summary,
          abstract: item.abstract,
          objectives: item.objectives,
          methodology: item.methodology,
          category: item.category,
          projectType,
          technologies: item.technologies,
          invitedStudents: invitedSubdocs,
          status: item.resolvedStatus,
          submissionGroupId: groupId,
          batchSize: plannedSize,
          batchOrder: item.index + 1,
          currentStep: input.action === 'SEND' ? 5 : input.currentStep,
          sentAt: item.resolvedStatus === ProposalStatus.PENDING ? new Date() : undefined,
          aiAnalysis: item.aiAnalysis,
        });
        keptIds.add(created._id.toString());
        savedIds.push(created._id);
      }
    }

    // Remove surplus draft documents if user lowered batch size or removed proposal 3
    const idsToDelete = existingDocs
      .filter((doc) => !keptIds.has(doc._id.toString()))
      .map((doc) => doc._id);
    if (idsToDelete.length > 0) {
      await FYPProposal.deleteMany({
        _id: { $in: idsToDelete },
        status: { $in: [ProposalStatus.DRAFT, ProposalStatus.AWAITING_TEAM_APPROVAL] },
      });
    }

    const populatedList = await this.populateProposalQuery(
      FYPProposal.find({
        _id: { $in: savedIds },
        universityId: universityObjId,
      }).sort({ batchOrder: 1, createdAt: 1 })
    );

    if (
      input.action === 'SEND' &&
      !hasPendingOrRejectedTeammates &&
      teacherObjId &&
      savedIds.length > 0
    ) {
      await FypChatService.ensureProposalConversation({
        universityId: universityObjId,
        submissionGroupId: groupId,
        proposalIds: savedIds,
        title: preparedItems[0]?.title || 'FYP Proposal Batch',
        supervisorId: teacherObjId,
        teamLeaderId: studentObjId,
        studentIds: invitedSubdocs
          .filter((i) => i.status === 'ACCEPTED')
          .map((i) => i.studentId),
        status: 'PROPOSAL_SENT',
        systemMessage:
          savedIds.length > 1
            ? `Proposal batch (${savedIds.length} proposals) submitted to supervisor.`
            : 'Proposal submitted to supervisor.',
      });

      void NotificationService.notifyUsers({
        universityId: universityObjId,
        recipientIds: [teacherObjId],
        actorId: studentObjId,
        type: 'PROPOSAL_SUBMITTED',
        title:
          savedIds.length > 1
            ? `New Proposal Batch (${savedIds.length})`
            : 'New FYP Proposal Submitted',
        message: `Submitted "${preparedItems[0]?.title || 'FYP Proposal Batch'}" for your review.`,
        link: '/teacher/proposals',
        entityType: 'FYPProposal',
        entityId: savedIds[0].toString(),
      });
    } else if (input.action === 'SEND' && hasPendingOrRejectedTeammates && savedIds.length > 0) {
      const pendingInviteIds = invitedSubdocs
        .filter((i) => i.status === 'PENDING')
        .map((i) => i.studentId);
      void NotificationService.notifyUsers({
        universityId: universityObjId,
        recipientIds: pendingInviteIds,
        actorId: studentObjId,
        type: 'TEAM_INVITE',
        title: 'FYP Team Invitation',
        message: `You were invited to join "${preparedItems[0]?.title || 'an FYP team'}".`,
        link: '/student/proposals',
        entityType: 'FYPProposal',
        entityId: savedIds[0].toString(),
      });
    }

    return {
      submissionGroupId: groupId,
      proposals: populatedList,
    };
  }

  /**
   * Fetch all proposals in a submissionGroupId batch (owner, invited teammate, assigned teacher, or admin).
   */
  public static async getBatchProposals(
    submissionGroupId: string,
    callerUserId: string,
    callerRole: string,
    universityId: string
  ): Promise<IFYPProposal[]> {
    const proposals = await this.populateProposalQuery(
      FYPProposal.find({
        submissionGroupId,
        universityId: new Types.ObjectId(universityId),
      }).sort({ batchOrder: 1, createdAt: 1 })
    );

    if (proposals.length === 0) {
      throw new AppError('Proposal batch not found', 404, 'NOT_FOUND');
    }

    const sample = proposals[0];
    const ownerId = (sample.studentId as any)?._id?.toString() || sample.studentId?.toString();
    const isInvited = (sample.invitedStudents || []).some(
      (i: any) => (i.studentId?._id?.toString() || i.studentId?.toString()) === callerUserId
    );
    const teacherId =
      (sample.targetTeacherId as any)?._id?.toString() || sample.targetTeacherId?.toString();

    if (callerRole === UserRole.STUDENT && ownerId !== callerUserId && !isInvited) {
      throw new AppError('Unauthorized access to proposal batch', 403, 'FORBIDDEN');
    }
    if (callerRole === UserRole.TEACHER && teacherId !== callerUserId) {
      throw new AppError('Unauthorized access to proposal batch', 403, 'FORBIDDEN');
    }

    return proposals;
  }

  /**
   * Delete an entire draft/rejected/withdrawn batch owned by the student.
   */
  public static async deleteBatch(
    submissionGroupId: string,
    studentUserId: string,
    universityId: string
  ): Promise<void> {
    const docs = await FYPProposal.find({
      submissionGroupId,
      universityId: new Types.ObjectId(universityId),
    });

    if (docs.length === 0) {
      throw new AppError('Proposal batch not found', 404, 'NOT_FOUND');
    }

    if (docs.some((d) => d.studentId.toString() !== studentUserId)) {
      throw new AppError('Only the batch author can delete this batch', 403, 'FORBIDDEN');
    }

    const deletableStatuses = [
      ProposalStatus.DRAFT,
      ProposalStatus.REJECTED,
      ProposalStatus.WITHDRAWN,
    ];
    if (docs.some((d) => !deletableStatuses.includes(d.status))) {
      throw new AppError(
        'Cannot delete a batch with active or accepted proposals.',
        400,
        'CANNOT_DELETE_ACTIVE_PROPOSAL'
      );
    }

    await FYPProposal.deleteMany({
      submissionGroupId,
      universityId: new Types.ObjectId(universityId),
    });
  }

  /**
   * Withdraw an entire PENDING or AWAITING_TEAM_APPROVAL batch.
   */
  public static async withdrawBatch(
    submissionGroupId: string,
    studentUserId: string,
    universityId: string
  ): Promise<IFYPProposal[]> {
    const docs = await FYPProposal.find({
      submissionGroupId,
      universityId: new Types.ObjectId(universityId),
    });

    if (docs.length === 0) {
      throw new AppError('Proposal batch not found', 404, 'NOT_FOUND');
    }
    if (docs.some((d) => d.studentId.toString() !== studentUserId)) {
      throw new AppError('Unauthorized to withdraw this batch', 403, 'FORBIDDEN');
    }
    if (docs.some((d) => d.status === ProposalStatus.ACCEPTED)) {
      throw new AppError('Cannot withdraw a batch with an accepted proposal', 400, 'CANNOT_WITHDRAW_ACCEPTED');
    }

    await FYPProposal.updateMany(
      {
        submissionGroupId,
        universityId: new Types.ObjectId(universityId),
        status: {
          $in: [
            ProposalStatus.PENDING,
            ProposalStatus.AWAITING_TEAM_APPROVAL,
            ProposalStatus.REVISION_REQUESTED,
          ],
        },
      },
      { $set: { status: ProposalStatus.WITHDRAWN } }
    );

    await FypChatService.deleteProposalConversation({
      universityId,
      submissionGroupId,
      proposalIds: docs.map((d) => d._id),
    });

    return this.populateProposalQuery(
      FYPProposal.find({
        submissionGroupId,
        universityId: new Types.ObjectId(universityId),
      }).sort({ batchOrder: 1, createdAt: 1 })
    );
  }

  /**
   * Duplicate any proposal into a fresh editable DRAFT copy.
   */
  public static async duplicateProposal(
    proposalId: string,
    studentUserId: string,
    universityId: string
  ): Promise<IFYPProposal> {
    if (!Types.ObjectId.isValid(proposalId)) {
      throw new AppError('Invalid proposal ID format', 400, 'INVALID_ID');
    }

    const original = await FYPProposal.findOne({
      _id: new Types.ObjectId(proposalId),
      universityId: new Types.ObjectId(universityId),
    });

    if (!original) {
      throw new AppError('Proposal not found', 404, 'NOT_FOUND');
    }

    const isOwner = original.studentId.toString() === studentUserId;
    const isAcceptedTeammate = (original.invitedStudents || []).some(
      (i) => i.studentId.toString() === studentUserId && i.status === 'ACCEPTED'
    );

    if (!isOwner && !isAcceptedTeammate) {
      throw new AppError('Unauthorized to duplicate this proposal', 403, 'FORBIDDEN');
    }

    await this.assertStudentInSemester7(
      new Types.ObjectId(studentUserId),
      new Types.ObjectId(universityId)
    );
    await this.assertStudentNotLockedByAcceptedProject(
      new Types.ObjectId(studentUserId),
      new Types.ObjectId(universityId)
    );

    const newGroupId = new Types.ObjectId().toString();
    const copy = await FYPProposal.create({
      studentId: new Types.ObjectId(studentUserId),
      targetTeacherId: original.targetTeacherId,
      universityId: original.universityId,
      departmentId: original.departmentId,
      programId: original.programId,
      academicSemesterId: original.academicSemesterId,
      title: `${original.title} (Copy)`.slice(0, 200),
      summary: original.summary || original.abstract?.slice(0, 500),
      abstract: original.abstract,
      objectives: original.objectives,
      methodology: original.methodology,
      category: original.category,
      projectType: 'Individual FYP',
      technologies: original.technologies || [],
      invitedStudents: [],
      submissionGroupId: newGroupId,
      batchSize: 1,
      batchOrder: 1,
      currentStep: 1,
      status: ProposalStatus.DRAFT,
    });

    return this.populateProposalQuery(FYPProposal.findById(copy._id));
  }

  /**
   * Duplicate an entire grouped proposal batch (1-3 proposals) into a fresh DRAFT batch.
   */
  public static async duplicateBatch(
    submissionGroupId: string,
    studentUserId: string,
    universityId: string
  ): Promise<{ submissionGroupId: string; proposals: IFYPProposal[] }> {
    await this.ensureBatchIndexesReady();

    const studentObjId = new Types.ObjectId(studentUserId);
    const universityObjId = new Types.ObjectId(universityId);

    const originals = await FYPProposal.find({
      submissionGroupId,
      universityId: universityObjId,
    }).sort({ batchOrder: 1, createdAt: 1 });

    if (originals.length === 0) {
      throw new AppError('Proposal batch not found', 404, 'NOT_FOUND');
    }

    const sample = originals[0];
    const isOwner = sample.studentId.toString() === studentUserId;
    const isAcceptedTeammate = (sample.invitedStudents || []).some(
      (i) => i.studentId.toString() === studentUserId && i.status === 'ACCEPTED'
    );

    if (!isOwner && !isAcceptedTeammate) {
      throw new AppError('Unauthorized to duplicate this proposal batch', 403, 'FORBIDDEN');
    }

    await this.assertStudentInSemester7(studentObjId, universityObjId);
    await this.assertStudentNotLockedByAcceptedProject(studentObjId, universityObjId);

    const newGroupId = new Types.ObjectId().toString();
    const clonedDocs = await Promise.all(
      originals.slice(0, 3).map((orig, idx) =>
        FYPProposal.create({
          studentId: studentObjId,
          targetTeacherId: orig.targetTeacherId,
          universityId: orig.universityId,
          departmentId: orig.departmentId,
          programId: orig.programId,
          academicSemesterId: orig.academicSemesterId,
          title: `${orig.title} (Copy)`.slice(0, 200),
          summary: orig.summary || orig.abstract?.slice(0, 500),
          abstract: orig.abstract,
          objectives: orig.objectives,
          methodology: orig.methodology,
          category: orig.category,
          projectType: 'Individual FYP',
          technologies: orig.technologies || [],
          invitedStudents: [],
          submissionGroupId: newGroupId,
          batchSize: Math.min(3, originals.length),
          batchOrder: idx + 1,
          currentStep: 1,
          status: ProposalStatus.DRAFT,
        })
      )
    );

    const populated = await this.populateProposalQuery(
      FYPProposal.find({
        _id: { $in: clonedDocs.map((d) => d._id) },
        universityId: universityObjId,
      }).sort({ batchOrder: 1, createdAt: 1 })
    );

    return {
      submissionGroupId: newGroupId,
      proposals: populated,
    };
  }

  /**
   * Delete a DRAFT, REJECTED, or WITHDRAWN proposal.
   */
  public static async deleteProposal(
    proposalId: string,
    studentUserId: string,
    universityId: string
  ): Promise<void> {
    if (!Types.ObjectId.isValid(proposalId)) {
      throw new AppError('Invalid proposal ID format', 400, 'INVALID_ID');
    }

    const proposal = await FYPProposal.findOne({
      _id: new Types.ObjectId(proposalId),
      universityId: new Types.ObjectId(universityId),
    });

    if (!proposal) {
      throw new AppError('Proposal not found', 404, 'NOT_FOUND');
    }

    if (proposal.studentId.toString() !== studentUserId) {
      throw new AppError('Only the proposal author can delete this proposal', 403, 'FORBIDDEN');
    }

    const deletableStatuses = [
      ProposalStatus.DRAFT,
      ProposalStatus.REJECTED,
      ProposalStatus.WITHDRAWN,
    ];

    if (!deletableStatuses.includes(proposal.status)) {
      throw new AppError(
        `Proposals in '${proposal.status}' status cannot be deleted.`,
        400,
        'CANNOT_DELETE_ACTIVE_PROPOSAL'
      );
    }

    await FYPProposal.deleteOne({ _id: proposal._id });
  }

  /**
   * Retrieve all proposals submitted by (or joined as accepted teammate by) the student.
   */
  public static async getMyProposals(studentUserId: string, universityId: string): Promise<IFYPProposal[]> {
    const studentObjId = new Types.ObjectId(studentUserId);
    return this.populateProposalQuery(
      FYPProposal.find({
        universityId: new Types.ObjectId(universityId),
        $or: [
          { studentId: studentObjId },
          {
            invitedStudents: {
              $elemMatch: { studentId: studentObjId, status: 'ACCEPTED' },
            },
          },
        ],
      }).sort({ updatedAt: -1 })
    );
  }

  /**
   * Retrieve incoming teammate invites for the authenticated student.
   */
  public static async getMyTeamInvites(studentUserId: string, universityId: string): Promise<IFYPProposal[]> {
    const studentObjId = new Types.ObjectId(studentUserId);
    return this.populateProposalQuery(
      FYPProposal.find({
        universityId: new Types.ObjectId(universityId),
        status: { $nin: [ProposalStatus.DRAFT, ProposalStatus.WITHDRAWN] },
        'invitedStudents.studentId': studentObjId,
      }).sort({ updatedAt: -1 })
    );
  }

  /**
   * Invited student responds (ACCEPT or REJECT) to a proposal invite.
   */
  public static async respondToInvite(
    proposalId: string,
    studentUserId: string,
    universityId: string,
    decision: 'ACCEPT' | 'REJECT'
  ): Promise<IFYPProposal> {
    if (!Types.ObjectId.isValid(proposalId)) {
      throw new AppError('Invalid proposal ID format', 400, 'INVALID_ID');
    }

    const studentObjId = new Types.ObjectId(studentUserId);
    const universityObjId = new Types.ObjectId(universityId);

    await this.assertStudentNotLockedByAcceptedProject(studentObjId, universityObjId);

    const proposal = await FYPProposal.findOne({
      _id: new Types.ObjectId(proposalId),
      universityId: universityObjId,
      'invitedStudents.studentId': studentObjId,
    });

    if (!proposal) {
      throw new AppError('Team invitation not found', 404, 'INVITE_NOT_FOUND');
    }

    if (
      proposal.status === ProposalStatus.DRAFT ||
      proposal.status === ProposalStatus.WITHDRAWN ||
      proposal.status === ProposalStatus.REJECTED
    ) {
      throw new AppError(
        `This proposal is in '${proposal.status}' status and is no longer accepting team responses.`,
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }

    if (decision === 'ACCEPT') {
      await this.assertStudentInSemester7(
        studentObjId,
        universityObjId,
        'Only 7th Semester students can accept FYP team invitations.'
      );
      // Ensure responder does not already belong to another active FYP or active proposal
      const [existingActiveProposal, existingWorkspace] = await Promise.all([
        FYPProposal.findOne({
          _id: { $ne: proposal._id },
          universityId: universityObjId,
          status: { $in: ACTIVE_PROPOSAL_STATUSES },
          $or: [
            { studentId: studentObjId },
            {
              invitedStudents: {
                $elemMatch: { studentId: studentObjId, status: 'ACCEPTED' },
              },
            },
          ],
        }),
        ProjectWorkspace.findOne({
          universityId: universityObjId,
          studentId: studentObjId,
          status: WorkspaceStatus.IN_PROGRESS,
        }),
      ]);

      if (existingActiveProposal || existingWorkspace) {
        throw new AppError(
          'You cannot accept this invitation because you are already part of an active FYP or active proposal',
          409,
          'ALREADY_IN_ACTIVE_FYP'
        );
      }
    }

    const invite = proposal.invitedStudents.find(
      (i) => i.studentId.toString() === studentUserId
    );
    if (!invite) {
      throw new AppError('Invitation record not found', 404, 'INVITE_NOT_FOUND');
    }

    invite.status = decision === 'ACCEPT' ? 'ACCEPTED' : 'REJECTED';
    invite.respondedAt = new Date();
    await proposal.save();

    // Propagate teammate decision across all sibling proposals sharing the same submissionGroupId
    if (proposal.submissionGroupId) {
      await FYPProposal.updateMany(
        {
          _id: { $ne: proposal._id },
          universityId: universityObjId,
          submissionGroupId: proposal.submissionGroupId,
          'invitedStudents.studentId': studentObjId,
        },
        {
          $set: {
            'invitedStudents.$.status': invite.status,
            'invitedStudents.$.respondedAt': invite.respondedAt,
          },
        }
      );
    }

    if (decision === 'ACCEPT' && proposal.targetTeacherId) {
      const acceptedStudentIds = (proposal.invitedStudents || [])
        .filter((i) => i.status === 'ACCEPTED')
        .map((i) => i.studentId);

      if (
        proposal.status === ProposalStatus.PENDING ||
        proposal.status === ProposalStatus.REVISION_REQUESTED
      ) {
        await FypChatService.ensureProposalConversation({
          universityId: proposal.universityId,
          submissionGroupId: proposal.submissionGroupId,
          proposalIds: [proposal._id],
          title: proposal.title,
          supervisorId: proposal.targetTeacherId,
          teamLeaderId: proposal.studentId,
          studentIds: acceptedStudentIds,
          status:
            proposal.status === ProposalStatus.REVISION_REQUESTED
              ? 'REVISION_REQUESTED'
              : 'PROPOSAL_SENT',
        });
      } else if (proposal.status === ProposalStatus.ACCEPTED) {
        const ws = await ProjectWorkspace.findOne({ proposalId: proposal._id });
        if (ws) {
          await FypChatService.convertProposalToProjectConversation({
            universityId: proposal.universityId,
            submissionGroupId: proposal.submissionGroupId,
            proposalId: proposal._id,
            projectId: ws._id,
            title: ws.title || proposal.title,
            supervisorId: ws.supervisorId || proposal.targetTeacherId,
            teamLeaderId: ws.studentId || proposal.studentId,
            studentIds: acceptedStudentIds,
          });
        }
      }
    }

    if (
      decision === 'ACCEPT' &&
      proposal.status === ProposalStatus.AWAITING_TEAM_APPROVAL &&
      (proposal.invitedStudents || []).every((i) => i.status === 'ACCEPTED')
    ) {
      void NotificationService.notifyUsers({
        universityId: proposal.universityId,
        recipientIds: [proposal.studentId],
        actorId: studentObjId,
        type: 'TEAM_INVITE',
        title: 'All Teammates Accepted!',
        message: `All invited teammates accepted "${proposal.title}". You can now send it to your supervisor.`,
        link: '/student/proposals',
        entityType: 'FYPProposal',
        entityId: proposal._id.toString(),
      });
    }

    return this.populateProposalQuery(FYPProposal.findById(proposal._id));
  }

  /**
   * Retrieve proposals assigned to the authenticated teacher with pagination & filtering.
   * Excludes students blocked by or blocking the teacher.
   */
  public static async getReceivedProposals(
    teacherUserId: string,
    universityId: string,
    query: ProposalQueryInput
  ): Promise<{
    proposals: IFYPProposal[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    supervisorStats: {
      currentLoad: number;
      maxCapacity: number;
      isAvailable: boolean;
    } | null;
  }> {
    const teacherObjId = new Types.ObjectId(teacherUserId);
    const uniObjId = new Types.ObjectId(universityId);

    const filter: FilterQuery<IFYPProposal> = {
      targetTeacherId: teacherObjId,
      universityId: uniObjId,
      status: query.status
        ? TEACHER_VISIBLE_STATUSES.includes(query.status)
          ? query.status
          : { $in: [] }
        : { $in: TEACHER_VISIBLE_STATUSES },
    };

    const page = Math.max(1, query.page || 1);
    const limit = Math.max(1, Math.min(50, query.limit || 10));
    const skip = (page - 1) * limit;

    const [proposals, total, supervisor] = await Promise.all([
      this.populateProposalQuery(
        FYPProposal.find(filter)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
      ),
      FYPProposal.countDocuments(filter),
      SupervisorProfile.findOne({
        userId: teacherObjId,
        universityId: uniObjId,
      }),
    ]);

    return {
      proposals,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
      supervisorStats: supervisor
        ? {
            currentLoad: supervisor.currentSupervisionLoad,
            maxCapacity: supervisor.maximumSupervisionCapacity,
            isAvailable: supervisor.isAvailableForSupervision,
          }
        : null,
    };
  }

  /**
   * Teacher fetches received proposals grouped by student group / submissionGroupId.
   */
  public static async getTeacherGroupedProposals(
    teacherUserId: string,
    universityId: string,
    query: { status?: string; search?: string }
  ) {
    const teacherObjId = new Types.ObjectId(teacherUserId);
    const uniObjId = new Types.ObjectId(universityId);

    const [allProposals, supervisor, blockedLinks] = await Promise.all([
      this.populateProposalQuery(
        FYPProposal.find({
          targetTeacherId: teacherObjId,
          universityId: uniObjId,
          status: { $in: TEACHER_VISIBLE_STATUSES },
        }).sort({ sentAt: -1, createdAt: -1, batchOrder: 1 })
      ),
      SupervisorProfile.findOne({
        userId: teacherObjId,
        universityId: uniObjId,
      }),
      BlockedUser.find({
        universityId: uniObjId,
        blockerId: teacherObjId,
      })
        .select('blockedId')
        .lean(),
    ]);

    const blockedStudentIds = new Set<string>(
      blockedLinks.map((b: any) => b.blockedId?.toString()).filter(Boolean)
    );

    const groupMap = new Map<string, IFYPProposal[]>();
    allProposals.forEach((p: IFYPProposal) => {
      const key = p.submissionGroupId || `single-${p._id.toString()}`;
      const list = groupMap.get(key) || [];
      list.push(p);
      groupMap.set(key, list);
    });

    const deriveBatchStatus = (items: IFYPProposal[]): ProposalStatus => {
      if (items.some((i) => i.status === ProposalStatus.ACCEPTED)) return ProposalStatus.ACCEPTED;
      if (items.some((i) => i.status === ProposalStatus.COMPLETED)) return ProposalStatus.COMPLETED;
      if (items.every((i) => i.status === ProposalStatus.REJECTED)) return ProposalStatus.REJECTED;
      if (items.some((i) => i.status === ProposalStatus.REVISION_REQUESTED)) {
        return ProposalStatus.REVISION_REQUESTED;
      }
      return ProposalStatus.PENDING;
    };

    const searchLower = (query.search || '').trim().toLowerCase();
    const statusFilter = (query.status || 'ALL').toUpperCase();

    const groups = Array.from(groupMap.entries())
      .map(([groupKey, items]) => {
        const sortedItems = [...items].sort(
          (a, b) => (a.batchOrder || 0) - (b.batchOrder || 0)
        );
        const primary = sortedItems[0];
        const batchStatus = deriveBatchStatus(sortedItems);
        const leader: any = primary.studentId;
        const teamMembers = (primary.invitedStudents || [])
          .filter((i: any) => i.studentId)
          .map((i: any) => i.studentId);

        const submittedAt =
          primary.sentAt?.toISOString() ||
          primary.createdAt?.toISOString() ||
          new Date().toISOString();

        const leaderIdStr = leader?._id?.toString() || leader?.id || '';

        return {
          submissionGroupId: groupKey,
          isGroupedBatch: Boolean(primary.submissionGroupId),
          leader,
          isStudentBlocked: leaderIdStr ? blockedStudentIds.has(leaderIdStr) : false,
          teamMembers,
          submittedAt,
          proposalCount: sortedItems.length,
          batchStatus,
          proposals: sortedItems,
        };
      })
      .filter((g) => {
        if (statusFilter !== 'ALL') {
          if (statusFilter === 'ACCEPTED') {
            if (g.batchStatus !== ProposalStatus.ACCEPTED && g.batchStatus !== ProposalStatus.COMPLETED) {
              return false;
            }
          } else if (
            g.batchStatus !== statusFilter &&
            !g.proposals.some((p) => p.status === statusFilter)
          ) {
            return false;
          }
        }

        if (!searchLower) return true;
        const leaderName = `${g.leader?.firstName || ''} ${g.leader?.lastName || ''}`.toLowerCase();
        const leaderId = (g.leader?.identifier || '').toLowerCase();
        const teamMatch = g.teamMembers.some((m: any) =>
          `${m.firstName || ''} ${m.lastName || ''} ${m.identifier || ''}`
            .toLowerCase()
            .includes(searchLower)
        );
        const proposalMatch = g.proposals.some(
          (p) =>
            p.title.toLowerCase().includes(searchLower) ||
            (p.proposalCode || '').toLowerCase().includes(searchLower) ||
            (p.category || '').toLowerCase().includes(searchLower)
        );
        return leaderName.includes(searchLower) || leaderId.includes(searchLower) || teamMatch || proposalMatch;
      })
      .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());

    return {
      groups,
      total: groups.length,
      supervisorStats: supervisor
        ? {
            currentLoad: supervisor.currentSupervisionLoad,
            maxCapacity: supervisor.maximumSupervisionCapacity,
            isAvailable: supervisor.isAvailableForSupervision,
          }
        : null,
    };
  }

  /**
   * Teacher accepts ONE proposal, automatically rejecting siblings in the same submissionGroupId
   * and creating the active ProjectWorkspace.
   */
  public static async acceptProposal(
    proposalId: string,
    teacherUserId: string,
    universityId: string
  ): Promise<{ proposal: IFYPProposal; rejectedSiblingIds: string[] }> {
    if (!Types.ObjectId.isValid(proposalId)) {
      throw new AppError('Invalid proposal ID format', 400, 'INVALID_ID');
    }

    const proposal = await FYPProposal.findOne({
      _id: new Types.ObjectId(proposalId),
      universityId: new Types.ObjectId(universityId),
    });

    if (!proposal) {
      throw new AppError('Proposal not found in your university', 404, 'NOT_FOUND');
    }

    if (!proposal.targetTeacherId || proposal.targetTeacherId.toString() !== teacherUserId) {
      throw new AppError(
        'Unauthorized: Only the assigned supervisor can accept this proposal',
        403,
        'UNAUTHORIZED_REVIEWER'
      );
    }

    if (
      proposal.status !== ProposalStatus.PENDING &&
      proposal.status !== ProposalStatus.REVISION_REQUESTED
    ) {
      throw new AppError(
        `Cannot accept proposal in '${proposal.status}' status.`,
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }

    if (proposal.submissionGroupId) {
      const alreadyAcceptedSibling = await FYPProposal.findOne({
        _id: { $ne: proposal._id },
        universityId: new Types.ObjectId(universityId),
        submissionGroupId: proposal.submissionGroupId,
        status: { $in: [ProposalStatus.ACCEPTED, ProposalStatus.COMPLETED] },
      }).select('title');

      if (alreadyAcceptedSibling) {
        throw new AppError(
          `Only one proposal per group batch can be accepted ("${alreadyAcceptedSibling.title}" is already accepted).`,
          409,
          'BATCH_ALREADY_ACCEPTED'
        );
      }
    }

    const supervisor = await SupervisorProfile.findOne({
      userId: new Types.ObjectId(teacherUserId),
      universityId: new Types.ObjectId(universityId),
    });

    if (!supervisor) {
      throw new AppError('Supervisor profile not found', 404, 'SUPERVISOR_NOT_FOUND');
    }

    if (supervisor.currentSupervisionLoad >= supervisor.maximumSupervisionCapacity) {
      throw new AppError(
        `Cannot accept proposal. Maximum supervision capacity (${supervisor.maximumSupervisionCapacity} projects) has been reached.`,
        400,
        'CAPACITY_EXCEEDED'
      );
    }

    const updatedSupervisor = await SupervisorProfile.findOneAndUpdate(
      {
        _id: supervisor._id,
        $expr: { $lt: ['$currentSupervisionLoad', '$maximumSupervisionCapacity'] },
      },
      { $inc: { currentSupervisionLoad: 1 } },
      { new: true }
    );

    if (!updatedSupervisor) {
      throw new AppError(
        'Supervision capacity was just exhausted by a simultaneous acceptance. Unable to accept.',
        409,
        'CAPACITY_EXCEEDED'
      );
    }

    const now = new Date();
    const reviewerObjId = new Types.ObjectId(teacherUserId);

    proposal.status = ProposalStatus.ACCEPTED;
    proposal.reviewedAt = now;
    proposal.reviewedBy = reviewerObjId;
    proposal.rejectionReason = undefined;
    proposal.revisionFeedback = undefined;
    proposal.revisionNotes = undefined;
    await proposal.save();

    // Automatically reject other proposals in the same group batch
    let rejectedSiblingIds: string[] = [];
    if (proposal.submissionGroupId) {
      const siblingDocs = await FYPProposal.find({
        _id: { $ne: proposal._id },
        universityId: new Types.ObjectId(universityId),
        submissionGroupId: proposal.submissionGroupId,
        status: { $nin: [ProposalStatus.ACCEPTED, ProposalStatus.COMPLETED, ProposalStatus.REJECTED] },
      }).select('_id');

      rejectedSiblingIds = siblingDocs.map((s) => s._id.toString());

      if (rejectedSiblingIds.length > 0) {
        await FYPProposal.updateMany(
          { _id: { $in: siblingDocs.map((s) => s._id) } },
          {
            $set: {
              status: ProposalStatus.REJECTED,
              rejectionReason: `Automatically rejected because sibling proposal "${proposal.title}" in your batch was accepted.`,
              reviewedAt: now,
              reviewedBy: reviewerObjId,
            },
            $unset: {
              revisionFeedback: '',
              revisionNotes: '',
            },
          }
        );
      }
    }

    const existingWorkspace = await ProjectWorkspace.findOne({ proposalId: proposal._id });
    let workspaceDoc = existingWorkspace;
    if (!workspaceDoc) {
      const acceptedMemberIds = (proposal.invitedStudents || [])
        .filter((i) => i.status === 'ACCEPTED')
        .map((i) => i.studentId);
      const starter = buildStarterProjectData(proposal.studentId, {
        title: proposal.title,
        technologies: proposal.technologies || [],
      });

      workspaceDoc = await ProjectWorkspace.create({
        proposalId: proposal._id,
        studentId: proposal.studentId,
        members: acceptedMemberIds,
        supervisorId: reviewerObjId,
        universityId: new Types.ObjectId(universityId),
        title: proposal.title,
        summary: proposal.summary || proposal.abstract || '',
        category: proposal.category || 'Software Engineering',
        technologies: proposal.technologies || [],
        ...starter,
        status: WorkspaceStatus.IN_PROGRESS,
      });
    }

    const acceptedTeamIds = (proposal.invitedStudents || [])
      .filter((i) => i.status === 'ACCEPTED')
      .map((i) => i.studentId);

    await FypChatService.convertProposalToProjectConversation({
      universityId,
      submissionGroupId: proposal.submissionGroupId,
      proposalId: proposal._id,
      projectId: workspaceDoc._id,
      title: workspaceDoc.title || proposal.title,
      supervisorId: reviewerObjId,
      teamLeaderId: proposal.studentId,
      studentIds: acceptedTeamIds,
    });

    void NotificationService.notifyUsers({
      universityId,
      recipientIds: [proposal.studentId, ...acceptedTeamIds],
      actorId: reviewerObjId,
      type: 'PROPOSAL_DECISION',
      title: 'Proposal Accepted — Workspace Ready',
      message: `Your proposal "${proposal.title}" was accepted! Your shared FYP workspace is now active.`,
      link: '/student/project',
      entityType: 'ProjectWorkspace',
      entityId: workspaceDoc._id.toString(),
    });

    const populated = await this.populateProposalQuery(FYPProposal.findById(proposal._id));
    return { proposal: populated, rejectedSiblingIds };
  }

  /**
   * Teacher requests mandatory revision notes on a single proposal without affecting batch siblings.
   */
  public static async requestProposalRevision(
    proposalId: string,
    teacherUserId: string,
    universityId: string,
    revisionNotes: string
  ): Promise<IFYPProposal> {
    if (!Types.ObjectId.isValid(proposalId)) {
      throw new AppError('Invalid proposal ID format', 400, 'INVALID_ID');
    }

    const cleanNotes = (revisionNotes || '').trim();
    if (!cleanNotes) {
      throw new AppError('Revision notes are required', 400, 'REVISION_NOTES_REQUIRED');
    }

    const proposal = await FYPProposal.findOne({
      _id: new Types.ObjectId(proposalId),
      universityId: new Types.ObjectId(universityId),
    });

    if (!proposal) {
      throw new AppError('Proposal not found in your university', 404, 'NOT_FOUND');
    }

    if (!proposal.targetTeacherId || proposal.targetTeacherId.toString() !== teacherUserId) {
      throw new AppError(
        'Unauthorized: Only the assigned supervisor can request revisions',
        403,
        'UNAUTHORIZED_REVIEWER'
      );
    }

    if (
      proposal.status !== ProposalStatus.PENDING &&
      proposal.status !== ProposalStatus.REVISION_REQUESTED
    ) {
      throw new AppError(
        `Cannot request revision for proposal in '${proposal.status}' status.`,
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }

    proposal.status = ProposalStatus.REVISION_REQUESTED;
    proposal.revisionNotes = cleanNotes;
    proposal.revisionFeedback = cleanNotes;
    proposal.rejectionReason = undefined;
    proposal.reviewedAt = new Date();
    proposal.reviewedBy = new Types.ObjectId(teacherUserId);
    await proposal.save();

    if (proposal.targetTeacherId) {
      await FypChatService.markRevisionRequested({
        universityId,
        submissionGroupId: proposal.submissionGroupId,
        proposalIds: [proposal._id],
        title: proposal.title,
        supervisorId: proposal.targetTeacherId,
        teamLeaderId: proposal.studentId,
        studentIds: (proposal.invitedStudents || [])
          .filter((i) => i.status === 'ACCEPTED')
          .map((i) => i.studentId),
        systemMessage: `Supervisor requested revisions on "${proposal.title}".`,
      });
    }

    const revStudentIds = (proposal.invitedStudents || [])
      .filter((i) => i.status === 'ACCEPTED')
      .map((i) => i.studentId);
    void NotificationService.notifyUsers({
      universityId,
      recipientIds: [proposal.studentId, ...revStudentIds],
      actorId: teacherUserId,
      type: 'PROPOSAL_DECISION',
      title: 'Proposal Revision Requested',
      message: `Your supervisor requested revisions on "${proposal.title}".`,
      link: '/student/proposals',
      entityType: 'FYPProposal',
      entityId: proposal._id.toString(),
    });

    return this.populateProposalQuery(FYPProposal.findById(proposal._id));
  }

  /**
   * Teacher rejects every reviewable proposal in a grouped submission batch.
   */
  public static async rejectBatch(
    submissionGroupId: string,
    teacherUserId: string,
    universityId: string,
    rejectionReason?: string
  ): Promise<IFYPProposal[]> {
    const teacherObjId = new Types.ObjectId(teacherUserId);
    const uniObjId = new Types.ObjectId(universityId);

    const docs = await FYPProposal.find({
      submissionGroupId,
      targetTeacherId: teacherObjId,
      universityId: uniObjId,
    });

    if (docs.length === 0) {
      throw new AppError('Proposal batch not found for this supervisor', 404, 'NOT_FOUND');
    }

    if (
      docs.some(
        (d) => d.status === ProposalStatus.ACCEPTED || d.status === ProposalStatus.COMPLETED
      )
    ) {
      throw new AppError(
        'Cannot reject all proposals because one proposal in this batch is already accepted.',
        400,
        'BATCH_ALREADY_ACCEPTED'
      );
    }

    const reasonText =
      (rejectionReason || '').trim() ||
      'All proposals in this group batch were declined by the supervisor.';

    await FYPProposal.updateMany(
      {
        submissionGroupId,
        targetTeacherId: teacherObjId,
        universityId: uniObjId,
        status: {
          $in: [
            ProposalStatus.PENDING,
            ProposalStatus.REVISION_REQUESTED,
            ProposalStatus.AWAITING_TEAM_APPROVAL,
          ],
        },
      },
      {
        $set: {
          status: ProposalStatus.REJECTED,
          rejectionReason: reasonText,
          reviewedAt: new Date(),
          reviewedBy: teacherObjId,
        },
        $unset: {
          revisionFeedback: '',
          revisionNotes: '',
        },
      }
    );

    await FypChatService.deleteProposalConversation({
      universityId,
      submissionGroupId,
      proposalIds: docs.map((d) => d._id),
    });

    const batchLeaderIds = Array.from(new Set(docs.map((d) => d.studentId.toString())));
    void NotificationService.notifyUsers({
      universityId,
      recipientIds: batchLeaderIds,
      actorId: teacherUserId,
      type: 'PROPOSAL_DECISION',
      title: 'Proposal Batch Rejected',
      message: `Your supervisor declined the proposal batch "${docs[0]?.title || 'FYP Proposal'}".`,
      link: '/student/proposals',
      entityType: 'FYPProposal',
      entityId: docs[0]?._id?.toString(),
    });

    return this.populateProposalQuery(
      FYPProposal.find({
        submissionGroupId,
        targetTeacherId: teacherObjId,
        universityId: uniObjId,
      }).sort({ batchOrder: 1, createdAt: 1 })
    );
  }

  /**
   * Teacher reviews an assigned pending proposal (ACCEPT, REJECT, or REQUEST_REVISION).
   */
  public static async reviewProposal(
    proposalId: string,
    teacherUserId: string,
    universityId: string,
    input: ReviewProposalInput
  ): Promise<IFYPProposal> {
    if (input.decision === 'ACCEPT') {
      const { proposal } = await this.acceptProposal(proposalId, teacherUserId, universityId);
      return proposal;
    }

    if (input.decision === 'REQUEST_REVISION') {
      const reasonText = (input.feedback || input.rejectionReason || '').trim();
      return this.requestProposalRevision(proposalId, teacherUserId, universityId, reasonText);
    }

    if (input.decision === 'REJECT') {
      if (!Types.ObjectId.isValid(proposalId)) {
        throw new AppError('Invalid proposal ID format', 400, 'INVALID_ID');
      }

      const proposal = await FYPProposal.findOne({
        _id: new Types.ObjectId(proposalId),
        universityId: new Types.ObjectId(universityId),
      });

      if (!proposal) {
        throw new AppError('Proposal not found in your university', 404, 'NOT_FOUND');
      }

      if (!proposal.targetTeacherId || proposal.targetTeacherId.toString() !== teacherUserId) {
        throw new AppError(
          'Unauthorized: Only the assigned supervisor can review this proposal',
          403,
          'UNAUTHORIZED_REVIEWER'
        );
      }

      if (
        proposal.status !== ProposalStatus.PENDING &&
        proposal.status !== ProposalStatus.REVISION_REQUESTED
      ) {
        throw new AppError(
          `Cannot reject proposal in '${proposal.status}' status.`,
          400,
          'INVALID_STATUS_TRANSITION'
        );
      }

      const reasonText =
        (input.feedback || input.rejectionReason || '').trim() ||
        'Proposal rejected by the supervisor.';

      proposal.status = ProposalStatus.REJECTED;
      proposal.rejectionReason = reasonText;
      proposal.revisionFeedback = undefined;
      proposal.revisionNotes = undefined;
      proposal.reviewedAt = new Date();
      proposal.reviewedBy = new Types.ObjectId(teacherUserId);

      await proposal.save();

      if (proposal.submissionGroupId) {
        const remainingActive = await FYPProposal.find({
          universityId: proposal.universityId,
          submissionGroupId: proposal.submissionGroupId,
          status: {
            $in: [
              ProposalStatus.AWAITING_TEAM_APPROVAL,
              ProposalStatus.PENDING,
              ProposalStatus.REVISION_REQUESTED,
              ProposalStatus.ACCEPTED,
              ProposalStatus.COMPLETED,
            ],
          },
        }).sort({ batchOrder: 1, createdAt: 1 });

        if (remainingActive.length === 0) {
          await FypChatService.deleteProposalConversation({
            universityId,
            submissionGroupId: proposal.submissionGroupId,
            proposalIds: [proposal._id],
          });
        } else {
          await FypChatService.syncProposalConversationMetadata({
            universityId,
            submissionGroupId: proposal.submissionGroupId,
            proposalId: remainingActive[0]._id,
            title: remainingActive[0].title,
            activeProposalIds: remainingActive.map((r) => r._id),
            status: remainingActive.some((r) => r.status === ProposalStatus.PENDING)
              ? 'PROPOSAL_SENT'
              : remainingActive.some((r) => r.status === ProposalStatus.REVISION_REQUESTED)
                ? 'REVISION_REQUESTED'
                : undefined,
          });
        }
      } else {
        await FypChatService.deleteProposalConversation({
          universityId,
          proposalIds: [proposal._id],
        });
      }

      const rejStudentIds = (proposal.invitedStudents || [])
        .filter((i) => i.status === 'ACCEPTED')
        .map((i) => i.studentId);
      void NotificationService.notifyUsers({
        universityId,
        recipientIds: [proposal.studentId, ...rejStudentIds],
        actorId: teacherUserId,
        type: 'PROPOSAL_DECISION',
        title: 'Proposal Rejected',
        message: `Your proposal "${proposal.title}" was declined by the supervisor.`,
        link: '/student/proposals',
        entityType: 'FYPProposal',
        entityId: proposal._id.toString(),
      });

      return this.populateProposalQuery(FYPProposal.findById(proposal._id));
    }

    throw new AppError('Invalid decision value', 400, 'INVALID_DECISION');
  }

  /**
   * Student withdraws their own PENDING proposal ONLY.
   */
  public static async withdrawProposal(
    proposalId: string,
    studentUserId: string,
    universityId: string
  ): Promise<IFYPProposal> {
    if (!Types.ObjectId.isValid(proposalId)) {
      throw new AppError('Invalid proposal ID format', 400, 'INVALID_ID');
    }

    const proposal = await FYPProposal.findOne({
      _id: new Types.ObjectId(proposalId),
      universityId: new Types.ObjectId(universityId),
    });

    if (!proposal) {
      throw new AppError('Proposal not found', 404, 'NOT_FOUND');
    }

    if (proposal.studentId.toString() !== studentUserId) {
      throw new AppError('Unauthorized: You cannot withdraw another student\'s proposal', 403, 'FORBIDDEN');
    }

    if (proposal.status === ProposalStatus.ACCEPTED) {
      throw new AppError(
        'Accepted proposals cannot be withdrawn directly. Please contact your supervisor or academic department.',
        400,
        'CANNOT_WITHDRAW_ACCEPTED'
      );
    }

    if (
      proposal.status !== ProposalStatus.PENDING &&
      proposal.status !== ProposalStatus.AWAITING_TEAM_APPROVAL
    ) {
      throw new AppError(
        `Cannot withdraw proposal with status '${proposal.status}'. Only PENDING or AWAITING_TEAM_APPROVAL proposals can be withdrawn.`,
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }

    proposal.status = ProposalStatus.WITHDRAWN;
    await proposal.save();

    if (proposal.submissionGroupId) {
      const remainingActive = await FYPProposal.find({
        universityId: proposal.universityId,
        submissionGroupId: proposal.submissionGroupId,
        status: {
          $in: [
            ProposalStatus.AWAITING_TEAM_APPROVAL,
            ProposalStatus.PENDING,
            ProposalStatus.REVISION_REQUESTED,
            ProposalStatus.ACCEPTED,
            ProposalStatus.COMPLETED,
          ],
        },
      }).sort({ batchOrder: 1, createdAt: 1 });

      if (remainingActive.length === 0) {
        await FypChatService.deleteProposalConversation({
          universityId,
          submissionGroupId: proposal.submissionGroupId,
          proposalIds: [proposal._id],
        });
      } else {
        await FypChatService.syncProposalConversationMetadata({
          universityId,
          submissionGroupId: proposal.submissionGroupId,
          proposalId: remainingActive[0]._id,
          title: remainingActive[0].title,
          activeProposalIds: remainingActive.map((r) => r._id),
        });
      }
    } else {
      await FypChatService.deleteProposalConversation({
        universityId,
        proposalIds: [proposal._id],
      });
    }

    return this.populateProposalQuery(FYPProposal.findById(proposal._id));
  }

  /**
   * Authorized completion workflow (releasing supervisor capacity).
   */
  public static async completeProposal(
    proposalId: string,
    callerUserId: string,
    callerRole: string,
    universityId: string
  ): Promise<IFYPProposal> {
    if (!Types.ObjectId.isValid(proposalId)) {
      throw new AppError('Invalid proposal ID format', 400, 'INVALID_ID');
    }

    const proposal = await FYPProposal.findOne({
      _id: new Types.ObjectId(proposalId),
      universityId: new Types.ObjectId(universityId),
    });

    if (!proposal) {
      throw new AppError('Proposal not found', 404, 'NOT_FOUND');
    }

    if (
      callerRole !== UserRole.ADMIN &&
      proposal.targetTeacherId?.toString() !== callerUserId
    ) {
      throw new AppError(
        'Unauthorized: Only administrators or the assigned supervisor can complete a project proposal',
        403,
        'FORBIDDEN'
      );
    }

    if (proposal.status !== ProposalStatus.ACCEPTED) {
      throw new AppError(
        `Cannot complete proposal with status '${proposal.status}'. Only ACCEPTED proposals can be transitioned to COMPLETED.`,
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }

    if (proposal.targetTeacherId) {
      await SupervisorProfile.updateOne(
        {
          userId: proposal.targetTeacherId,
          universityId: new Types.ObjectId(universityId),
          currentSupervisionLoad: { $gt: 0 },
        },
        {
          $inc: { currentSupervisionLoad: -1 },
        }
      );
    }

    proposal.status = ProposalStatus.COMPLETED;
    await proposal.save();

    await ProjectWorkspace.updateOne(
      {
        proposalId: proposal._id,
        universityId: proposal.universityId,
      },
      {
        $set: { status: WorkspaceStatus.COMPLETED },
      }
    );

    await FypChatService.syncWorkspaceCompletionStatus({
      universityId,
      proposalId: proposal._id,
      isCompleted: true,
    });

    const acceptedTeammates = (proposal.invitedStudents || [])
      .filter((i) => i.status === 'ACCEPTED')
      .map((i) => i.studentId);
    void NotificationService.notifyUsers({
      universityId,
      recipientIds: [proposal.studentId, ...acceptedTeammates],
      actorId: callerUserId,
      type: 'PROJECT_COMPLETED',
      title: 'FYP Project Marked Completed',
      message: `Congratulations! "${proposal.title}" has been marked COMPLETED.`,
      link: '/student/project',
      entityType: 'FYPProposal',
      entityId: proposal._id.toString(),
    });
    if (proposal.targetTeacherId) {
      void NotificationService.notifyUsers({
        universityId,
        recipientIds: [proposal.targetTeacherId],
        actorId: callerUserId,
        type: 'PROJECT_COMPLETED',
        title: 'Supervised FYP Completed',
        message: `Project "${proposal.title}" was marked COMPLETED and your capacity slot is released.`,
        link: '/teacher/projects',
        entityType: 'FYPProposal',
        entityId: proposal._id.toString(),
      });
    }

    return this.populateProposalQuery(FYPProposal.findById(proposal._id));
  }

  /**
   * University-wide administrative proposal monitoring with filters and tenant isolation.
   */
  public static async getAdminProposals(
    universityId: string,
    query: ProposalQueryInput
  ): Promise<{
    proposals: IFYPProposal[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const filter: FilterQuery<IFYPProposal> = {
      universityId: new Types.ObjectId(universityId),
      status: query.status
        ? query.status
        : { $nin: [ProposalStatus.DRAFT, ProposalStatus.AWAITING_TEAM_APPROVAL] },
    };

    if (query.departmentId) {
      filter.departmentId = new Types.ObjectId(query.departmentId);
    }
    if (query.targetTeacherId) {
      filter.targetTeacherId = new Types.ObjectId(query.targetTeacherId);
    }
    if (query.search) {
      filter.title = { $regex: query.search, $options: 'i' };
    }

    const page = Math.max(1, query.page || 1);
    const limit = Math.max(1, Math.min(50, query.limit || 10));
    const skip = (page - 1) * limit;

    const [proposals, total] = await Promise.all([
      this.populateProposalQuery(
        FYPProposal.find(filter)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
      ),
      FYPProposal.countDocuments(filter),
    ]);

    const proposalIds = proposals.map((p: IFYPProposal) => p._id);
    const workspaces =
      proposalIds.length > 0
        ? await ProjectWorkspace.find({
            proposalId: { $in: proposalIds },
            universityId: new Types.ObjectId(universityId),
          })
            .select('_id proposalId currentPhase status')
            .lean()
        : [];

    const workspaceByProposalId = new Map<
      string,
      { workspaceId: string; workspacePhase: string; workspaceStatus: string }
    >();
    workspaces.forEach((ws: any) => {
      workspaceByProposalId.set(ws.proposalId.toString(), {
        workspaceId: ws._id.toString(),
        workspacePhase: ws.currentPhase || 'FYP_1',
        workspaceStatus: ws.status,
      });
    });

    const enrichedProposals = proposals.map((p: any) => {
      const json = typeof p.toJSON === 'function' ? p.toJSON() : { ...p };
      const wsInfo = workspaceByProposalId.get((p._id || json.id).toString());
      if (wsInfo) {
        json.workspaceId = wsInfo.workspaceId;
        json.workspacePhase = wsInfo.workspacePhase;
        json.workspaceStatus = wsInfo.workspaceStatus;
      }
      return json;
    });

    return {
      proposals: enrichedProposals,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  /**
   * Get single proposal by ID with role-based access validation.
   */
  public static async getProposalById(
    proposalId: string,
    callerUserId: string,
    callerRole: string,
    universityId: string
  ): Promise<IFYPProposal> {
    if (!Types.ObjectId.isValid(proposalId)) {
      throw new AppError('Invalid proposal ID format', 400, 'INVALID_ID');
    }

    const proposal = await this.populateProposalQuery(
      FYPProposal.findOne({
        _id: new Types.ObjectId(proposalId),
        universityId: new Types.ObjectId(universityId),
      })
    );

    if (!proposal) {
      throw new AppError('Proposal not found in your university', 404, 'NOT_FOUND');
    }

    const ownerId = (proposal.studentId as any)?._id?.toString() || proposal.studentId?.toString();
    const isInvited = (proposal.invitedStudents || []).some(
      (i: any) => (i.studentId?._id?.toString() || i.studentId?.toString()) === callerUserId
    );

    if (callerRole === UserRole.STUDENT && ownerId !== callerUserId && !isInvited) {
      throw new AppError('Unauthorized access to proposal', 403, 'FORBIDDEN');
    }

    const teacherId =
      (proposal.targetTeacherId as any)?._id?.toString() || proposal.targetTeacherId?.toString();
    if (callerRole === UserRole.TEACHER) {
      if (teacherId !== callerUserId) {
        throw new AppError('Unauthorized access to proposal', 403, 'FORBIDDEN');
      }
      if (!TEACHER_VISIBLE_STATUSES.includes(proposal.status)) {
        throw new AppError(
          'This proposal has not been sent to the supervisor yet',
          403,
          'PROPOSAL_NOT_SENT'
        );
      }
    }

    return proposal;
  }

  /**
   * Cancel/revoke a pending (or declined) team invite by the proposal creator.
   * Updates all proposals sharing the same submissionGroupId so the batch stays consistent.
   */
  public static async cancelTeamInvite(
    targetId: string,
    teammateStudentId: string,
    callerUserId: string,
    universityId: string,
    byGroup = false
  ): Promise<IFYPProposal[]> {
    if (!Types.ObjectId.isValid(teammateStudentId)) {
      throw new AppError('Invalid teammate ID format', 400, 'INVALID_ID');
    }
    if (!byGroup && !Types.ObjectId.isValid(targetId)) {
      throw new AppError('Invalid proposal ID format', 400, 'INVALID_ID');
    }

    const universityObjId = new Types.ObjectId(universityId);
    let docs: IFYPProposal[] = [];

    if (byGroup) {
      docs = await FYPProposal.find({
        submissionGroupId: targetId,
        universityId: universityObjId,
      }).sort({ batchOrder: 1, createdAt: 1 });
    } else {
      const single = await FYPProposal.findOne({
        _id: new Types.ObjectId(targetId),
        universityId: universityObjId,
      });
      if (!single) {
        throw new AppError('Proposal not found', 404, 'NOT_FOUND');
      }
      docs = single.submissionGroupId
        ? await FYPProposal.find({
            submissionGroupId: single.submissionGroupId,
            universityId: universityObjId,
          }).sort({ batchOrder: 1, createdAt: 1 })
        : [single];
    }

    if (docs.length === 0) {
      throw new AppError('Proposal batch not found', 404, 'NOT_FOUND');
    }

    if (docs[0].studentId.toString() !== callerUserId) {
      throw new AppError(
        'Only the proposal creator can cancel team invitations',
        403,
        'FORBIDDEN'
      );
    }

    const blockedDoc = docs.find(
      (d) =>
        d.status !== ProposalStatus.DRAFT &&
        d.status !== ProposalStatus.AWAITING_TEAM_APPROVAL &&
        d.status !== ProposalStatus.REVISION_REQUESTED
    );
    if (blockedDoc) {
      throw new AppError(
        `Team invitations cannot be cancelled while proposal is in '${blockedDoc.status}' status`,
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }

    const matchingInvite = (docs[0].invitedStudents || []).find(
      (inv) => inv.studentId.toString() === teammateStudentId
    );
    if (!matchingInvite) {
      throw new AppError('Team invitation not found for this student', 404, 'INVITE_NOT_FOUND');
    }
    if (matchingInvite.status === 'ACCEPTED') {
      throw new AppError(
        'Cannot cancel an invitation that has already been accepted',
        400,
        'INVITE_ALREADY_ACCEPTED'
      );
    }

    const savedIds = docs.map((doc) => doc._id);
    if (docs.length > 0) {
      await FYPProposal.bulkWrite(
        docs.map((doc) => {
          const remaining = (doc.invitedStudents || []).filter(
            (inv) => inv.studentId.toString() !== teammateStudentId
          );
          return {
            updateOne: {
              filter: { _id: doc._id, universityId: universityObjId },
              update: {
                $set: {
                  invitedStudents: remaining as any,
                  projectType: remaining.length > 0 ? 'Team FYP' : 'Individual FYP',
                },
              },
            },
          };
        })
      );
    }

    return this.populateProposalQuery(
      FYPProposal.find({
        _id: { $in: savedIds },
        universityId: universityObjId,
      }).sort({ batchOrder: 1, createdAt: 1 })
    );
  }

  /**
   * Checks whether the caller currently has a target user blocked.
   */
  public static async isUserBlockedByCaller(
    callerUserId: string,
    targetUserId: string,
    universityId: string
  ): Promise<boolean> {
    if (!Types.ObjectId.isValid(callerUserId) || !Types.ObjectId.isValid(targetUserId)) {
      return false;
    }
    const exists = await BlockedUser.exists({
      universityId: new Types.ObjectId(universityId),
      blockerId: new Types.ObjectId(callerUserId),
      blockedId: new Types.ObjectId(targetUserId),
    });
    return Boolean(exists);
  }
}
