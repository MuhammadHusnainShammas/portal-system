import { Types } from 'mongoose';
import { SupervisorProfile, ISupervisorProfile } from '../../models/SupervisorProfile.js';
import { TeacherProfile } from '../../models/TeacherProfile.js';
import { User } from '../../models/User.js';
import { BlockedUser } from '../../models/BlockedUser.js';
import { ProjectWorkspace } from '../../models/ProjectWorkspace.js';
import { ResearchExpertise } from '../../models/ResearchExpertise.js';
import { ResearchPublication } from '../../models/ResearchPublication.js';
import { ResearchProject } from '../../models/ResearchProject.js';
import { AppError } from '../../utils/AppError.js';
import { VerificationStatus, ProfileVisibility } from '../../constants/teacher.js';
import { UserRole } from '../../constants/roles.js';
import { TeacherProfileService } from '../teacherProfiles/teacherProfile.service.js';

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export class SupervisorDirectoryService {
  public static async getMySupervisorProfile(
    userId: string,
    universityId: string
  ): Promise<ISupervisorProfile> {
    const profile = await SupervisorProfile.findOne({
      userId: new Types.ObjectId(userId),
      universityId: new Types.ObjectId(universityId),
    }).populate('departmentId', 'name code');

    if (!profile) {
      throw new AppError(
        'You have not been designated as an FYP supervisor by your university administrator yet.',
        403,
        'NOT_A_SUPERVISOR'
      );
    }

    return profile;
  }

  public static async updateMyAvailability(
    userId: string,
    universityId: string,
    payload: any
  ): Promise<ISupervisorProfile> {
    const profile = await SupervisorProfile.findOne({
      userId: new Types.ObjectId(userId),
      universityId: new Types.ObjectId(universityId),
    });

    if (!profile) {
      throw new AppError(
        'You have not been designated as an FYP supervisor by your university administrator yet.',
        403,
        'NOT_A_SUPERVISOR'
      );
    }

    // Protect administrative status from teacher self-modification
    delete payload.supervisorStatus;
    delete payload.isActive;
    delete payload.currentSupervisionLoad;
    delete payload.verifiedBy;
    delete payload.verifiedAt;
    delete payload.verificationNotes;

    Object.assign(profile, payload);
    await profile.save();

    return profile;
  }

  public static async getSupervisorDetails(
    idOrTeacherId: string,
    universityId: string,
    callerRole: string,
    callerUserId?: string
  ): Promise<any> {
    const isObjectId = Types.ObjectId.isValid(idOrTeacherId);
    if (!isObjectId) {
      throw new AppError('Invalid supervisor or teacher ID format', 400, 'INVALID_ID');
    }

    const objectId = new Types.ObjectId(idOrTeacherId);
    const supervisor = await SupervisorProfile.findOne({
      $or: [{ _id: objectId }, { teacherProfileId: objectId }, { userId: objectId }],
      universityId: new Types.ObjectId(universityId),
    })
      .populate('userId', 'firstName lastName email identifier avatarUrl')
      .populate('departmentId', 'name code')
      .populate('teacherProfileId');

    if (!supervisor) {
      throw new AppError('Supervisor profile not found in your university', 404, 'NOT_FOUND');
    }

    if (
      callerRole !== UserRole.ADMIN &&
      (!supervisor.isActive || supervisor.supervisorStatus !== VerificationStatus.VERIFIED)
    ) {
      throw new AppError('This faculty member is not currently an active FYP supervisor', 403, 'NOT_A_SUPERVISOR');
    }

    const teacher = supervisor.teacherProfileId as any;

    if (callerRole === UserRole.STUDENT && callerUserId) {
      const supUserId = (supervisor.userId as any)?._id || supervisor.userId;
      const isBlocked = await BlockedUser.exists({
        universityId: new Types.ObjectId(universityId),
        $or: [
          { blockerId: supUserId, blockedId: new Types.ObjectId(callerUserId) },
          { blockerId: new Types.ObjectId(callerUserId), blockedId: supUserId },
        ],
      });
      if (isBlocked) {
        throw new AppError('This supervisor profile is unavailable due to block settings', 403, 'BLOCKED_RELATIONSHIP');
      }
    }

    const supervisorOwnerId = ((supervisor.userId as any)?._id || supervisor.userId)?.toString();
    const isOwner = Boolean(callerUserId && supervisorOwnerId === callerUserId);
    const normalizedVisibility =
      teacher?.profileVisibility === ProfileVisibility.PRIVATE
        ? ProfileVisibility.PRIVATE
        : ProfileVisibility.PUBLIC;
    const isPrivateRestricted =
      normalizedVisibility === ProfileVisibility.PRIVATE &&
      !isOwner &&
      callerRole !== UserRole.ADMIN;

    // Fetch related verified publications, expertise, featured projects, and supervised FYP count
    const supervisorUserId = (supervisor.userId as any)?._id || supervisor.userId;
    const supervisorTeacherProfileId =
      (supervisor.teacherProfileId as any)?._id || supervisor.teacherProfileId;
    const [expertise, publications, featuredProjects, workspaceCount, forumPosts] = await Promise.all([
      ResearchExpertise.find({ teacherProfileId: supervisorTeacherProfileId }),
      ResearchPublication.find({
        teacherProfileId: supervisorTeacherProfileId,
        verificationStatus: VerificationStatus.VERIFIED,
      }).sort({ publicationYear: -1 }),
      ResearchProject.find({
        teacherProfileId: supervisorTeacherProfileId,
        status: { $ne: 'CANCELLED' },
      }).sort({ startDate: -1 }),
      ProjectWorkspace.countDocuments({
        supervisorId: supervisorUserId,
        universityId: new Types.ObjectId(universityId),
      }),
      isPrivateRestricted
        ? Promise.resolve([])
        : TeacherProfileService.fetchProfileForumPosts(
            supervisorUserId,
            universityId,
            callerRole === UserRole.ADMIN || Boolean(isOwner)
          ),
    ]);

    const ongoingProjects = featuredProjects.filter((p) => p.status === 'ONGOING');
    const result = supervisor.toJSON() as Record<string, any>;

    if (isPrivateRestricted && result.teacherProfileId && typeof result.teacherProfileId === 'object') {
      result.teacherProfileId.profileVisibility = ProfileVisibility.PRIVATE;
      delete result.teacherProfileId.professionalSummary;
      delete result.teacherProfileId.contactEmail;
      delete result.teacherProfileId.contactNumber;
      delete result.teacherProfileId.officeLocation;
      delete result.teacherProfileId.officeHours;
      delete result.teacherProfileId.personalWebsite;
      delete result.teacherProfileId.linkedInUrl;
      delete result.teacherProfileId.googleScholarUrl;
      delete result.teacherProfileId.githubUrl;
      delete result.teacherProfileId.orcidId;
      if (result.userId && typeof result.userId === 'object') {
        delete result.userId.email;
      }
    } else if (callerRole === UserRole.STUDENT && result.teacherProfileId && typeof result.teacherProfileId === 'object') {
      delete result.teacherProfileId.contactNumber;
      delete result.teacherProfileId.officeLocation;
    }

    return {
      ...result,
      isPrivateRestricted,
      expertise,
      publications,
      ongoingProjects,
      featuredProjects,
      forumPosts,
      supervisedCount: Math.max(workspaceCount, supervisor.currentSupervisionLoad || 0),
      availableSlots: supervisor.isAvailableForSupervision
        ? Math.max(0, supervisor.maximumSupervisionCapacity - supervisor.currentSupervisionLoad)
        : 0,
    };
  }

  public static async listSupervisors(
    universityId: string,
    callerRole: string,
    filters: {
      departmentId?: string;
      degreeLevel?: string;
      isAvailable?: boolean;
      availability?: 'AVAILABLE' | 'LIMITED' | 'FULL';
      specialization?: string;
      search?: string;
      page?: number;
      limit?: number;
    },
    callerUserId?: string
  ): Promise<{ supervisors: any[]; meta: any }> {
    const page = Math.max(1, Number(filters.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(filters.limit) || 10));
    const skip = (page - 1) * limit;

    const universityObjectId = new Types.ObjectId(universityId);
    const query: any = {
      universityId: universityObjectId,
    };
    const andConditions: any[] = [];

    // By default, student and teacher directories only show active and verified supervisors
    if (callerRole !== UserRole.ADMIN) {
      query.isActive = true;
      query.supervisorStatus = VerificationStatus.VERIFIED;
    }

    // Exclude teachers who blocked the student or whom the student blocked
    if (callerRole === UserRole.STUDENT && callerUserId) {
      const callerObjId = new Types.ObjectId(callerUserId);
      const blockLinks = await BlockedUser.find({
        universityId: universityObjectId,
        $or: [{ blockerId: callerObjId }, { blockedId: callerObjId }],
      }).lean();

      if (blockLinks.length > 0) {
        const blockedTeacherIds = blockLinks.map((b) =>
          b.blockerId.toString() === callerUserId ? b.blockedId : b.blockerId
        );
        andConditions.push({ userId: { $nin: blockedTeacherIds } });
      }
    }

    if (filters.departmentId) {
      query.departmentId = new Types.ObjectId(filters.departmentId);
    }

    if (filters.isAvailable !== undefined) {
      query.isAvailableForSupervision = filters.isAvailable;
      if (filters.isAvailable) {
        andConditions.push({
          $expr: { $lt: ['$currentSupervisionLoad', '$maximumSupervisionCapacity'] },
        });
      }
    }

    if (filters.availability === 'AVAILABLE') {
      andConditions.push(
        { isAvailableForSupervision: true },
        { $expr: { $gt: [{ $subtract: ['$maximumSupervisionCapacity', '$currentSupervisionLoad'] }, 2] } }
      );
    } else if (filters.availability === 'LIMITED') {
      andConditions.push(
        { isAvailableForSupervision: true },
        { $expr: { $gt: [{ $subtract: ['$maximumSupervisionCapacity', '$currentSupervisionLoad'] }, 0] } },
        { $expr: { $lte: [{ $subtract: ['$maximumSupervisionCapacity', '$currentSupervisionLoad'] }, 2] } }
      );
    } else if (filters.availability === 'FULL') {
      andConditions.push({
        $or: [
          { isAvailableForSupervision: false },
          { $expr: { $lte: [{ $subtract: ['$maximumSupervisionCapacity', '$currentSupervisionLoad'] }, 0] } },
        ],
      });
    }

    if (filters.degreeLevel) {
      query.eligibleDegreeLevels = filters.degreeLevel;
    }

    if (filters.specialization && filters.specialization.trim()) {
      const specRegex = new RegExp(escapeRegex(filters.specialization.trim()), 'i');
      const matchedExpertiseProfiles = await ResearchExpertise.distinct('teacherProfileId', {
        universityId: universityObjectId,
        $or: [
          { expertiseName: specRegex },
          { category: specRegex },
          { researchKeywords: specRegex },
        ],
      });

      andConditions.push({
        $or: [
          { supervisionAreas: specRegex },
          { preferredResearchTopics: specRegex },
          ...(matchedExpertiseProfiles.length > 0
            ? [{ teacherProfileId: { $in: matchedExpertiseProfiles } }]
            : []),
        ],
      });
    }

    if (filters.search && filters.search.trim()) {
      const searchRegex = new RegExp(escapeRegex(filters.search.trim()), 'i');
      const [matchedUsers, matchedTeacherProfiles, matchedExpertiseProfiles] = await Promise.all([
        User.find({
          universityId: universityObjectId,
          $or: [
            { firstName: searchRegex },
            { lastName: searchRegex },
            { email: searchRegex },
            {
              $expr: {
                $regexMatch: {
                  input: { $concat: ['$firstName', ' ', '$lastName'] },
                  regex: searchRegex.source,
                  options: 'i',
                },
              },
            },
          ],
        }).select('_id'),
        TeacherProfile.find({
          universityId: universityObjectId,
          $or: [{ designation: searchRegex }, { contactEmail: searchRegex }],
        }).select('_id'),
        ResearchExpertise.distinct('teacherProfileId', {
          universityId: universityObjectId,
          $or: [
            { expertiseName: searchRegex },
            { category: searchRegex },
            { researchKeywords: searchRegex },
          ],
        }),
      ]);

      const matchedUserIds = matchedUsers.map((u) => u._id);
      const matchedTeacherIds = [
        ...matchedTeacherProfiles.map((tp) => tp._id),
        ...matchedExpertiseProfiles,
      ];

      andConditions.push({
        $or: [
          { supervisionAreas: searchRegex },
          { preferredResearchTopics: searchRegex },
          ...(matchedUserIds.length > 0 ? [{ userId: { $in: matchedUserIds } }] : []),
          ...(matchedTeacherIds.length > 0 ? [{ teacherProfileId: { $in: matchedTeacherIds } }] : []),
        ],
      });
    }

    if (andConditions.length > 0) {
      query.$and = andConditions;
    }

    const [supervisors, total] = await Promise.all([
      SupervisorProfile.find(query)
        .populate('userId', 'firstName lastName email identifier')
        .populate('departmentId', 'name code')
        .populate({
          path: 'teacherProfileId',
          select: 'designation employeeId professionalSummary academicQualifications profileVisibility profilePhoto yearsOfExperience contactEmail',
        })
        .sort({ isAvailableForSupervision: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit),
      SupervisorProfile.countDocuments(query),
    ]);

    // Enhance each supervisor with availableSlots, supervisedCount, and verified publications count
    const enhancedSupervisors = await Promise.all(
      supervisors.map(async (sup) => {
        const supObj = sup.toJSON() as Record<string, any>;
        const supUserId = (sup.userId as any)?._id || sup.userId;
        const supTeacherProfileId = (sup.teacherProfileId as any)?._id || sup.teacherProfileId;
        const [verifiedPubsCount, expertiseList, workspaceCount] = await Promise.all([
          ResearchPublication.countDocuments({
            teacherProfileId: supTeacherProfileId,
            verificationStatus: VerificationStatus.VERIFIED,
          }),
          ResearchExpertise.find({
            teacherProfileId: supTeacherProfileId,
          }).select('expertiseName category proficiencyLevel researchKeywords'),
          ProjectWorkspace.countDocuments({
            supervisorId: supUserId,
            universityId: universityObjectId,
          }),
        ]);

        supObj.verifiedPublicationsCount = verifiedPubsCount;
        supObj.expertise = expertiseList;
        supObj.supervisedCount = Math.max(workspaceCount, sup.currentSupervisionLoad || 0);
        supObj.availableSlots = sup.isAvailableForSupervision
          ? Math.max(0, sup.maximumSupervisionCapacity - sup.currentSupervisionLoad)
          : 0;

        // Privacy filter for students
        if (callerRole === UserRole.STUDENT && supObj.teacherProfileId && typeof supObj.teacherProfileId === 'object') {
          delete supObj.teacherProfileId.contactNumber;
          delete supObj.teacherProfileId.officeLocation;
        }

        return supObj;
      })
    );

    return {
      supervisors: enhancedSupervisors,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  public static async adminVerifySupervisor(
    id: string,
    adminUserId: string,
    adminUniversityId: string,
    payload: {
      supervisorStatus?: VerificationStatus;
      isActive?: boolean;
      verificationNotes?: string;
    }
  ): Promise<ISupervisorProfile> {
    const supervisor = await SupervisorProfile.findOne({
      _id: new Types.ObjectId(id),
      universityId: new Types.ObjectId(adminUniversityId),
    });

    if (!supervisor) {
      throw new AppError('Supervisor record not found in your university', 404, 'NOT_FOUND');
    }

    if (payload.supervisorStatus !== undefined) {
      supervisor.supervisorStatus = payload.supervisorStatus;
    }

    if (payload.isActive !== undefined) {
      supervisor.isActive = payload.isActive;
    }

    if (payload.verificationNotes !== undefined) {
      supervisor.verificationNotes = payload.verificationNotes;
    }

    supervisor.verifiedBy = new Types.ObjectId(adminUserId);
    supervisor.verifiedAt = new Date();

    await supervisor.save();
    return supervisor;
  }

  /**
   * Lists approved active faculty members who are NOT yet active VERIFIED FYP supervisors,
   * so Admin can explicitly designate them from /admin/supervisors.
   */
  public static async listEligibleFacultyForSupervision(universityId: string): Promise<any[]> {
    await TeacherProfileService.ensureApprovedUniversityTeachersSynced(universityId);

    const uniObjId = new Types.ObjectId(universityId);
    const [teacherProfiles, existingSupervisors] = await Promise.all([
      TeacherProfile.find({ universityId: uniObjId })
        .populate('userId', 'firstName lastName email identifier role isApproved status')
        .populate('departmentId', 'name code')
        .sort({ createdAt: -1 }),
      SupervisorProfile.find({ universityId: uniObjId })
        .select('userId teacherProfileId supervisorStatus')
        .lean(),
    ]);

    const supervisorByUserId = new Map<string, string>();
    existingSupervisors.forEach((sp: any) => {
      supervisorByUserId.set(sp.userId.toString(), sp.supervisorStatus);
    });

    return teacherProfiles
      .filter((tp: any) => {
        const u = tp.userId;
        if (!u || u.role !== UserRole.TEACHER || !u.isApproved || u.status !== 'ACTIVE') {
          return false;
        }
        const existingStatus = supervisorByUserId.get(u._id.toString());
        // Eligible if never added OR previously revoked/pending
        return existingStatus !== VerificationStatus.VERIFIED;
      })
      .map((tp: any) => {
        const u = tp.userId;
        const d = tp.departmentId;
        return {
          teacherProfileId: tp._id.toString(),
          userId: u._id.toString(),
          firstName: u.firstName,
          lastName: u.lastName,
          email: u.email,
          designation: tp.designation || 'Faculty Member',
          employeeId: tp.employeeId,
          departmentId: d?._id?.toString() || '',
          departmentName: d?.name || 'Academic Department',
          departmentCode: d?.code || '',
          currentSupervisorStatus: supervisorByUserId.get(u._id.toString()) || null,
        };
      });
  }

  /**
   * Admin explicitly creates or reactivates a SupervisorProfile for an approved faculty member.
   * Enforces uniqueness per userId / teacherProfileId (no duplicate supervisor rows).
   */
  public static async adminCreateOrActivateSupervisor(
    adminUserId: string,
    adminUniversityId: string,
    payload: {
      teacherId: string;
      maximumSupervisionCapacity: number;
      eligibleDegreeLevels: any[];
      isAvailableForSupervision: boolean;
      isActive: boolean;
    }
  ): Promise<ISupervisorProfile> {
    const uniObjId = new Types.ObjectId(adminUniversityId);
    const targetObjId = new Types.ObjectId(payload.teacherId);

    // Match either TeacherProfile._id or User._id cleanly
    let teacherProfile = await TeacherProfile.findOne({
      universityId: uniObjId,
      $or: [{ _id: targetObjId }, { userId: targetObjId }],
    });

    const userRecord = await User.findOne({
      _id: teacherProfile ? teacherProfile.userId : targetObjId,
      universityId: uniObjId,
      role: UserRole.TEACHER,
    });

    if (!userRecord) {
      throw new AppError('Selected faculty account was not found in your university', 404, 'FACULTY_NOT_FOUND');
    }

    if (!userRecord.isApproved || userRecord.status !== 'ACTIVE') {
      throw new AppError(
        'Faculty account must be approved and active before being designated as a supervisor',
        400,
        'FACULTY_NOT_APPROVED'
      );
    }

    if (!teacherProfile) {
      await TeacherProfileService.ensureProfilesForApprovedTeacher(userRecord, adminUserId);
      teacherProfile = await TeacherProfile.findOne({
        universityId: uniObjId,
        userId: userRecord._id,
      });
    }

    if (!teacherProfile) {
      throw new AppError('Unable to resolve faculty profile for this teacher', 400, 'PROFILE_REQUIRED');
    }

    const existing = await SupervisorProfile.findOne({
      universityId: uniObjId,
      $or: [{ userId: userRecord._id }, { teacherProfileId: teacherProfile._id }],
    });

    if (existing) {
      if (existing.supervisorStatus === VerificationStatus.VERIFIED) {
        throw new AppError(
          `${userRecord.firstName} ${userRecord.lastName} is already an active supervisor.`,
          409,
          'SUPERVISOR_ALREADY_EXISTS'
        );
      }

      // Reactivate existing pending/revoked record in place to prevent duplicate rows
      existing.departmentId = teacherProfile.departmentId;
      existing.maximumSupervisionCapacity = payload.maximumSupervisionCapacity;
      existing.eligibleDegreeLevels = payload.eligibleDegreeLevels;
      existing.isAvailableForSupervision = payload.isAvailableForSupervision;
      existing.isActive = payload.isActive;
      existing.supervisorStatus = VerificationStatus.VERIFIED;
      existing.verifiedBy = new Types.ObjectId(adminUserId);
      existing.verifiedAt = new Date();
      await existing.save();

      return (await SupervisorProfile.findById(existing._id)
        .populate('userId', 'firstName lastName email identifier')
        .populate('departmentId', 'name code')
        .populate('teacherProfileId', 'designation employeeId profileVisibility')) as ISupervisorProfile;
    }

    const created = await SupervisorProfile.create({
      universityId: uniObjId,
      teacherProfileId: teacherProfile._id,
      userId: userRecord._id,
      departmentId: teacherProfile.departmentId,
      maximumSupervisionCapacity: payload.maximumSupervisionCapacity,
      currentSupervisionLoad: 0,
      eligibleDegreeLevels: payload.eligibleDegreeLevels,
      isAvailableForSupervision: payload.isAvailableForSupervision,
      isActive: payload.isActive,
      supervisorStatus: VerificationStatus.VERIFIED,
      verifiedBy: new Types.ObjectId(adminUserId),
      verifiedAt: new Date(),
    });

    return (await SupervisorProfile.findById(created._id)
      .populate('userId', 'firstName lastName email identifier')
      .populate('departmentId', 'name code')
      .populate('teacherProfileId', 'designation employeeId profileVisibility')) as ISupervisorProfile;
  }
}
