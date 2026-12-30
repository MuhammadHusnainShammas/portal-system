import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Types } from 'mongoose';
import { User, IUser } from '../../models/User.js';
import { University } from '../../models/University.js';
import { TeacherProfile } from '../../models/TeacherProfile.js';
import { ResearchExpertise } from '../../models/ResearchExpertise.js';
import { RefreshToken } from '../../models/RefreshToken.js';
import { TokenUtil } from '../../utils/token.js';
import { getClientAppUrl, sendPasswordResetEmail } from '../../utils/sendEmail.js';
import { SystemLogService } from '../adminLogs/systemLog.service.js';
import { NotificationService } from '../notifications/notification.service.js';
import {
  RegisterInput,
  LoginInput,
  ForgotPasswordInput,
  ResetPasswordInput,
} from './auth.validator.js';
import { AccountStatus, UserRole } from '../../constants/roles.js';
import { resolveStudentCurrentSemesterNumber } from '../../utils/studentAcademicValidation.js';
import { ApiError } from '../../utils/AppError.js';
import { logger } from '../../utils/logger.js';

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  universityId: string;
  identifier?: string;
  avatarUrl?: string;
  phone?: string;
  bio?: string;
  departmentName?: string;
  programName?: string;
  semesterLabel?: string;
  currentSemester?: number | null;
  startingYear?: number;
  skills?: string[];
  isProfilePublic?: boolean;
  socialLinks?: { github?: string; linkedin?: string; portfolio?: string };
  status: AccountStatus;
  isApproved: boolean;
  hideNameInForum?: boolean;
  profileCompleted?: boolean;
}

export interface AuthResult {
  user: AuthUser;
  accessToken?: string;
  refreshToken?: string;
}

export class AuthService {
  private static async resolveDefaultUniversity() {
    let university = await University.findOne({
      isActive: true,
      $or: [{ name: /riphah/i }, { code: /riphah|riu|fsd/i }],
    });

    if (!university) {
      university = await University.findOne({ isActive: true }).sort({ createdAt: 1 });
    }

    if (!university || !university.isActive) {
      throw new Error('No active default university is configured on the server');
    }

    return university;
  }

  private static async isTeacherProfileCompleted(user: IUser): Promise<boolean> {
    if (user.role !== UserRole.TEACHER) {
      return true;
    }

    const [teacherProfile, hasExpertise] = await Promise.all([
      TeacherProfile.findOne({ userId: user._id })
        .select('designation professionalSummary academicQualifications')
        .lean(),
      ResearchExpertise.exists({ userId: user._id }),
    ]);

    const hasSummary = Boolean(
      teacherProfile?.professionalSummary && teacherProfile.professionalSummary.trim().length > 0
    );
    const hasCustomDesignation = Boolean(
      teacherProfile?.designation &&
        teacherProfile.designation.trim().length > 0 &&
        teacherProfile.designation.trim() !== 'Faculty Member'
    );
    const hasQualifications = (teacherProfile?.academicQualifications?.length ?? 0) > 0;
    const hasUserBio = Boolean(user.bio && user.bio.trim().length > 0);

    return hasSummary || hasCustomDesignation || hasQualifications || Boolean(hasExpertise) || hasUserBio;
  }

  private static async formatAuthUser(user: IUser): Promise<AuthUser> {
    const profileCompleted = await this.isTeacherProfileCompleted(user);
    const currentSemester =
      user.role === UserRole.STUDENT
        ? await resolveStudentCurrentSemesterNumber(user._id, user.universityId, user)
        : undefined;
    const resolvedSemesterLabel =
      user.semesterLabel || (currentSemester ? `Semester ${currentSemester}` : undefined);

    return {
      id: user._id.toString(),
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      universityId: user.universityId.toString(),
      identifier: user.identifier,
      avatarUrl: user.avatarUrl,
      phone: user.phone,
      bio: user.bio,
      departmentName: user.departmentName,
      programName: user.programName,
      semesterLabel: resolvedSemesterLabel,
      currentSemester: currentSemester ?? null,
      startingYear: user.startingYear,
      skills: user.skills || [],
      isProfilePublic: user.isProfilePublic !== false,
      socialLinks: user.socialLinks || {},
      status: user.status,
      isApproved: user.isApproved,
      hideNameInForum: Boolean(user.hideNameInForum),
      profileCompleted,
    };
  }

