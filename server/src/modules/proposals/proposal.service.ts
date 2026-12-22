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
import { AppError } from '../../utils/AppError.js';
import { AccountStatus, UserRole } from '../../constants/roles.js';
import { VerificationStatus } from '../../constants/teacher.js';
import { TeacherProfileService } from '../teacherProfiles/teacherProfile.service.js';
import {
  SubmitProposalInput,
  UpdateProposalInput,
  ReviewProposalInput,
  ProposalQueryInput,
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
];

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
   * Validates invited student IDs (same university, not self, not blocked, not already in active FYP).
   */
  private static async validateInvitedStudents(
    ownerId: Types.ObjectId,
    universityId: Types.ObjectId,
    invitedIds: string[],
    excludeProposalId?: Types.ObjectId
  ): Promise<Types.ObjectId[]> {
    const uniqueIds = Array.from(new Set(invitedIds)).filter((id) => id !== ownerId.toString());
    if (uniqueIds.length === 0) return [];

    const objectIds = uniqueIds.map((id) => new Types.ObjectId(id));

    const students = await User.find({
      _id: { $in: objectIds },
      universityId,
      role: UserRole.STUDENT,
      isApproved: true,
    }).select('_id firstName lastName');

    if (students.length !== objectIds.length) {
      throw new AppError(
        'One or more invited teammates are invalid or unapproved students in your university',
        400,
        'INVALID_TEAMMATE'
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

    let supervisorProfile = await SupervisorProfile.findOne({
      userId: teacherObjId,
      universityId: universityObjId,
    });

    if (!supervisorProfile && teacherUser.isApproved && teacherUser.status === AccountStatus.ACTIVE) {
      await TeacherProfileService.ensureProfilesForApprovedTeacher(teacherUser);
      supervisorProfile = await SupervisorProfile.findOne({
        userId: teacherObjId,
        universityId: universityObjId,
      });
    }

    if (!supervisorProfile) {
      throw new AppError(
        'Target teacher has not registered as an FYP supervisor',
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

    await this.assertStudentNotLockedByAcceptedProject(studentObjId, universityObjId);
    const targetStatus = input.status || ProposalStatus.PENDING;

    await this.assertStudentNotLockedByAcceptedProject(studentObjId, universityObjId);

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
        sentAt: hasTeamInvites ? undefined : new Date(),
        aiAnalysis,
      });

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

    if (input.action === 'SEND') {
      // Enforce Single Active Lock excluding current proposal
      const otherActive = await FYPProposal.findOne({
        _id: { $ne: proposal._id },
        studentId: studentObjId,
        status: { $in: ACTIVE_PROPOSAL_STATUSES },
      });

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

    // Verify Single Active Proposal Lock excluding current proposal
    const otherActive = await FYPProposal.findOne({
      _id: { $ne: proposal._id },
      studentId: studentObjId,
      status: { $in: ACTIVE_PROPOSAL_STATUSES },
    });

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

    const summaryOrAbstract = (proposal.summary || proposal.abstract || '').trim();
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
    proposal.status = ProposalStatus.PENDING;
    proposal.sentAt = new Date();

    await proposal.save();
    return this.populateProposalQuery(FYPProposal.findById(proposal._id));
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

    await this.assertStudentNotLockedByAcceptedProject(
      new Types.ObjectId(studentUserId),
      new Types.ObjectId(universityId)
    );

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
      status: ProposalStatus.DRAFT,
    });

    return this.populateProposalQuery(FYPProposal.findById(copy._id));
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
   * Teacher reviews an assigned pending proposal (ACCEPT, REJECT, or REQUEST_REVISION).
   */
  public static async reviewProposal(
    proposalId: string,
    teacherUserId: string,
    universityId: string,
    input: ReviewProposalInput
  ): Promise<IFYPProposal> {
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

    if (proposal.status !== ProposalStatus.PENDING) {
      throw new AppError(
        `Cannot review proposal. Proposal is currently in '${proposal.status}' status (only PENDING proposals can be reviewed).`,
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }

    const reasonText = (input.feedback || input.rejectionReason || '').trim();

    if (input.decision === 'REJECT') {
      if (reasonText.length < 5) {
        throw new AppError(
          'A constructive rejection reason of at least 5 characters is required',
          400,
          'REJECTION_REASON_REQUIRED'
        );
      }

      proposal.status = ProposalStatus.REJECTED;
      proposal.rejectionReason = reasonText;
      proposal.revisionFeedback = undefined;
      proposal.reviewedAt = new Date();
      proposal.reviewedBy = new Types.ObjectId(teacherUserId);

      await proposal.save();
      return this.populateProposalQuery(FYPProposal.findById(proposal._id));
    }

    if (input.decision === 'REQUEST_REVISION') {
      if (reasonText.length < 5) {
        throw new AppError(
          'Revision feedback of at least 5 characters is required',
          400,
          'REVISION_FEEDBACK_REQUIRED'
        );
      }

      proposal.status = ProposalStatus.REVISION_REQUESTED;
      proposal.revisionFeedback = reasonText;
      proposal.rejectionReason = undefined;
      proposal.reviewedAt = new Date();
      proposal.reviewedBy = new Types.ObjectId(teacherUserId);

      await proposal.save();
      return this.populateProposalQuery(FYPProposal.findById(proposal._id));
    }

    if (input.decision === 'ACCEPT') {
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
        {
          $inc: { currentSupervisionLoad: 1 },
        },
        { new: true }
      );

      if (!updatedSupervisor) {
        throw new AppError(
          'Supervision capacity was just exhausted by a simultaneous acceptance. Unable to accept.',
          409,
          'CAPACITY_EXCEEDED'
        );
      }

      proposal.status = ProposalStatus.ACCEPTED;
      proposal.reviewedAt = new Date();
      proposal.reviewedBy = new Types.ObjectId(teacherUserId);
      proposal.rejectionReason = undefined;
      proposal.revisionFeedback = undefined;

      await proposal.save();

      const existingWorkspace = await ProjectWorkspace.findOne({ proposalId: proposal._id });
      if (!existingWorkspace) {
        const acceptedMemberIds = (proposal.invitedStudents || [])
          .filter((i) => i.status === 'ACCEPTED')
          .map((i) => i.studentId);
        const starter = buildStarterProjectData(proposal.studentId, {
          title: proposal.title,
          technologies: proposal.technologies || [],
        });

        await ProjectWorkspace.create({
          proposalId: proposal._id,
          studentId: proposal.studentId,
          members: acceptedMemberIds,
          supervisorId: new Types.ObjectId(teacherUserId),
          universityId: new Types.ObjectId(universityId),
          title: proposal.title,
          summary: proposal.summary || proposal.abstract || '',
          category: proposal.category || 'Software Engineering',
          technologies: proposal.technologies || [],
          ...starter,
          status: WorkspaceStatus.IN_PROGRESS,
        });
      }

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

    return {
      proposals,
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
}
