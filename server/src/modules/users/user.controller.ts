import { Request, Response } from 'express';
import { Types } from 'mongoose';
import { User } from '../../models/User.js';
import { BlockedUser } from '../../models/BlockedUser.js';
import { FYPProposal, ProposalStatus } from '../../models/FYPProposal.js';
import { ProjectWorkspace, WorkspaceStatus } from '../../models/ProjectWorkspace.js';
import { University } from '../../models/University.js';
import { Enrollment } from '../../models/Enrollment.js';
import { Department } from '../../models/Department.js';
import { Program } from '../../models/Program.js';
import { AcademicSemester } from '../../models/AcademicSemester.js';
import { StudentSemesterRecord } from '../../models/StudentSemesterRecord.js';
import { TeacherProfile } from '../../models/TeacherProfile.js';
import { SupervisorProfile } from '../../models/SupervisorProfile.js';
import { ResearchExpertise } from '../../models/ResearchExpertise.js';
import { ResearchPublication } from '../../models/ResearchPublication.js';
import { ResearchProject } from '../../models/ResearchProject.js';
import { RefreshToken } from '../../models/RefreshToken.js';
import { FypConversation } from '../../models/FypConversation.js';
import { FypChatReadState } from '../../models/FypChatReadState.js';
import { UserRole } from '../../constants/roles.js';
import { TeacherProfileService } from '../teacherProfiles/teacherProfile.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';
import { logger } from '../../utils/logger.js';
import { validateAvatarInput } from '../../utils/avatarValidation.js';
import { resolveStudentCurrentSemesterNumber } from '../../utils/studentAcademicValidation.js';
import { SystemLogService } from '../adminLogs/systemLog.service.js';
import { NotificationService } from '../notifications/notification.service.js';

