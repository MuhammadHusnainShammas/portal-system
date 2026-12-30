import { Request, Response } from 'express';
import { AuthService } from './auth.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';
import { ttlCache } from '../../utils/cache.js';
import { University } from '../../models/University.js';
import { Department } from '../../models/Department.js';
import { ENV } from '../../config/env.js';

const COOKIE_NAME = 'refreshToken';

const setRefreshTokenCookie = (res: Response, token: string): void => {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: ENV.NODE_ENV === 'production',
    sameSite: 'lax', // Permissive enough for dev SPA navigation, while protecting against CSRF
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: '/api/v1/auth',
  });
};

const clearRefreshTokenCookie = (res: Response): void => {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: ENV.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/v1/auth',
  });
};

export class AuthController {
  public static async register(req: Request, res: Response): Promise<void> {
    try {
      const result = await AuthService.register(req.body);

      // In accordance with Admin Approval Workflow:
      // Do NOT set cookie or issue JWT on self-registration
      ApiResponse.created(res, 'Registration successful. Your account is pending admin approval.', {
        user: result.user,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Registration failed';
      ApiResponse.badRequest(res, message, undefined, 'REGISTRATION_FAILED');
    }
  }

  public static async login(req: Request, res: Response): Promise<void> {
    try {
      const metadata = {
        ipAddress: req.ip || req.socket.remoteAddress,
        userAgent: req.headers['user-agent'],
      };

      const result = await AuthService.login(req.body, metadata);
      if (result.refreshToken) {
        setRefreshTokenCookie(res, result.refreshToken);
      }

      ApiResponse.success(res, 'Login successful', {
        user: result.user,
        accessToken: result.accessToken,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Invalid credentials';
      const statusCode = (error as any)?.statusCode;
      if (statusCode === 403 || message.includes('pending admin approval')) {
        ApiResponse.forbidden(res, message, 'PENDING_APPROVAL');
      } else {
        ApiResponse.unauthorized(res, message, 'AUTH_FAILED');
      }
    }
  }

  public static async refresh(req: Request, res: Response): Promise<void> {
    try {
      const rawRefreshToken = req.cookies?.[COOKIE_NAME] || req.body?.refreshToken;

      if (!rawRefreshToken) {
        ApiResponse.unauthorized(res, 'No refresh token provided', 'REFRESH_TOKEN_REQUIRED');
        return;
      }

      const metadata = {
        ipAddress: req.ip || req.socket.remoteAddress,
        userAgent: req.headers['user-agent'],
      };

      const result = await AuthService.refresh(rawRefreshToken, metadata);
      if (result.refreshToken) {
        setRefreshTokenCookie(res, result.refreshToken);
      }

      ApiResponse.success(res, 'Session token refreshed', {
        user: result.user,
        accessToken: result.accessToken,
      });
    } catch (error) {
      clearRefreshTokenCookie(res);
      const message = error instanceof Error ? error.message : 'Session refresh failed';
      const statusCode = (error as any)?.statusCode;
      if (statusCode === 403 || message.includes('pending admin approval')) {
        ApiResponse.forbidden(res, message, 'PENDING_APPROVAL');
      } else {
        ApiResponse.unauthorized(res, message, 'REFRESH_FAILED');
      }
    }
  }

  public static async logout(req: Request, res: Response): Promise<void> {
    try {
      const rawRefreshToken = req.cookies?.[COOKIE_NAME] || req.body?.refreshToken;
      await AuthService.logout(rawRefreshToken);
      clearRefreshTokenCookie(res);

      ApiResponse.success(res, 'Successfully logged out');
    } catch (error) {
      clearRefreshTokenCookie(res);
      const message = error instanceof Error ? error.message : 'Logout failed';
      ApiResponse.error(res, message, 500);
    }
  }

  public static async me(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        ApiResponse.unauthorized(res, 'Unauthenticated');
        return;
      }

      const user = await AuthService.getMe(userId);
      ApiResponse.success(res, 'Profile retrieved', { user });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to retrieve profile';
      ApiResponse.error(res, message, 500);
    }
  }

  public static async getMe(req: Request, res: Response): Promise<void> {
    return AuthController.me(req, res);
  }

  public static async getPublicUniversities(_req: Request, res: Response): Promise<void> {
    try {
      const universities = await ttlCache.getOrSet('public:universities', 5 * 60 * 1000, async () =>
        University.find({ isActive: true })
          .select('_id name code domain')
          .sort({ name: 1 })
          .lean()
      );

      res.setHeader('Cache-Control', 'public, max-age=300');
      ApiResponse.success(res, 'Universities retrieved', { universities });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to retrieve universities';
      ApiResponse.error(res, message, 500);
    }
  }

  public static async getPublicDepartments(_req: Request, res: Response): Promise<void> {
    try {
      const payload = await ttlCache.getOrSet('public:departments', 5 * 60 * 1000, async () => {
        let defaultUniversity = await University.findOne({
          isActive: true,
          $or: [{ name: /riphah/i }, { code: /riphah|riu|fsd/i }],
        }).lean();

        if (!defaultUniversity) {
          defaultUniversity = await University.findOne({ isActive: true })
            .sort({ createdAt: 1 })
            .lean();
        }

        if (!defaultUniversity) {
          return [];
        }

        const departments = await Department.find({
          universityId: defaultUniversity._id,
          isActive: true,
        })
          .select('_id name code')
          .sort({ name: 1 })
          .lean();

        return departments.map((dept) => ({
          id: dept._id.toString(),
          name: dept.name,
          code: dept.code,
        }));
      });

      res.setHeader('Cache-Control', 'public, max-age=300');
      ApiResponse.success(res, 'Departments retrieved', {
        departments: payload,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to retrieve departments';
      ApiResponse.error(res, message, 500);
    }
  }

  public static async changePassword(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        ApiResponse.unauthorized(res, 'Unauthenticated');
        return;
      }

      await AuthService.changePassword(userId, req.body, req.ip || req.socket.remoteAddress);
      ApiResponse.success(res, 'Password changed successfully');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to change password';
      const statusCode = (error as any)?.statusCode || 500;
      const code = (error as any)?.code || 'CHANGE_PASSWORD_FAILED';
      ApiResponse.error(res, message, statusCode, undefined, code);
    }
  }

  public static async forgotPassword(req: Request, res: Response): Promise<void> {
    try {
      await AuthService.forgotPassword(req.body, req.ip || req.socket.remoteAddress);
      ApiResponse.success(
        res,
        'A password reset link has been sent to your registered email address.'
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to process password reset request';
      const statusCode = (error as any)?.statusCode || 500;
      const code = (error as any)?.code || 'FORGOT_PASSWORD_FAILED';
      ApiResponse.error(res, message, statusCode, undefined, code);
    }
  }

  public static async resetPassword(req: Request, res: Response): Promise<void> {
    try {
      await AuthService.resetPassword(req.body, req.ip || req.socket.remoteAddress);
      ApiResponse.success(
        res,
        'Password reset successful. You can now log in with your new password.'
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to reset password';
      const statusCode = (error as any)?.statusCode || 500;
      const code = (error as any)?.code || 'RESET_PASSWORD_FAILED';
      ApiResponse.error(res, message, statusCode, undefined, code);
    }
  }
}
