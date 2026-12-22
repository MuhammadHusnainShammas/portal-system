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
    let profile = await SupervisorProfile.findOne({
      userId: new Types.ObjectId(userId),
      universityId: new Types.ObjectId(universityId),
    }).populate('departmentId', 'name code');

    if (!profile) {
      const userRecord = await User.findById(userId)
        .select('_id universityId email identifier role isApproved status')
        .lean();

      if (userRecord) {
        await TeacherProfileService.ensureProfilesForApprovedTeacher(userRecord);
        profile = await SupervisorProfile.findOne({
          userId: new Types.ObjectId(userId),
          universityId: new Types.ObjectId(universityId),
        }).populate('departmentId', 'name code');
      }

      if (!profile) {
        throw new AppError('Teacher profile required before configuring supervision settings', 400, 'PROFILE_REQUIRED');
      }
    }

    return profile;
  }

  public static async updateMyAvailability(
    userId: string,
    universityId: string,
    payload: any
  ): Promise<ISupervisorProfile> {
    let profile = await SupervisorProfile.findOne({
      userId: new Types.ObjectId(userId),
      universityId: new Types.ObjectId(universityId),
    });

    if (!profile) {
      const userRecord = await User.findById(userId)
        .select('_id universityId email identifier role isApproved status')
        .lean();

      if (userRecord) {
        await TeacherProfileService.ensureProfilesForApprovedTeacher(userRecord);
        profile = await SupervisorProfile.findOne({
          userId: new Types.ObjectId(userId),
          universityId: new Types.ObjectId(universityId),
        });
      }

      if (!profile) {
        throw new AppError('Teacher profile required before configuring supervisor availability', 400, 'PROFILE_REQUIRED');
      }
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
      .populate('userId', 'firstName lastName email identifier')
      .populate('departmentId', 'name code')
      .populate('teacherProfileId');

    if (!supervisor) {
      throw new AppError('Supervisor profile not found in your university', 404, 'NOT_FOUND');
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

    if (callerRole === UserRole.STUDENT && teacher && teacher.profileVisibility === ProfileVisibility.PRIVATE) {
      throw new AppError('This faculty profile is private', 403, 'PROFILE_PRIVATE');
    }

    // Fetch related verified publications, expertise, featured projects, and supervised FYP count
    const supervisorUserId = (supervisor.userId as any)?._id || supervisor.userId;
    const supervisorTeacherProfileId =
      (supervisor.teacherProfileId as any)?._id || supervisor.teacherProfileId;
    const [expertise, publications, featuredProjects, workspaceCount] = await Promise.all([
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
    ]);

    const ongoingProjects = featuredProjects.filter((p) => p.status === 'ONGOING');
    const result = supervisor.toJSON() as Record<string, any>;

    if (callerRole === UserRole.STUDENT && result.teacherProfileId && typeof result.teacherProfileId === 'object') {
      delete result.teacherProfileId.contactNumber;
      delete result.teacherProfileId.officeLocation;
    }

    return {
      ...result,
      expertise,
      publications,
      ongoingProjects,
      featuredProjects,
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
    await TeacherProfileService.ensureApprovedUniversityTeachersSynced(universityId);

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
}