  public static async register(input: RegisterInput): Promise<{ user: AuthUser }> {
    // 1. Resolve affiliated university (support explicit 24-hex ObjectId or default to Riphah International University)
    const isExplicitUniObjectId =
      typeof input.universityId === 'string' && Types.ObjectId.isValid(input.universityId);

    const university = isExplicitUniObjectId
      ? await University.findById(input.universityId)
      : await this.resolveDefaultUniversity();

    if (!university || !university.isActive) {
      throw new Error('Selected university is inactive or does not exist');
    }

    // 2. Check for Duplicate Email in University
    const existingUser = await User.findOne({
      universityId: university._id,
      email: input.email.toLowerCase(),
    });

    if (existingUser) {
      throw new Error('An account with this email already exists for this university');
    }

    // 3. Hash Password (Bcrypt salt rounds: 12)
    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(input.password, salt);

    // 4. Normalize role-specific academic details
    const resolvedIdentifier =
      input.role === UserRole.STUDENT
        ? input.rollNumber?.trim() || input.identifier?.trim()
        : input.identifier?.trim() ||
          (!isExplicitUniObjectId && input.universityId ? input.universityId.trim() : undefined);

    if (input.role === UserRole.STUDENT) {
      if (!resolvedIdentifier || !/^\d{5}$/.test(resolvedIdentifier)) {
        throw new Error('Student roll number must be exactly 5 digits (e.g., 27194)');
      }
      const duplicateRoll = await User.findOne({
        universityId: university._id,
        role: UserRole.STUDENT,
        identifier: { $regex: new RegExp(`(^|-)${resolvedIdentifier}$`) },
      })
        .select('_id')
        .lean();
      if (duplicateRoll) {
        throw new Error(
          `The 5-digit roll number ${resolvedIdentifier} is already registered for this university`
        );
      }
    }

    if (input.role === UserRole.TEACHER) {
      if (!resolvedIdentifier || !/^\d{5}$/.test(resolvedIdentifier)) {
        throw new Error('Employee ID must be exactly 5 digits (e.g., 12345)');
      }
      const duplicateEmp = await User.findOne({
        universityId: university._id,
        role: UserRole.TEACHER,
        identifier: { $regex: new RegExp(`(^|-)${resolvedIdentifier}$`) },
      })
        .select('_id')
        .lean();
      if (duplicateEmp) {
        throw new Error(
          `The 5-digit Employee ID ${resolvedIdentifier} is already registered for this university`
        );
      }
    }

    const resolvedSemesterLabel =
      input.role === UserRole.STUDENT && input.currentSemester !== undefined
        ? String(input.currentSemester).toLowerCase().includes('semester')
          ? String(input.currentSemester).trim()
          : `Semester ${String(input.currentSemester).trim()}`
        : undefined;

    // 5. Create User Record with isApproved: false
    const user = await User.create({
      universityId: university._id,
      email: input.email.toLowerCase(),
      passwordHash,
      role: input.role,
      firstName: input.firstName,
      lastName: input.lastName,
      phone: input.phone?.trim() || undefined,
      identifier: resolvedIdentifier,
      departmentName: input.department?.trim() || undefined,
      semesterLabel: resolvedSemesterLabel,
      startingYear: input.startingYear,
      status: AccountStatus.ACTIVE,
      isEmailVerified: false,
      isApproved: false,
    });

    logger.info(
      `New user registered (pending admin approval): ${user.email} (${user.role}) for University: ${university.name}`
    );

    void NotificationService.notifyAdmins({
      universityId: university._id,
      actorId: user._id,
      type: 'ADMIN_APPROVAL',
      title: 'New Account Pending Approval',
      message: `${user.firstName} ${user.lastName} (${user.role}) registered and requires admin approval.`,
      link: '/admin/user-approvals',
      entityType: 'User',
      entityId: user._id.toString(),
    });

    // Self-registration requirement: Do NOT log them in automatically.
    return {
      user: {
        id: user._id.toString(),
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        universityId: user.universityId.toString(),
        identifier: user.identifier,
        phone: user.phone,
        departmentName: user.departmentName,
        semesterLabel: user.semesterLabel,
        startingYear: user.startingYear,
        status: user.status,
        isApproved: user.isApproved,
        profileCompleted: user.role === UserRole.TEACHER ? false : true,
      },
    };
  }

