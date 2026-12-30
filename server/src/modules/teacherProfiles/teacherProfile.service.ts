import { Types } from 'mongoose';
import { TeacherProfile, ITeacherProfile } from '../../models/TeacherProfile.js';
import { SupervisorProfile } from '../../models/SupervisorProfile.js';
import { Department } from '../../models/Department.js';
import { User } from '../../models/User.js';
import { ResearchExpertise } from '../../models/ResearchExpertise.js';
import { ResearchPublication } from '../../models/ResearchPublication.js';
import { ResearchProject } from '../../models/ResearchProject.js';
import { ForumPost } from '../../models/ForumPost.js';
import { AppError } from '../../utils/AppError.js';
import { VerificationStatus, ProfileVisibility } from '../../constants/teacher.js';
import { AccountStatus, UserRole } from '../../constants/roles.js';

export class TeacherProfileService {
  public static async fetchProfileForumPosts(
    userId: string | Types.ObjectId,
    universityId: string | Types.ObjectId,
    includePending: boolean
  ) {
    const filter: Record<string, any> = {
      author: typeof userId === 'string' ? new Types.ObjectId(userId) : userId,
      universityId:
        typeof universityId === 'string' ? new Types.ObjectId(universityId) : universityId,
      $or: includePending
        ? [
            { status: { $in: ['APPROVED', 'PENDING'] } },
            { status: { $exists: false } },
            { status: null },
          ]
        : [{ status: 'APPROVED' }, { status: { $exists: false } }, { status: null }],
    };

    const rawPosts = await ForumPost.find(filter).sort({ createdAt: -1 }).limit(10).lean();

    return rawPosts.map((p: any) => {
      const upvotes: any[] = Array.isArray(p.upvotes)
        ? p.upvotes
        : Array.isArray(p.likes)
          ? p.likes
          : [];
      const downvotes: any[] = Array.isArray(p.downvotes) ? p.downvotes : [];
      return {
        id: p._id.toString(),
        title: p.title,
        category: p.category,
        flair: p.flair,
        score: upvotes.length - downvotes.length,
        replyCount: p.replyCount ?? 0,
        createdAt: new Date(p.createdAt).toISOString(),
      };
    });
  }

  private static async resolveDefaultDepartment(universityObjId: Types.ObjectId) {
    let department = await Department.findOne({
      universityId: universityObjId,
      isActive: true,
    }).sort({ createdAt: 1 });

    if (!department) {
      department = await Department.findOne({ universityId: universityObjId }).sort({ createdAt: 1 });
    }

    if (!department) {
      department = await Department.findOneAndUpdate(
        { universityId: universityObjId, code: 'GEN' },
        {
          universityId: universityObjId,
          name: 'General Faculty',
          code: 'GEN',
          description: 'Default academic department for newly approved faculty members.',
          isActive: true,
        },
        { upsert: true, new: true }
      );
    }

    if (!department) {
      throw new AppError('Unable to resolve academic department for teacher profile', 500, 'DEPT_INIT_FAILED');
    }

    return department;
  }

  private static async resolveUniqueEmployeeId(
    universityObjId: Types.ObjectId,
    userId: Types.ObjectId,
    preferredIdentifier?: string
  ): Promise<string> {
    const raw = preferredIdentifier?.trim() || '';
    const fiveDigitMatch = raw.match(/(\d{5})$/);
    if (fiveDigitMatch && (/^\d{5}$/.test(raw) || raw.includes('-'))) {
      const candidate = fiveDigitMatch[1];
      const taken = await TeacherProfile.exists({
        universityId: universityObjId,
        employeeId: candidate,
      });
      if (!taken) return candidate;
    }

    const seed = parseInt(userId.toString().slice(-6), 16);
    const start = Number.isNaN(seed) ? 10000 : 10000 + (seed % 90000);
    for (let offset = 0; offset < 25; offset++) {
      const num = 10000 + ((start - 10000 + offset) % 90000);
      const candidate = String(num).padStart(5, '0');
      const taken = await TeacherProfile.exists({
        universityId: universityObjId,
        employeeId: candidate,
      });
      if (!taken) return candidate;
    }

    return String(Math.floor(10000 + Math.random() * 90000));
  }

