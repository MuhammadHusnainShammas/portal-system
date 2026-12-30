import { Types } from 'mongoose';
import { AlumniProfile, IAlumniProfile } from '../../models/AlumniProfile.js';
import { User } from '../../models/User.js';
import { AccountStatus } from '../../constants/roles.js';
import { UpsertAlumniProfileInput, QueryAlumniInput } from './alumni.validator.js';

export class AlumniService {
  /**
   * Create or update the authenticated student's alumni profile
   */
  static async upsertProfile(
    universityId: string,
    studentId: string,
    input: UpsertAlumniProfileInput
  ): Promise<IAlumniProfile> {
    const user = await User.findOne({
      _id: new Types.ObjectId(studentId),
      universityId: new Types.ObjectId(universityId),
    });

    if (!user) {
      const error: any = new Error('Student account not found');
      error.statusCode = 404;
      error.code = 'USER_NOT_FOUND';
      throw error;
    }

    let profile = await AlumniProfile.findOne({
      studentId: new Types.ObjectId(studentId),
      universityId: new Types.ObjectId(universityId),
    });

    if (profile) {
      profile.graduationYear = input.graduationYear;
      profile.degreeCompleted = input.degreeCompleted;
      profile.currentCompany = input.currentCompany;
      profile.currentRole = input.currentRole;
      profile.city = input.city || undefined;
      profile.linkedInUrl = input.linkedInUrl || undefined;
      profile.githubUrl = input.githubUrl || undefined;
      profile.portfolioUrl = input.portfolioUrl || undefined;
      profile.isAvailableForMentorship =
        input.isAvailableForMentorship !== undefined
          ? input.isAvailableForMentorship
          : profile.isAvailableForMentorship;
      profile.isPublic = input.isPublic !== undefined ? input.isPublic : profile.isPublic;
      profile.bio = input.bio;
      profile.skills = input.skills || profile.skills;
      await profile.save();
    } else {
      profile = await AlumniProfile.create({
        studentId: new Types.ObjectId(studentId),
        universityId: new Types.ObjectId(universityId),
        graduationYear: input.graduationYear,
        degreeCompleted: input.degreeCompleted,
        currentCompany: input.currentCompany,
        currentRole: input.currentRole,
        city: input.city || undefined,
        linkedInUrl: input.linkedInUrl || undefined,
        githubUrl: input.githubUrl || undefined,
        portfolioUrl: input.portfolioUrl || undefined,
        isAvailableForMentorship: input.isAvailableForMentorship ?? false,
        isPublic: input.isPublic !== undefined ? input.isPublic : true,
        bio: input.bio,
        skills: input.skills || [],
      });
    }

    await profile.populate('studentId', 'firstName lastName email identifier avatarUrl status isProfilePublic');
    return profile;
  }

  /**
   * Get the authenticated student's personal alumni profile
   */
  static async getMyProfile(universityId: string, studentId: string): Promise<IAlumniProfile | null> {
    const profile = await AlumniProfile.findOne({
      studentId: new Types.ObjectId(studentId),
      universityId: new Types.ObjectId(universityId),
    }).populate('studentId', 'firstName lastName email identifier avatarUrl status isProfilePublic');

    return profile;
  }

  /**
   * List public graduated alumni directory (strictly excludes active/present students)
   */
  static async listPublicDirectory(
    universityId: string,
    query: QueryAlumniInput
  ): Promise<{
    alumni: IAlumniProfile[];
    availableCohortYears: number[];
    total: number;
    page: number;
    totalPages: number;
  }> {
    const uniObjId = new Types.ObjectId(universityId);

    // Strictly allow only GRADUATED accounts whose user profile is public
    const graduatedUsers = await User.find({
      universityId: uniObjId,
      status: AccountStatus.GRADUATED,
      isProfilePublic: { $ne: false },
    })
      .select('_id firstName lastName')
      .lean();

    const graduatedUserIds = graduatedUsers.map((u) => u._id);
    if (graduatedUserIds.length === 0) {
      return {
        alumni: [],
        availableCohortYears: [],
        total: 0,
        page: query.page || 1,
        totalPages: 1,
      };
    }

    const baseGraduatedFilter = {
      universityId: uniObjId,
      isPublic: true,
      studentId: { $in: graduatedUserIds },
    };

    const filter: any = { ...baseGraduatedFilter };

    if (query.graduationYear) {
      filter.graduationYear = query.graduationYear;
    }

    if (query.company) {
      filter.currentCompany = new RegExp(query.company.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    }

    if (query.search && query.search.trim()) {
      const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const searchRegex = new RegExp(escaped, 'i');

      const matchingUserIds = graduatedUsers
        .filter((u) => {
          const fullName = `${u.firstName || ''} ${u.lastName || ''}`.trim();
          return (
            searchRegex.test(u.firstName || '') ||
            searchRegex.test(u.lastName || '') ||
            searchRegex.test(fullName)
          );
        })
        .map((u) => u._id);

      filter.$or = [
        { currentCompany: searchRegex },
        { currentRole: searchRegex },
        { degreeCompleted: searchRegex },
        { city: searchRegex },
        { skills: { $in: [searchRegex] } },
        ...(matchingUserIds.length > 0 ? [{ studentId: { $in: matchingUserIds } }] : []),
      ];
    }

    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const [alumni, total, distinctYears] = await Promise.all([
      AlumniProfile.find(filter)
        .populate('studentId', 'firstName lastName email identifier avatarUrl status isProfilePublic')
        .sort({ graduationYear: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit),
      AlumniProfile.countDocuments(filter),
      AlumniProfile.distinct('graduationYear', baseGraduatedFilter),
    ]);

    const availableCohortYears = (distinctYears as number[])
      .map((y) => Number(y))
      .filter((y) => !Number.isNaN(y))
      .sort((a, b) => b - a);

    return {
      alumni,
      availableCohortYears,
      total,
      page,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  /**
   * Get specific alumni profile by ID (enforces GRADUATED + public visibility)
   */
  static async getAlumniById(universityId: string, id: string): Promise<IAlumniProfile> {
    const profile = await AlumniProfile.findOne({
      _id: new Types.ObjectId(id),
      universityId: new Types.ObjectId(universityId),
      isPublic: true,
    }).populate('studentId', 'firstName lastName email identifier avatarUrl status isProfilePublic');

    const linkedUser = profile?.studentId as any;
    if (
      !profile ||
      !linkedUser ||
      linkedUser.status !== AccountStatus.GRADUATED ||
      linkedUser.isProfilePublic === false
    ) {
      const error: any = new Error('Alumni profile not found');
      error.statusCode = 404;
      error.code = 'ALUMNI_NOT_FOUND';
      throw error;
    }

    return profile;
  }
}
