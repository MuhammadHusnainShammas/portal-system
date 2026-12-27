import { Request, Response, NextFunction } from 'express';
import { SupervisorDirectoryService } from './supervisorDirectory.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class SupervisorDirectoryController {
  public static async getMyProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.userId;
      const universityId = req.user!.universityId;
      const supervisor = await SupervisorDirectoryService.getMySupervisorProfile(userId, universityId);
      ApiResponse.success(res, 'Personal supervisor settings retrieved', { supervisor });
    } catch (error) {
      next(error);
    }
  }

  public static async updateMyAvailability(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.userId;
      const universityId = req.user!.universityId;
      const supervisor = await SupervisorDirectoryService.updateMyAvailability(
        userId,
        universityId,
        req.body
      );
      ApiResponse.success(res, 'Supervisor availability settings updated successfully', { supervisor });
    } catch (error) {
      next(error);
    }
  }

  public static async getSupervisorDetails(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const universityId = req.user!.universityId;
      const callerRole = req.user!.role;
      const callerUserId = req.user!.userId;
      const details = await SupervisorDirectoryService.getSupervisorDetails(
        req.params.id,
        universityId,
        callerRole,
        callerUserId
      );
      ApiResponse.success(res, 'Supervisor profile details retrieved', { supervisor: details });
    } catch (error) {
      next(error);
    }
  }

  public static async listSupervisors(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const universityId = req.user!.universityId;
      const callerRole = req.user!.role;
      const { departmentId, degreeLevel, isAvailable, availability, specialization, search, page, limit } = req.query;

      const isAvailBool =
        isAvailable !== undefined
          ? isAvailable === 'true' || isAvailable === '1'
          : undefined;

      const normalizedAvailability =
        availability === 'AVAILABLE' || availability === 'LIMITED' || availability === 'FULL'
          ? availability
          : undefined;

      const result = await SupervisorDirectoryService.listSupervisors(
        universityId,
        callerRole,
        {
          departmentId: departmentId as string,
          degreeLevel: degreeLevel as string,
          isAvailable: isAvailBool,
          availability: normalizedAvailability,
          specialization: specialization as string,
          search: search as string,
          page: page ? Number(page) : undefined,
          limit: limit ? Number(limit) : undefined,
        },
        req.user!.userId
      );

      ApiResponse.success(
        res,
        'Supervisor directory retrieved',
        { supervisors: result.supervisors },
        200,
        result.meta
      );
    } catch (error) {
      next(error);
    }
  }

  public static async adminVerifySupervisor(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminUserId = req.user!.userId;
      const adminUniversityId = req.user!.universityId;
      const supervisor = await SupervisorDirectoryService.adminVerifySupervisor(
        req.params.id,
        adminUserId,
        adminUniversityId,
        req.body
      );
      ApiResponse.success(res, 'Supervisor eligibility and visibility updated', { supervisor });
    } catch (error) {
      next(error);
    }
  }

  public static async getEligibleFaculty(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const faculty = await SupervisorDirectoryService.listEligibleFacultyForSupervision(
        req.user!.universityId
      );
      ApiResponse.success(res, 'Eligible faculty retrieved successfully', { faculty });
    } catch (error) {
      next(error);
    }
  }

  public static async adminCreateSupervisor(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const supervisor = await SupervisorDirectoryService.adminCreateOrActivateSupervisor(
        req.user!.userId,
        req.user!.universityId,
        req.body
      );
      ApiResponse.created(res, 'Faculty member designated as FYP supervisor', { supervisor });
    } catch (error) {
      next(error);
    }
  }
}