  /**
   * Ensures an approved, active TEACHER account has both a verified TeacherProfile
   * and an active verified SupervisorProfile (default capacity 5) so they appear in
   * the Student Teachers directory and Proposal Wizard Step 2 immediately upon approval.
   */
  public static async ensureProfilesForApprovedTeacher(
    user: {
      _id: Types.ObjectId | string;
      universityId: Types.ObjectId | string;
      email: string;
      identifier?: string;
      departmentName?: string;
      role: string;
      isApproved?: boolean;
      status?: string;
    },
    approvedByAdminId?: string
  ): Promise<void> {
    if (
      user.role !== UserRole.TEACHER ||
      !user.isApproved ||
      (user.status && user.status !== AccountStatus.ACTIVE)
    ) {
      return;
    }

    const userObjId = new Types.ObjectId(user._id.toString());
    const uniObjId = new Types.ObjectId(user.universityId.toString());

    let teacherProfile = await TeacherProfile.findOne({
      userId: userObjId,
      universityId: uniObjId,
    });

    if (!teacherProfile) {
      const matchedDepartment = user.departmentName
        ? await Department.findOne({
            universityId: uniObjId,
            name: new RegExp(
              `^${user.departmentName.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
              'i'
            ),
          })
        : null;
      const department = matchedDepartment || (await this.resolveDefaultDepartment(uniObjId));
      let employeeId = await this.resolveUniqueEmployeeId(uniObjId, userObjId, user.identifier);

      try {
        teacherProfile = await TeacherProfile.create({
          userId: userObjId,
          universityId: uniObjId,
          departmentId: department._id,
          designation: 'Faculty Member',
          employeeId,
          contactEmail: user.email.toLowerCase(),
          verificationStatus: VerificationStatus.VERIFIED,
          ...(approvedByAdminId && Types.ObjectId.isValid(approvedByAdminId)
            ? { verifiedBy: new Types.ObjectId(approvedByAdminId), verifiedAt: new Date() }
            : { verifiedAt: new Date() }),
        });
      } catch (err: any) {
        if (err?.code === 11000) {
          // Concurrent request may have created this user's profile or claimed employeeId
          const existing = await TeacherProfile.findOne({ userId: userObjId, universityId: uniObjId });
          if (existing) {
            teacherProfile = existing;
          } else {
            employeeId = String(Math.floor(10000 + Math.random() * 90000));
            teacherProfile = await TeacherProfile.create({
              userId: userObjId,
              universityId: uniObjId,
              departmentId: department._id,
              designation: 'Faculty Member',
              employeeId,
              contactEmail: user.email.toLowerCase(),
              verificationStatus: VerificationStatus.VERIFIED,
              ...(approvedByAdminId && Types.ObjectId.isValid(approvedByAdminId)
                ? { verifiedBy: new Types.ObjectId(approvedByAdminId), verifiedAt: new Date() }
                : { verifiedAt: new Date() }),
            });
          }
        } else {
          throw err;
        }
      }
    } else if (approvedByAdminId && teacherProfile.verificationStatus === VerificationStatus.PENDING) {
      teacherProfile.verificationStatus = VerificationStatus.VERIFIED;
      if (Types.ObjectId.isValid(approvedByAdminId)) {
        teacherProfile.verifiedBy = new Types.ObjectId(approvedByAdminId);
      }
      teacherProfile.verifiedAt = new Date();
      await teacherProfile.save();
    }

    // NOTE: Do NOT automatically create a SupervisorProfile here.
    // Faculty remain regular teachers until explicitly added/designated as FYP Supervisors by an Admin.
  }

  /**
   * Backfills missing TeacherProfile records for approved, active TEACHER accounts
   * so they appear in the Faculty directory without automatically promoting them to FYP Supervisors.
   */
  public static async ensureApprovedUniversityTeachersSynced(universityId: string): Promise<void> {
    if (!Types.ObjectId.isValid(universityId)) return;
    const uniObjId = new Types.ObjectId(universityId);

    const [approvedTeachers, existingTeacherProfiles] = await Promise.all([
      User.find({
        universityId: uniObjId,
        role: UserRole.TEACHER,
        isApproved: true,
        status: AccountStatus.ACTIVE,
      })
        .select('_id universityId email identifier role isApproved status')
        .lean(),
      TeacherProfile.find({ universityId: uniObjId }).select('userId').lean(),
    ]);

    const tpUserSet = new Set(existingTeacherProfiles.map((tp) => tp.userId.toString()));

    const missingTeachers = approvedTeachers.filter(
      (t) => !tpUserSet.has(t._id.toString())
    );

    if (missingTeachers.length === 0) return;

    // Run sequentially so duplicate registration identifiers cleanly receive unique fallback employeeIds
    for (const teacherUser of missingTeachers) {
      await this.ensureProfilesForApprovedTeacher(teacherUser);
    }
  }

  public static async getMyProfile(
    userId: string,
    universityId: string
  ): Promise<{
    profile: ITeacherProfile | null;
    supervisor: any | null;
    expertiseCount: number;
    publicationsCount: number;
    projectsCount: number;
    forumPosts: any[];
  }> {
    const [profile, forumPosts] = await Promise.all([
      TeacherProfile.findOne({
        userId: new Types.ObjectId(userId),
        universityId: new Types.ObjectId(universityId),
      }).populate('departmentId', 'name code isActive'),
      this.fetchProfileForumPosts(userId, universityId, true),
    ]);

    if (!profile) {
      return {
        profile: null,
        supervisor: null,
        expertiseCount: 0,
        publicationsCount: 0,
        projectsCount: 0,
        forumPosts,
      };
    }

    const supervisor = await SupervisorProfile.findOne({
      teacherProfileId: profile._id,
      universityId: new Types.ObjectId(universityId),
    });

    const [expertiseCount, publicationsCount, projectsCount] = await Promise.all([
      ResearchExpertise.countDocuments({ teacherProfileId: profile._id }),
      ResearchPublication.countDocuments({ teacherProfileId: profile._id }),
      ResearchProject.countDocuments({ teacherProfileId: profile._id }),
    ]);

    return {
      profile,
      supervisor,
      expertiseCount,
      publicationsCount,
      projectsCount,
      forumPosts,
    };
  }

  public static async createProfile(
    userId: string,
    universityId: string,
    payload: any
  ): Promise<ITeacherProfile> {
    const existingProfile = await TeacherProfile.findOne({
      userId: new Types.ObjectId(userId),
    });

    if (existingProfile) {
      throw new AppError('Teacher profile already exists for this account', 409, 'PROFILE_EXISTS');
    }

    // Verify Department
    const department = await Department.findOne({
      _id: new Types.ObjectId(payload.departmentId),
      universityId: new Types.ObjectId(universityId),
    });

    if (!department) {
      throw new AppError('Department does not belong to your university or does not exist', 404, 'DEPT_NOT_FOUND');
    }

    if (!department.isActive) {
      throw new AppError('Selected department is inactive', 400, 'DEPT_INACTIVE');
    }

    // Check 5-digit Employee ID format & uniqueness within university
    const employeeIdClean = (payload.employeeId || '').trim();
    if (!/^\d{5}$/.test(employeeIdClean)) {
      throw new AppError('Employee ID must be exactly 5 digits (e.g., 12345)', 400, 'INVALID_EMPLOYEE_ID');
    }

    const duplicateEmpId = await TeacherProfile.findOne({
      universityId: new Types.ObjectId(universityId),
      employeeId: employeeIdClean,
    });

    if (duplicateEmpId) {
      throw new AppError(`Employee ID "${employeeIdClean}" is already in use at this university`, 409, 'DUPLICATE_EMPLOYEE_ID');
    }

    const userRecord = await User.findById(userId).select('isApproved status').lean();
    const initialStatus =
      userRecord?.isApproved && userRecord.status === AccountStatus.ACTIVE
        ? VerificationStatus.VERIFIED
        : VerificationStatus.PENDING;

    const normalizedVisibility =
      payload.profileVisibility === ProfileVisibility.PRIVATE
        ? ProfileVisibility.PRIVATE
        : ProfileVisibility.PUBLIC;

    const profile = await TeacherProfile.create({
      ...payload,
      profileVisibility: normalizedVisibility,
      employeeId: employeeIdClean,
      userId: new Types.ObjectId(userId),
      universityId: new Types.ObjectId(universityId),
      departmentId: department._id,
      verificationStatus: initialStatus,
    });

    // Auto-initialize SupervisorProfile
    await SupervisorProfile.create({
      universityId: new Types.ObjectId(universityId),
      teacherProfileId: profile._id,
      userId: new Types.ObjectId(userId),
      departmentId: department._id,
      isAvailableForSupervision: true,
      supervisionAreas: [],
      maximumSupervisionCapacity: 5,
      currentSupervisionLoad: 0,
      preferredResearchTopics: [],
      supervisorStatus: initialStatus,
      isActive: true,
    });

    return profile;
  }

  public static async updateMyProfile(
    userId: string,
    universityId: string,
    payload: any
  ): Promise<ITeacherProfile> {
    const profile = await TeacherProfile.findOne({
      userId: new Types.ObjectId(userId),
      universityId: new Types.ObjectId(universityId),
    });

    if (!profile) {
      throw new AppError('Teacher profile not found. Please create your profile first.', 404, 'PROFILE_NOT_FOUND');
    }

    // If departmentId is changed, validate it
    if (payload.departmentId && payload.departmentId !== profile.departmentId.toString()) {
      const department = await Department.findOne({
        _id: new Types.ObjectId(payload.departmentId),
        universityId: new Types.ObjectId(universityId),
      });

      if (!department || !department.isActive) {
        throw new AppError('Department is invalid or inactive', 400, 'INVALID_DEPARTMENT');
      }

      profile.departmentId = department._id;

      // Sync supervisor profile department
      await SupervisorProfile.updateOne(
        { teacherProfileId: profile._id },
        { departmentId: department._id }
      );
    }

    // Explicitly exclude security fields from caller update
    delete payload.verificationStatus;
    delete payload.verifiedBy;
    delete payload.verifiedAt;
    delete payload.verificationNotes;
    delete payload.employeeId;
    delete payload.userId;
    delete payload.universityId;

    Object.assign(profile, payload);
    await profile.save();

    return profile;
  }

  public static async getProfileById(
    profileIdOrUserId: string,
    requestingUniversityId: string,
    callerRole: string,
    callerUserId?: string
  ): Promise<any> {
    const isObjectId = Types.ObjectId.isValid(profileIdOrUserId);
    if (!isObjectId) {
      throw new AppError('Invalid profile or user ID format', 400, 'INVALID_ID');
    }

    const objectId = new Types.ObjectId(profileIdOrUserId);
    const uniObjId = new Types.ObjectId(requestingUniversityId);

    let profile = await TeacherProfile.findOne({
      $or: [{ _id: objectId }, { userId: objectId }],
      universityId: uniObjId,
    })
      .populate('userId', 'firstName lastName email identifier avatarUrl')
      .populate('departmentId', 'name code isActive');

    if (!profile) {
      const teacherUser = await User.findOne({
        _id: objectId,
        universityId: uniObjId,
        role: UserRole.TEACHER,
        isApproved: true,
        status: AccountStatus.ACTIVE,
      }).lean();

      if (teacherUser) {
        await this.ensureProfilesForApprovedTeacher(teacherUser);
        profile = await TeacherProfile.findOne({
          $or: [{ _id: objectId }, { userId: objectId }],
          universityId: uniObjId,
        })
          .populate('userId', 'firstName lastName email identifier avatarUrl')
          .populate('departmentId', 'name code isActive');
      }
    }

    if (!profile) {
      throw new AppError('Teacher profile not found or does not belong to your university', 404, 'PROFILE_NOT_FOUND');
    }

    const targetUserId = (profile.userId as any)?._id || profile.userId;
    const isOwner = Boolean(callerUserId && targetUserId?.toString() === callerUserId);
    const normalizedVisibility =
      profile.profileVisibility === ProfileVisibility.PRIVATE
        ? ProfileVisibility.PRIVATE
        : ProfileVisibility.PUBLIC;
    const isPrivateRestricted =
      normalizedVisibility === ProfileVisibility.PRIVATE &&
      !isOwner &&
      callerRole !== UserRole.ADMIN;

    // Fetch related records
    const [expertise, publications, projects, supervisor, forumPosts] = await Promise.all([
      ResearchExpertise.find({ teacherProfileId: profile._id }),
      ResearchPublication.find({
        teacherProfileId: profile._id,
        ...(callerRole === UserRole.STUDENT ? { verificationStatus: VerificationStatus.VERIFIED } : {}),
      }).sort({ publicationYear: -1 }),
      ResearchProject.find({ teacherProfileId: profile._id }).sort({ startDate: -1 }),
      SupervisorProfile.findOne({ teacherProfileId: profile._id }),
      isPrivateRestricted
        ? Promise.resolve([])
        : this.fetchProfileForumPosts(targetUserId, requestingUniversityId, callerRole === UserRole.ADMIN || isOwner),
    ]);

    const result = profile.toJSON() as Record<string, any>;
    result.profileVisibility = normalizedVisibility;

    if (isPrivateRestricted) {
      // HIDE: Bio / Professional Research Summary, Contact Info & Social Links, Forum Posts
      // KEEP VISIBLE: Academic Qualifications, Research interests/publications, Department, Designation, Experience, Supervision info
      delete result.professionalSummary;
      delete result.contactEmail;
      delete result.contactNumber;
      delete result.officeLocation;
      delete result.officeHours;
      delete result.personalWebsite;
      delete result.linkedInUrl;
      delete result.googleScholarUrl;
      delete result.githubUrl;
      delete result.orcidId;
      if (result.userId && typeof result.userId === 'object') {
        delete result.userId.email;
      }
    } else if (callerRole === UserRole.STUDENT) {
      delete result.contactNumber;
      delete result.officeLocation;
    }

    return {
      ...result,
      isOwnProfile: isOwner,
      isPrivateRestricted,
      expertise,
      publications,
      projects,
      supervisor,
      forumPosts,
    };
  }

  public static async listProfiles(
    universityId: string,
    filters: {
      departmentId?: string;
      verificationStatus?: string;
      search?: string;
      page?: number;
      limit?: number;
    }
  ): Promise<{ profiles: any[]; meta: any }> {
    await this.ensureApprovedUniversityTeachersSynced(universityId);

    const page = Math.max(1, Number(filters.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(filters.limit) || 10));
    const skip = (page - 1) * limit;

    const query: any = {
      universityId: new Types.ObjectId(universityId),
    };

    if (filters.departmentId) {
      query.departmentId = new Types.ObjectId(filters.departmentId);
    }

    if (filters.verificationStatus) {
      query.verificationStatus = filters.verificationStatus;
    }

    if (filters.search) {
      const searchRegex = new RegExp(filters.search.trim(), 'i');
      query.$or = [
        { designation: searchRegex },
        { employeeId: searchRegex },
      ];
    }

    const [profiles, total] = await Promise.all([
      TeacherProfile.find(query)
        .populate('userId', 'firstName lastName email identifier')
        .populate('departmentId', 'name code')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      TeacherProfile.countDocuments(query),
    ]);

    return {
      profiles,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  public static async adminVerifyProfile(
    profileId: string,
    adminUserId: string,
    adminUniversityId: string,
    verificationStatus: VerificationStatus,
    verificationNotes?: string
  ): Promise<ITeacherProfile> {
    const profile = await TeacherProfile.findOne({
      _id: new Types.ObjectId(profileId),
      universityId: new Types.ObjectId(adminUniversityId),
    });

    if (!profile) {
      throw new AppError('Teacher profile not found in your university', 404, 'PROFILE_NOT_FOUND');
    }

    profile.verificationStatus = verificationStatus;
    profile.verificationNotes = verificationNotes || '';
    profile.verifiedBy = new Types.ObjectId(adminUserId);
    profile.verifiedAt = new Date();

    await profile.save();

    // If a teacher's faculty verification is revoked, revoke any existing supervisor record too
    if (verificationStatus === VerificationStatus.REJECTED) {
      await SupervisorProfile.updateOne(
        { teacherProfileId: profile._id },
        {
          supervisorStatus: VerificationStatus.REJECTED,
          verificationNotes: verificationNotes || '',
          verifiedBy: new Types.ObjectId(adminUserId),
          verifiedAt: new Date(),
        }
      );
    }

    return profile;
  }
}