  public static async login(
    input: LoginInput,
    metadata?: { ipAddress?: string; userAgent?: string }
  ): Promise<AuthResult> {
    // 1. Find User by Email (explicitly select passwordHash)
    const user = await User.findOne({ email: input.email.toLowerCase() }).select('+passwordHash');
    if (!user) {
      throw new Error('Invalid email or password');
    }

    // 2. Verify Password
    const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new Error('Invalid email or password');
    }

    // 3. Check Admin Approval Status (BEFORE issuing JWT tokens)
    if (!user.isApproved) {
      throw new ApiError(403, 'Your account is pending admin approval. Please contact the administration.', 'PENDING_APPROVAL');
    }

    // 4. Verify Account Status
    if (user.status !== AccountStatus.ACTIVE) {
      throw new Error(`Your account is currently ${user.status.toLowerCase()}. Please contact administration.`);
    }

    // 5. Verify University is Active
    const university = await University.findById(user.universityId);
    if (!university || !university.isActive) {
      throw new Error('Your associated university account is currently suspended.');
    }

    // 6. Issue Access Token & New Refresh Token Family
    const accessToken = TokenUtil.generateAccessToken({
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
      universityId: user.universityId.toString(),
    });

    const { token: rawRefreshToken, tokenHash, familyId, expiresAt } =
      TokenUtil.generateRefreshToken();

    await RefreshToken.create({
      userId: user._id,
      tokenHash,
      familyId,
      expiresAt,
      isRevoked: false,
      ipAddress: metadata?.ipAddress,
      userAgent: metadata?.userAgent,
    });

    logger.info(`User logged in: ${user.email} (${user.role})`);

