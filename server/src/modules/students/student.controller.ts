import { Request, Response } from 'express';
import { Types } from 'mongoose';
import { User } from '../../models/User.js';
import { Enrollment } from '../../models/Enrollment.js';
import { Department } from '../../models/Department.js';
import { Program } from '../../models/Program.js';
import { AcademicSemester } from '../../models/AcademicSemester.js';
import { StudentSemesterRecord } from '../../models/StudentSemesterRecord.js';
import { ForumPost } from '../../models/ForumPost.js';
import { BlockedUser } from '../../models/BlockedUser.js';
import { UserRole } from '../../constants/roles.js';
import { ApiResponse } from '../../utils/apiResponse.js';
import { validateAvatarInput } from '../../utils/avatarValidation.js';
import { validateSemesterLabel } from '../../utils/studentAcademicValidation.js';
import { SystemLogService } from '../adminLogs/systemLog.service.js';

const isValidHttpUrl = (val: string): boolean => {
  if (!val) return true;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

export class StudentController {
  public static async resolveStudentAcademics(user: any) {
    let department = user.departmentName || '';
    let program = user.programName || '';
    let semester = user.semesterLabel || '';

    const [latestEnrollment, latestSemRecord, activeSemester, defaultProgram, defaultDepartment] =
      await Promise.all([
        Enrollment.findOne({ studentId: user._id, universityId: user.universityId })
          .sort({ createdAt: -1 })
          .populate({
            path: 'courseId',
            select: 'departmentId programId',
            populate: [
              { path: 'departmentId', select: 'name code' },
              { path: 'programId', select: 'name code degreeLevel' },
            ],
          })
          .populate('semesterId', 'name')
          .lean(),
        StudentSemesterRecord.findOne({ studentId: user._id, universityId: user.universityId })
          .sort({ semesterNumber: -1, createdAt: -1 })
          .lean(),
        AcademicSemester.findOne({ universityId: user.universityId, isActive: true })
          .select('name')
          .lean(),
        Program.findOne({ universityId: user.universityId, isActive: true })
          .select('name code degreeLevel')
          .lean(),
        Department.findOne({ universityId: user.universityId, isActive: true })
          .select('name code')
          .lean(),
      ]);

    const enrolledCourse: any = latestEnrollment?.courseId;
    if (!department) {
      department =
        enrolledCourse?.departmentId?.name || defaultDepartment?.name || 'Software Engineering';
    }
    if (!program) {
      program =
        enrolledCourse?.programId?.name || defaultProgram?.name || 'BS Software Engineering';
    }
    if (!semester) {
      semester =
        (latestEnrollment?.semesterId as any)?.name ||
        latestSemRecord?.semesterName ||
        activeSemester?.name ||
        'Current Semester';
    }

    return { department, program, semester };
  }

  /**
   * GET /api/v1/students/:id/profile
   * Privacy-enforced student profile lookup:
   * - Profile owner -> ALLOW
   * - TEACHER or ADMIN -> ALLOW even if isProfilePublic === false
   * - Other STUDENT -> ALLOW only if isProfilePublic !== false; otherwise 403 Forbidden
   */
  public static async getStudentProfile(req: Request, res: Response): Promise<void> {
    try {
      const targetId = req.params.id;
      const callerUserId = req.user!.userId;
      const callerRole = req.user!.role;
      const universityId = req.user!.universityId;

      if (!Types.ObjectId.isValid(targetId)) {
        ApiResponse.badRequest(res, 'Invalid student ID format');
        return;
      }

      const target = await User.findOne({
        _id: new Types.ObjectId(targetId),
        universityId: new Types.ObjectId(universityId),
        role: UserRole.STUDENT,
      }).lean();

      if (!target) {
        ApiResponse.notFound(res, 'Student profile not found');
        return;
      }

      const isOwner = target._id.toString() === callerUserId;
      const isFacultyOrAdmin = callerRole === UserRole.TEACHER || callerRole === UserRole.ADMIN;
      const isPublic = target.isProfilePublic !== false;

      if (!isOwner && !isFacultyOrAdmin && !isPublic) {
        ApiResponse.forbidden(res, "This student's profile is private.", 'PROFILE_PRIVATE');
        return;
      }

      const academic = await StudentController.resolveStudentAcademics(target);

      const profilePostFilter: Record<string, any> = {
        author: target._id,
        universityId: target.universityId,
      };
      if (callerRole !== UserRole.ADMIN) {
        if (isOwner) {
          profilePostFilter.$or = [
            { status: { $in: ['APPROVED', 'PENDING'] } },
            { status: { $exists: false } },
            { status: null },
          ];
        } else {
          profilePostFilter.$or = [
            { status: 'APPROVED' },
            { status: { $exists: false } },
            { status: null },
          ];
        }
      }

      const authoredPostsRaw = await ForumPost.find(profilePostFilter)
        .sort({ createdAt: -1 })
        .limit(10)
        .lean();

      const forumPosts = authoredPostsRaw.map((p: any) => {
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

      const hideNameForPeer = !isOwner && !isFacultyOrAdmin && Boolean(target.hideNameInForum);
      const isBlockedByViewer = !isOwner
        ? Boolean(
            await BlockedUser.exists({
              universityId: target.universityId,
              blockerId: new Types.ObjectId(callerUserId),
              blockedId: target._id,
            })
          )
        : false;

      ApiResponse.success(res, 'Student profile retrieved', {
        profile: {
          id: target._id.toString(),
          firstName: hideNameForPeer ? '' : target.firstName,
          lastName: hideNameForPeer ? '' : target.lastName,
          name: hideNameForPeer
            ? target.identifier || 'Student'
            : `${target.firstName} ${target.lastName}`.trim(),
          rollNo: target.identifier || 'Not Assigned',
          department: academic.department,
          program: academic.program,
          semester: academic.semester,
          email: hideNameForPeer ? '' : target.email,
          avatarUrl: target.avatarUrl || '',
          phone: target.phone || '',
          bio: target.bio || '',
          skills: Array.isArray(target.skills) ? target.skills : [],
          socialLinks: target.socialLinks || {},
          isProfilePublic: isPublic,
          hideNameInForum: Boolean(target.hideNameInForum),
          isOwnProfile: isOwner,
          isBlockedByViewer,
          forumPosts,
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load student profile';
      ApiResponse.error(res, message, 500);
    }
  }

  /**
   * PATCH /api/v1/students/profile
   * Logged-in student updates editable profile fields only.
   * Locked identity/academic fields (name, rollNo, department, program) require Admin approval.
   */
  public static async updateMyStudentProfile(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user!.userId;
      const {
        firstName,
        lastName,
        name,
        rollNo,
        identifier,
        bio,
        skills,
        avatarUrl,
        phone,
        departmentName,
        programName,
        semesterLabel,
        isProfilePublic,
        hideNameInForum,
        socialLinks,
      } = req.body;

      const user = await User.findById(userId);
      if (!user) {
        ApiResponse.notFound(res, 'Student account not found');
        return;
      }

      const attemptedLockedChange =
        (firstName !== undefined && String(firstName).trim() !== user.firstName) ||
        (lastName !== undefined && String(lastName).trim() !== user.lastName) ||
        name !== undefined ||
        (rollNo !== undefined &&
          String(rollNo).trim().toUpperCase() !== (user.identifier || '').toUpperCase()) ||
        (identifier !== undefined &&
          String(identifier).trim().toUpperCase() !== (user.identifier || '').toUpperCase()) ||
        (departmentName !== undefined &&
          String(departmentName).trim() !== (user.departmentName || '')) ||
        (programName !== undefined &&
          String(programName).trim() !== (user.programName || ''));

      if (attemptedLockedChange) {
        ApiResponse.error(
          res,
          'Name, Roll Number, Department, and Program are locked. Please submit a Profile Update support ticket.',
          403
        );
        return;
      }

      if (bio !== undefined) {
        user.bio = typeof bio === 'string' ? bio.trim().slice(0, 600) : '';
      }
      if (Array.isArray(skills)) {
        const cleaned = Array.from(
          new Set(
            skills
              .map((s) => (typeof s === 'string' ? s.trim() : ''))
              .filter(Boolean)
              .slice(0, 20)
          )
        );
        user.skills = cleaned;
      }
      if (avatarUrl !== undefined) {
        const avatarCheck = validateAvatarInput(avatarUrl);
        if (!avatarCheck.ok) {
          ApiResponse.badRequest(res, avatarCheck.message);
          return;
        }
        user.avatarUrl = avatarCheck.value;
      }
      if (phone !== undefined) {
        user.phone = typeof phone === 'string' ? phone.trim().slice(0, 30) : '';
      }
      if (semesterLabel !== undefined) {
        const semCheck = validateSemesterLabel(semesterLabel);
        if (!semCheck.ok) {
          ApiResponse.badRequest(res, semCheck.message);
          return;
        }
        user.semesterLabel = semCheck.value;
      }
      if (typeof isProfilePublic === 'boolean') {
        user.isProfilePublic = isProfilePublic;
      }
      if (typeof hideNameInForum === 'boolean') {
        user.hideNameInForum = hideNameInForum;
      }
      if (socialLinks && typeof socialLinks === 'object') {
        const nextLinks = {
          github: typeof socialLinks.github === 'string' ? socialLinks.github.trim() : '',
          linkedin: typeof socialLinks.linkedin === 'string' ? socialLinks.linkedin.trim() : '',
          portfolio: typeof socialLinks.portfolio === 'string' ? socialLinks.portfolio.trim() : '',
        };
        if (
          !isValidHttpUrl(nextLinks.github) ||
          !isValidHttpUrl(nextLinks.linkedin) ||
          !isValidHttpUrl(nextLinks.portfolio)
        ) {
          ApiResponse.badRequest(res, 'Social links must be valid http:// or https:// URLs');
          return;
        }
        user.socialLinks = nextLinks;
      }

      await user.save();

      await SystemLogService.record({
        universityId: user.universityId,
        action: 'PROFILE_UPDATED',
        category: 'PROFILE',
        actor: user._id,
        targetUser: user._id,
        email: user.email,
        rollNo: user.identifier,
        status: 'SUCCESS',
        message: `Student updated profile preferences (${user.identifier || user.email})`,
        ipAddress: req.ip || req.socket.remoteAddress,
      });

      ApiResponse.success(res, 'Student profile updated successfully', {
        user: {
          id: user._id.toString(),
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          universityId: user.universityId.toString(),
          identifier: user.identifier,
          avatarUrl: user.avatarUrl || '',
          phone: user.phone || '',
          bio: user.bio || '',
          departmentName: user.departmentName || '',
          programName: user.programName || '',
          semesterLabel: user.semesterLabel || '',
          skills: user.skills || [],
          isProfilePublic: user.isProfilePublic !== false,
          socialLinks: user.socialLinks || {},
          status: user.status,
          isApproved: user.isApproved,
          hideNameInForum: Boolean(user.hideNameInForum),
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update student profile';
      ApiResponse.error(res, message, 500);
    }
  }
}