const escapeRegex = (val: string) => val.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export class UserController {
  /**
   * PATCH /api/v1/users/:id/approve
   * Approves a registered user account. Admin only.
   */
  public static async approveUser(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const adminUniversityId = (req as any).user?.universityId;

      if (!Types.ObjectId.isValid(id)) {
        ApiResponse.badRequest(res, 'Invalid user ID format');
        return;
      }

      const query: any = { _id: id };
      if (adminUniversityId) {
        query.universityId = adminUniversityId;
      }

      const user = await User.findOne(query);

      if (!user) {
        ApiResponse.notFound(res, 'User not found in this university');
        return;
      }

      user.isApproved = true;
      await user.save();

      if (user.role === UserRole.TEACHER) {
        await TeacherProfileService.ensureProfilesForApprovedTeacher(
          user,
          (req as any).user?.userId
        );
      }

      logger.info(`User ${user.email} (${user._id}) approved by admin ${(req as any).user?.userId}`);

      void NotificationService.notifyUsers({
        universityId: user.universityId,
        recipientIds: [user._id],
        actorId: (req as any).user?.userId,
        type: 'ADMIN_APPROVAL',
        title: 'Account Approved',
        message: 'Your university portal account has been approved by the administrator.',
        link:
          user.role === UserRole.TEACHER
            ? '/teacher/profile'
            : user.role === UserRole.ADMIN
              ? '/admin/dashboard'
              : '/student/dashboard',
        entityType: 'User',
        entityId: user._id.toString(),
      });

      ApiResponse.success(res, 'User account approved successfully', {
        user: {
          id: user._id.toString(),
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          universityId: user.universityId.toString(),
          identifier: user.identifier,
          status: user.status,
          isApproved: user.isApproved,
          createdAt: user.createdAt,
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to approve user';
      ApiResponse.error(res, message, 500);
    }
  }

  /**
   * PATCH /api/v1/users/:id/reject
   * Rejects a pending (unapproved) user registration and cleans up associated records. Admin only.
   */
  public static async rejectUser(req: Request, res: Response): Promise<void> {
    try {
      const callerId = (req as any).user?.userId;
      const adminUniversityId = (req as any).user?.universityId;
      const { id } = req.params;

      if (!Types.ObjectId.isValid(id)) {
        ApiResponse.badRequest(res, 'Invalid user ID format');
        return;
      }

      if (callerId === id) {
        ApiResponse.badRequest(res, 'You cannot reject your own administrator account.');
        return;
      }

      const query: any = { _id: id };
      if (adminUniversityId) {
        query.universityId = adminUniversityId;
      }

      const targetUser = await User.findOne(query);
      if (!targetUser) {
        ApiResponse.notFound(res, 'User not found in this university');
        return;
      }

      if (targetUser.isApproved) {
        ApiResponse.badRequest(
          res,
          'Only pending (unapproved) users can be rejected. Use Remove to delete a verified user.'
        );
        return;
      }

      await Promise.all([
        SupervisorProfile.deleteMany({ userId: targetUser._id }),
        TeacherProfile.deleteMany({ userId: targetUser._id }),
        ResearchExpertise.deleteMany({ userId: targetUser._id }),
        ResearchPublication.deleteMany({ userId: targetUser._id }),
        ResearchProject.deleteMany({ userId: targetUser._id }),
        RefreshToken.deleteMany({ userId: targetUser._id }),
        BlockedUser.deleteMany({
          $or: [{ blockerId: targetUser._id }, { blockedId: targetUser._id }],
        }),
        FypChatReadState.deleteMany({ userId: targetUser._id }),
      ]);

      await User.deleteOne({ _id: targetUser._id });

      logger.info(`Pending user ${targetUser.email} (${targetUser._id}) rejected by admin ${callerId}`);

      ApiResponse.success(res, 'Pending registration rejected successfully', {
        rejectedUserId: id,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to reject user';
      ApiResponse.error(res, message, 500);
    }
  }

  /**
   * GET /api/v1/users
   * Lists users in the administrator's university with optional filtering by role and approval status.
   */
  public static async listUsers(req: Request, res: Response): Promise<void> {
    try {
      const adminUniversityId = (req as any).user?.universityId;
      const { isApproved, role, search, page = '1', limit = '20' } = req.query;

      const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
      const limitNum = Math.min(100, Math.max(1, parseInt(limit as string, 10) || 20));
      const skip = (pageNum - 1) * limitNum;

      const filter: any = {};
      if (adminUniversityId) {
        filter.universityId = adminUniversityId;
      }

      if (isApproved !== undefined) {
        if (isApproved === 'true') filter.isApproved = true;
        if (isApproved === 'false') filter.isApproved = false;
      }

      if (role && typeof role === 'string' && role !== 'ALL') {
        filter.role = role.toUpperCase();
      }

      if (search && typeof search === 'string') {
        const regex = new RegExp(search.trim(), 'i');
        filter.$or = [
          { firstName: regex },
          { lastName: regex },
          { email: regex },
          { identifier: regex },
        ];
      }

      const [users, total] = await Promise.all([
        User.find(filter)
          .select('-passwordHash')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limitNum)
          .lean(),
        User.countDocuments(filter),
      ]);

      const formattedUsers = users.map((u: any) => ({
        id: u._id.toString(),
        email: u.email,
        firstName: u.firstName,
        lastName: u.lastName,
        role: u.role,
        universityId: u.universityId?.toString(),
        identifier: u.identifier,
        status: u.status,
        isApproved: u.isApproved ?? false,
        createdAt: u.createdAt,
        updatedAt: u.updatedAt,
      }));

      ApiResponse.success(
        res,
        'Users retrieved successfully',
        { users: formattedUsers },
        200,
        {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum),
        }
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to retrieve users';
      ApiResponse.error(res, message, 500);
    }
  }

  /**
   * GET /api/v1/users/:id
   * Get single user details
   */
  public static async getUserById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const adminUniversityId = (req as any).user?.universityId;

      if (!Types.ObjectId.isValid(id)) {
        ApiResponse.badRequest(res, 'Invalid user ID format');
        return;
      }

      const query: any = { _id: id };
      if (adminUniversityId) {
        query.universityId = adminUniversityId;
      }

      const user = await User.findOne(query).select('-passwordHash').lean();

      if (!user) {
        ApiResponse.notFound(res, 'User not found');
        return;
      }

      ApiResponse.success(res, 'User retrieved successfully', {
        user: {
          id: (user as any)._id.toString(),
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          universityId: user.universityId?.toString(),
          identifier: user.identifier,
          status: user.status,
          isApproved: user.isApproved ?? false,
          createdAt: user.createdAt,
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to retrieve user';
      ApiResponse.error(res, message, 500);
    }
  }

  /**
   * GET /api/v1/users/students/search
   * Search classmates within university for teammate invitations.
   * Excludes blocked users and flags students already in an active FYP or active proposal.
   */
  public static async searchStudentsForInvite(req: Request, res: Response): Promise<void> {
    try {
      const callerId = req.user!.userId;
      const universityId = req.user!.universityId;
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

      const callerObjId = new Types.ObjectId(callerId);
      const uniObjId = new Types.ObjectId(universityId);

      // Gather bidirectional block relationships involving caller
      const blockLinks = await BlockedUser.find({
        universityId: uniObjId,
        $or: [{ blockerId: callerObjId }, { blockedId: callerObjId }],
      }).lean();

      const excludedIds = new Set<string>([callerId]);
      blockLinks.forEach((b) => {
        excludedIds.add(b.blockerId.toString());
        excludedIds.add(b.blockedId.toString());
      });

      const filter: any = {
        universityId: uniObjId,
        role: UserRole.STUDENT,
        isApproved: true,
        _id: { $nin: Array.from(excludedIds).map((id) => new Types.ObjectId(id)) },
      };

      if (search) {
        const regex = new RegExp(escapeRegex(search), 'i');
        filter.$or = [
          { firstName: regex },
          { lastName: regex },
          { email: regex },
          { identifier: regex },
          {
            $expr: {
              $regexMatch: {
                input: { $concat: ['$firstName', ' ', '$lastName'] },
                regex: regex.source,
                options: 'i',
              },
            },
          },
        ];
      }

      const students = await User.find(filter)
        .select('firstName lastName email identifier semesterLabel status')
        .sort({ firstName: 1, lastName: 1 })
        .limit(25)
        .lean();

      const studentIds = students.map((s) => s._id);

      // Detect students busy in an active proposal or active FYP workspace
      const [activeProposals, activeWorkspaces] = await Promise.all([
        FYPProposal.find({
          universityId: uniObjId,
          status: {
            $in: [
              ProposalStatus.AWAITING_TEAM_APPROVAL,
              ProposalStatus.PENDING,
              ProposalStatus.REVISION_REQUESTED,
              ProposalStatus.ACCEPTED,
            ],
          },
          $or: [
            { studentId: { $in: studentIds } },
            {
              invitedStudents: {
                $elemMatch: { studentId: { $in: studentIds }, status: 'ACCEPTED' },
              },
            },
          ],
        })
          .select('studentId invitedStudents')
          .lean(),
        ProjectWorkspace.find({
          universityId: uniObjId,
          status: { $in: [WorkspaceStatus.IN_PROGRESS, WorkspaceStatus.COMPLETED] },
          $or: [{ studentId: { $in: studentIds } }, { members: { $in: studentIds } }],
        })
          .select('studentId members')
          .lean(),
      ]);

      const busyStudentIds = new Set<string>();
      activeProposals.forEach((p: any) => {
        if (p.studentId) busyStudentIds.add(p.studentId.toString());
        (p.invitedStudents || []).forEach((inv: any) => {
          if (inv.status === 'ACCEPTED' && inv.studentId) {
            busyStudentIds.add(inv.studentId.toString());
          }
        });
      });
      activeWorkspaces.forEach((w: any) => {
        if (w.studentId) busyStudentIds.add(w.studentId.toString());
        (w.members || []).forEach((m: any) => {
          if (m) busyStudentIds.add(m.toString());
        });
      });

      const formatted = await Promise.all(
        students.map(async (s: any) => {
          const idStr = s._id.toString();
          const currentSemester = await resolveStudentCurrentSemesterNumber(s._id, uniObjId, s);
          return {
            id: idStr,
            firstName: s.firstName,
            lastName: s.lastName,
            email: s.email,
            identifier: s.identifier,
            semesterLabel: s.semesterLabel || (currentSemester ? `Semester ${currentSemester}` : undefined),
            currentSemester,
            isEligibleSemester7: currentSemester === 7,
            isBusyInActiveFyp: busyStudentIds.has(idStr),
          };
        })
      );

      ApiResponse.success(res, 'Students retrieved successfully', { students: formatted });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to search students';
      ApiResponse.error(res, message, 500);
    }
  }

  /**
   * GET /api/v1/users/blocks
   * Lists users blocked by the authenticated user.
   */
  public static async getBlockedUsers(req: Request, res: Response): Promise<void> {
    try {
      const blockerId = req.user!.userId;
      const universityId = req.user!.universityId;

      const records = await BlockedUser.find({
        blockerId: new Types.ObjectId(blockerId),
        universityId: new Types.ObjectId(universityId),
      })
        .populate('blockedId', 'firstName lastName email role identifier')
        .sort({ createdAt: -1 })
        .lean();

      const blockedUsers = records
        .filter((r: any) => r.blockedId)
        .map((r: any) => ({
          blockId: r._id.toString(),
          userId: r.blockedId._id.toString(),
          firstName: r.blockedId.firstName,
          lastName: r.blockedId.lastName,
          email: r.blockedId.email,
          role: r.blockedId.role,
          identifier: r.blockedId.identifier,
          reason: r.reason,
          blockedAt: r.createdAt,
        }));

      ApiResponse.success(res, 'Blocked users retrieved', { blockedUsers });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load blocked users';
      ApiResponse.error(res, message, 500);
    }
  }

  /**
   * POST /api/v1/users/blocks
   * Blocks a target user within the same university.
   */
  public static async blockUser(req: Request, res: Response): Promise<void> {
    try {
      const blockerId = req.user!.userId;
      const universityId = req.user!.universityId;
      const { blockedUserId, reason } = req.body;

      if (!blockedUserId || !Types.ObjectId.isValid(blockedUserId)) {
        ApiResponse.badRequest(res, 'Valid target user ID is required');
        return;
      }

      if (blockedUserId === blockerId) {
        ApiResponse.badRequest(res, 'You cannot block yourself');
        return;
      }

      const target = await User.findOne({
        _id: new Types.ObjectId(blockedUserId),
        universityId: new Types.ObjectId(universityId),
      }).select('firstName lastName email role');

      if (!target) {
        ApiResponse.notFound(res, 'Target user not found in your university');
        return;
      }

      if (target.role === UserRole.ADMIN) {
        ApiResponse.forbidden(res, 'Administrators cannot be blocked');
        return;
      }

      await BlockedUser.findOneAndUpdate(
        {
          blockerId: new Types.ObjectId(blockerId),
          blockedId: new Types.ObjectId(blockedUserId),
        },
        {
          universityId: new Types.ObjectId(universityId),
          blockerId: new Types.ObjectId(blockerId),
          blockedId: new Types.ObjectId(blockedUserId),
          reason: typeof reason === 'string' ? reason.trim() : undefined,
        },
        { upsert: true, new: true }
      );

      await SystemLogService.record({
        universityId,
        action: 'USER_BLOCKED',
        category: 'SECURITY',
        actor: blockerId,
        targetUser: target._id,
        email: target.email,
        status: 'WARNING',
        message: `User blocked ${target.firstName} ${target.lastName} (${target.email})`,
        ipAddress: req.ip || req.socket.remoteAddress,
      });

      ApiResponse.success(res, `${target.firstName} ${target.lastName} has been blocked`, {
        blockedUserId,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to block user';
      ApiResponse.error(res, message, 500);
    }
  }

  /**
   * DELETE /api/v1/users/blocks/:userId
   * Unblocks a previously blocked user.
   */
  public static async unblockUser(req: Request, res: Response): Promise<void> {
    try {
      const blockerId = req.user!.userId;
      const universityId = req.user!.universityId;
      const targetUserId = req.params.userId;

      if (!Types.ObjectId.isValid(targetUserId)) {
        ApiResponse.badRequest(res, 'Invalid user ID format');
        return;
      }

      await BlockedUser.findOneAndDelete({
        blockerId: new Types.ObjectId(blockerId),
        blockedId: new Types.ObjectId(targetUserId),
        universityId: new Types.ObjectId(universityId),
      });

      await SystemLogService.record({
        universityId,
        action: 'USER_UNBLOCKED',
        category: 'SECURITY',
        actor: blockerId,
        targetUser: targetUserId,
        status: 'INFO',
        message: `User unblocked account ${targetUserId}`,
        ipAddress: req.ip || req.socket.remoteAddress,
      });

      ApiResponse.success(res, 'User unblocked successfully', { userId: targetUserId });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to unblock user';
      ApiResponse.error(res, message, 500);
    }
  }

  /**
   * PATCH /api/v1/users/me/forum-privacy
   * Updates Student's Forum name visibility preference (hideNameInForum).
   */
  public static async updateMyForumPrivacy(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user!.userId;
      const { hideNameInForum } = req.body;

      if (typeof hideNameInForum !== 'boolean') {
        ApiResponse.badRequest(res, 'hideNameInForum boolean value is required');
        return;
      }

      const user = await User.findByIdAndUpdate(
        userId,
        { $set: { hideNameInForum } },
        { new: true }
      ).select('-passwordHash');

      if (!user) {
        ApiResponse.notFound(res, 'User not found');
        return;
      }

      ApiResponse.success(res, 'Forum privacy setting updated', {
        hideNameInForum: Boolean(user.hideNameInForum),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update forum privacy';
      ApiResponse.error(res, message, 500);
    }
  }

  /**
   * GET /api/v1/users/me/profile
   * Returns authenticated user's profile and institutional academic details.
   */
  public static async getMyProfile(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user!.userId;
      const universityId = req.user!.universityId;

      const [user, university] = await Promise.all([
        User.findById(userId).lean(),
        University.findById(universityId).select('name code').lean(),
      ]);

      if (!user) {
        ApiResponse.notFound(res, 'User not found');
        return;
      }

      let resolvedDepartment = user.departmentName || '';
      let resolvedProgram = user.programName || '';
      let resolvedSemester = user.semesterLabel || '';

      if (user.role === UserRole.STUDENT) {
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
        if (!resolvedDepartment) {
          resolvedDepartment =
            enrolledCourse?.departmentId?.name || defaultDepartment?.name || 'Software Engineering';
        }
        if (!resolvedProgram) {
          resolvedProgram =
            enrolledCourse?.programId?.name || defaultProgram?.name || 'BS Software Engineering';
        }
        if (!resolvedSemester) {
          resolvedSemester =
            (latestEnrollment?.semesterId as any)?.name ||
            latestSemRecord?.semesterName ||
            activeSemester?.name ||
            'Current Semester';
        }
      }

      ApiResponse.success(res, 'Profile retrieved successfully', {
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
          departmentName: resolvedDepartment,
          programName: resolvedProgram,
          semesterLabel: resolvedSemester,
          status: user.status,
          isApproved: user.isApproved,
          hideNameInForum: Boolean(user.hideNameInForum),
        },
        academic: {
          universityName: university?.name || 'Riphah International University',
          universityCode: university?.code || '',
          department: resolvedDepartment,
          program: resolvedProgram,
          semester: resolvedSemester,
          rollNumber: user.identifier || 'Not Assigned',
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load profile';
      ApiResponse.error(res, message, 500);
    }
  }

  /**
   * PATCH /api/v1/users/me/profile
   * Updates editable personal fields on the logged-in user's document.
   */
  public static async updateMyProfile(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user!.userId;
      const { firstName, lastName, avatarUrl, phone, bio, departmentName, programName, semesterLabel } =
        req.body;

      const user = await User.findById(userId);
      if (!user) {
        ApiResponse.notFound(res, 'User not found');
        return;
      }

      if (user.role === UserRole.STUDENT) {
        const lockedAttempt =
          (firstName !== undefined && String(firstName).trim() !== user.firstName) ||
          (lastName !== undefined && String(lastName).trim() !== user.lastName) ||
          (departmentName !== undefined &&
            String(departmentName).trim() !== (user.departmentName || '')) ||
          (programName !== undefined &&
            String(programName).trim() !== (user.programName || ''));
        if (lockedAttempt) {
          ApiResponse.error(
            res,
            'Name, Department, and Program are locked for students. Please submit a Profile Update support ticket.',
            403
          );
          return;
        }
      } else {
        if (typeof firstName === 'string' && firstName.trim().length >= 2) {
          user.firstName = firstName.trim();
        }
        if (typeof lastName === 'string' && lastName.trim().length >= 2) {
          user.lastName = lastName.trim();
        }
        if (departmentName !== undefined) {
          user.departmentName = typeof departmentName === 'string' ? departmentName.trim().slice(0, 120) : '';
        }
        if (programName !== undefined) {
          user.programName = typeof programName === 'string' ? programName.trim().slice(0, 120) : '';
        }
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
      if (bio !== undefined) {
        user.bio = typeof bio === 'string' ? bio.trim().slice(0, 600) : '';
      }
      if (semesterLabel !== undefined) {
        user.semesterLabel = typeof semesterLabel === 'string' ? semesterLabel.trim().slice(0, 60) : '';
      }

      await user.save();

      ApiResponse.success(res, 'Profile updated successfully', {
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
          status: user.status,
          isApproved: user.isApproved,
          hideNameInForum: Boolean(user.hideNameInForum),
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update profile';
      ApiResponse.error(res, message, 500);
    }
  }

  /**
   * DELETE /api/v1/admin/users/:id (and /api/v1/users/:id)
   * Safely removes a user account and cleans up related profile/supervisor/token records. Admin only.
   */
  public static async deleteUser(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        ApiResponse.unauthorized(res, 'Authentication required', 'AUTH_REQUIRED');
        return;
      }

      const { id } = req.params;
      if (!Types.ObjectId.isValid(id)) {
        ApiResponse.badRequest(res, 'Invalid user ID format');
        return;
      }

      if (req.user.userId === id) {
        ApiResponse.badRequest(res, 'You cannot remove your own administrator account.');
        return;
      }

      const query: Record<string, unknown> = { _id: id };
      if (req.user.universityId) {
        query.universityId = req.user.universityId;
      }

      const targetUser = await User.findOne(query);
      if (!targetUser) {
        ApiResponse.notFound(res, 'User not found in this university');
        return;
      }

      await Promise.all([
        SupervisorProfile.deleteMany({ userId: targetUser._id }),
        TeacherProfile.deleteMany({ userId: targetUser._id }),
        ResearchExpertise.deleteMany({ userId: targetUser._id }),
        ResearchPublication.deleteMany({ userId: targetUser._id }),
        ResearchProject.deleteMany({ userId: targetUser._id }),
        RefreshToken.deleteMany({ userId: targetUser._id }),
        BlockedUser.deleteMany({
          $or: [{ blockerId: targetUser._id }, { blockedId: targetUser._id }],
        }),
        FypChatReadState.deleteMany({ userId: targetUser._id }),
        FypConversation.updateMany(
          { participantIds: targetUser._id },
          {
            $pull: {
              participantIds: targetUser._id,
              studentIds: targetUser._id,
            },
          }
        ),
      ]);

      await User.deleteOne({ _id: targetUser._id });

      logger.info(
        `User ${targetUser.email} (${targetUser._id}) removed by admin ${req.user.userId}`
      );

      ApiResponse.success(res, 'User account removed successfully', {
        deletedUserId: id,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to remove user';
      ApiResponse.error(res, message, 500);
    }
  }
}