    return {
      user: await this.formatAuthUser(user),
      accessToken,
      refreshToken: rawRefreshToken,
    };
  }

  public static async refresh(
    rawRefreshToken: string,
    metadata?: { ipAddress?: string; userAgent?: string }
  ): Promise<AuthResult> {
    if (!rawRefreshToken) {
      throw new Error('Refresh token is required');
    }

    const tokenHash = TokenUtil.hashToken(rawRefreshToken);
    const tokenRecord = await RefreshToken.findOne({ tokenHash });

    if (!tokenRecord) {
      throw new Error('Invalid refresh token');
    }

    // --- REUSE DETECTION ---
    if (tokenRecord.isRevoked) {
      logger.warn(`Security Alert: Revoked refresh token presented for family ${tokenRecord.familyId}. Revoking family.`);
      await RefreshToken.updateMany({ familyId: tokenRecord.familyId }, { isRevoked: true });
      throw new Error('Security alert: Token reuse detected. All sessions have been terminated. Please log in again.');
    }

    // Check expiration
    if (new Date() > tokenRecord.expiresAt) {
      tokenRecord.isRevoked = true;
      await tokenRecord.save();
      throw new Error('Refresh token has expired. Please log in again.');
    }

    // Verify user
    const user = await User.findById(tokenRecord.userId);
    if (!user || user.status !== AccountStatus.ACTIVE) {
      throw new Error('User account is invalid or suspended');
    }

    if (!user.isApproved) {
      throw new ApiError(403, 'Your account is pending admin approval. Please contact the administration.', 'PENDING_APPROVAL');
    }

    // --- TOKEN ROTATION ---
    const { token: newRawRefreshToken, tokenHash: newTokenHash, familyId, expiresAt } =
      TokenUtil.generateRefreshToken(tokenRecord.familyId);

    tokenRecord.isRevoked = true;
    tokenRecord.replacedByTokenHash = newTokenHash;
    await tokenRecord.save();

    await RefreshToken.create({
      userId: user._id,
      tokenHash: newTokenHash,
      familyId,
      expiresAt,
      isRevoked: false,
      ipAddress: metadata?.ipAddress,
      userAgent: metadata?.userAgent,
    });

    const accessToken = TokenUtil.generateAccessToken({
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
      universityId: user.universityId.toString(),
    });

    return {
      user: await this.formatAuthUser(user),
      accessToken,
      refreshToken: newRawRefreshToken,
    };
  }

  public static async logout(rawRefreshToken?: string): Promise<void> {
    if (!rawRefreshToken) return;

    const tokenHash = TokenUtil.hashToken(rawRefreshToken);
    await RefreshToken.findOneAndUpdate({ tokenHash }, { isRevoked: true });
  }

  public static async getMe(userId: string): Promise<AuthUser> {
    const user = await User.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    return this.formatAuthUser(user);
  }

  public static async changePassword(
    userId: string,
    input: { currentPassword: string; newPassword: string },
    ipAddress?: string
  ): Promise<void> {
    const user = await User.findById(userId).select('+passwordHash');
    if (!user) {
      throw new ApiError(404, 'User account not found', 'USER_NOT_FOUND');
    }

    const isCurrentValid = await bcrypt.compare(input.currentPassword, user.passwordHash);
    if (!isCurrentValid) {
      await SystemLogService.record({
        universityId: user.universityId,
        action: 'PASSWORD_CHANGED',
        category: 'SECURITY',
        actor: user._id,
        targetUser: user._id,
        email: user.email,
        rollNo: user.identifier,
        status: 'WARNING',
        message: `Failed password change attempt (incorrect current password) for ${user.email}`,
        ipAddress,
      });
      throw new ApiError(401, 'Current password is incorrect.', 'INVALID_CURRENT_PASSWORD');
    }

    const isSamePassword = await bcrypt.compare(input.newPassword, user.passwordHash);
    if (isSamePassword) {
      throw new ApiError(
        400,
        'New password must be different from your current password.',
        'SAME_PASSWORD'
      );
    }

    // Assign plaintext so UserSchema.pre('save') hashes cleanly with bcrypt
    user.passwordHash = input.newPassword;
    await user.save();

    await SystemLogService.record({
      universityId: user.universityId,
      action: 'PASSWORD_CHANGED',
      category: 'AUTH',
      actor: user._id,
      targetUser: user._id,
      email: user.email,
      rollNo: user.identifier,
      status: 'SUCCESS',
      message: `Password changed successfully by ${user.identifier || user.email}`,
      ipAddress,
    });

    logger.info(`Password updated successfully for user ${user.email} (${user._id})`);
  }

  public static async forgotPassword(
    input: ForgotPasswordInput,
    ipAddress?: string
  ): Promise<void> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const rollId = input.rollNumberId.trim();

    const user = await User.findOne({
      email: normalizedEmail,
      $or: [
        { identifier: new RegExp(`-${rollId}$`, 'i') },
        { identifier: rollId },
      ],
    });

    if (!user) {
      const emailOnlyUser = await User.findOne({ email: normalizedEmail })
        .select('_id universityId')
        .lean();
      await SystemLogService.record({
        universityId: emailOnlyUser?.universityId || null,
        action: 'PASSWORD_RESET_REQUESTED',
        category: 'SECURITY',
        targetUser: emailOnlyUser?._id || null,
        email: normalizedEmail,
        rollNo: rollId,
        status: 'WARNING',
        message: `Unmatched password reset request for Roll ID ${rollId} (${normalizedEmail})`,
        ipAddress,
      });
      throw new ApiError(400, 'Roll number or email is incorrect.', 'INVALID_RECOVERY_CREDENTIALS');
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save({ validateBeforeSave: false });

    const resetUrl = `${getClientAppUrl()}/reset-password?token=${rawToken}`;

    let deliveryResult: { delivery: 'smtp' | 'console' };
    try {
      deliveryResult = await sendPasswordResetEmail({
        to: user.email,
        firstName: user.firstName,
        resetUrl,
      });
    } catch (err) {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpires = undefined;
      await user.save({ validateBeforeSave: false });
      await SystemLogService.record({
        universityId: user.universityId,
        action: 'PASSWORD_RESET_REQUESTED',
        category: 'SECURITY',
        actor: user._id,
        targetUser: user._id,
        email: user.email,
        rollNo: user.identifier,
        status: 'FAILED',
        message: `Password reset email delivery failed for ${user.email}`,
        ipAddress,
      });
      logger.error('Failed to dispatch password reset email', {
        error: err instanceof Error ? err.message : String(err),
      });
      throw new ApiError(
        500,
        'Unable to send password reset email right now. Please try again later.',
        'EMAIL_DELIVERY_FAILED'
      );
    }

    if (deliveryResult.delivery === 'console') {
      await SystemLogService.record({
        universityId: user.universityId,
        action: 'PASSWORD_RESET_REQUESTED',
        category: 'SECURITY',
        actor: user._id,
        targetUser: user._id,
        email: user.email,
        rollNo: user.identifier,
        status: 'WARNING',
        message: `Password reset requested for ${user.identifier || rollId} (${user.email}) — SMTP not configured (dev console fallback only)`,
        ipAddress,
      });
      throw new ApiError(
        503,
        'Email could not be sent because SMTP credentials in server/.env are still placeholders. Add real SMTP settings (e.g. Gmail App Password) and restart the server, or use the dev reset link printed in the backend terminal.',
        'SMTP_NOT_CONFIGURED'
      );
    }

    await SystemLogService.record({
      universityId: user.universityId,
      action: 'PASSWORD_RESET_REQUESTED',
      category: 'SECURITY',
      actor: user._id,
      targetUser: user._id,
      email: user.email,
      rollNo: user.identifier,
      status: 'SUCCESS',
      message: `Password reset link sent via SMTP for ${user.identifier || rollId} (${user.email})`,
      ipAddress,
    });
  }

  public static async resetPassword(
    input: ResetPasswordInput,
    ipAddress?: string
  ): Promise<void> {
    const hashedToken = crypto.createHash('sha256').update(input.token.trim()).digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() },
    }).select('+passwordHash +resetPasswordToken +resetPasswordExpires');

    if (!user) {
      await SystemLogService.record({
        universityId: null,
        action: 'PASSWORD_RESET_COMPLETED',
        category: 'SECURITY',
        status: 'FAILED',
        message: 'Failed password reset attempt using invalid or expired reset token',
        ipAddress,
      });
      throw new ApiError(
        400,
        'Reset link is invalid or has expired. Please request a new one.',
        'INVALID_OR_EXPIRED_RESET_TOKEN'
      );
    }

    user.passwordHash = input.newPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    await RefreshToken.updateMany(
      { userId: user._id, isRevoked: false },
      { isRevoked: true }
    );

    await SystemLogService.record({
      universityId: user.universityId,
      action: 'PASSWORD_RESET_COMPLETED',
      category: 'SECURITY',
      actor: user._id,
      targetUser: user._id,
      email: user.email,
      rollNo: user.identifier,
      status: 'SUCCESS',
      message: `Password reset completed for ${user.identifier || user.email}`,
      ipAddress,
    });

    logger.info(`Password reset completed for user ${user.email} (${user._id})`);
  }
}
