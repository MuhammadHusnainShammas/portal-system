import { Request, Response } from 'express';
import { AcademicProgramService } from './academicProgram.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/AppError.js';
import {
  AcademicProgramLevel,
  AcademicProgramStatus,
} from '../../models/AcademicProgram.js';

const handleError = (res: Response, error: unknown, fallbackMessage: string) => {
  if (error instanceof AppError) {
    ApiResponse.error(res, error.message, error.statusCode, undefined, error.errorCode);
    return;
  }
  const message = error instanceof Error ? error.message : fallbackMessage;
  ApiResponse.error(res, message, 500);
};

export class AcademicProgramController {
  public static async list(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        ApiResponse.unauthorized(res, 'Authentication required', 'AUTH_REQUIRED');
        return;
      }

      const levelParam = req.query.level as string | undefined;
      const statusParam = req.query.status as string | undefined;

      const programs = await AcademicProgramService.listPrograms(req.user.universityId, {
        level:
          levelParam && Object.values(AcademicProgramLevel).includes(levelParam as AcademicProgramLevel)
            ? (levelParam as AcademicProgramLevel)
            : undefined,
        status:
          statusParam &&
          Object.values(AcademicProgramStatus).includes(statusParam as AcademicProgramStatus)
            ? (statusParam as AcademicProgramStatus)
            : undefined,
        faculty: req.query.faculty as string | undefined,
        search: req.query.search as string | undefined,
      });

      ApiResponse.success(res, 'Academic programs retrieved successfully', { programs });
    } catch (error) {
      handleError(res, error, 'Failed to fetch academic programs');
    }
  }

  public static async getScheme(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        ApiResponse.unauthorized(res, 'Authentication required', 'AUTH_REQUIRED');
        return;
      }

      const scheme = await AcademicProgramService.getProgramScheme(
        req.user.universityId,
        req.params.id
      );

      ApiResponse.success(res, 'Scheme of studies retrieved successfully', scheme);
    } catch (error) {
      handleError(res, error, 'Failed to fetch scheme of studies');
    }
  }

  public static async create(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        ApiResponse.unauthorized(res, 'Authentication required', 'AUTH_REQUIRED');
        return;
      }

      const program = await AcademicProgramService.createProgram(
        req.user.universityId,
        req.body
      );

      ApiResponse.created(res, 'Academic program created successfully', { program });
    } catch (error) {
      handleError(res, error, 'Failed to create academic program');
    }
  }

  public static async update(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        ApiResponse.unauthorized(res, 'Authentication required', 'AUTH_REQUIRED');
        return;
      }

      const program = await AcademicProgramService.updateProgram(
        req.user.universityId,
        req.params.id,
        req.body
      );

      ApiResponse.success(res, 'Academic program updated successfully', { program });
    } catch (error) {
      handleError(res, error, 'Failed to update academic program');
    }
  }

  public static async remove(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        ApiResponse.unauthorized(res, 'Authentication required', 'AUTH_REQUIRED');
        return;
      }

      await AcademicProgramService.deleteProgram(req.user.universityId, req.params.id);
      ApiResponse.success(res, 'Academic program deleted successfully');
    } catch (error) {
      handleError(res, error, 'Failed to delete academic program');
    }
  }

  public static async addCourse(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        ApiResponse.unauthorized(res, 'Authentication required', 'AUTH_REQUIRED');
        return;
      }

      const course = await AcademicProgramService.addCourse(
        req.user.universityId,
        req.params.id,
        req.body
      );

      ApiResponse.created(res, 'Subject added to scheme of studies', { course });
    } catch (error) {
      handleError(res, error, 'Failed to add subject');
    }
  }

  public static async updateCourse(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        ApiResponse.unauthorized(res, 'Authentication required', 'AUTH_REQUIRED');
        return;
      }

      const course = await AcademicProgramService.updateCourse(
        req.user.universityId,
        req.params.id,
        req.params.courseId,
        req.body
      );

      ApiResponse.success(res, 'Subject updated successfully', { course });
    } catch (error) {
      handleError(res, error, 'Failed to update subject');
    }
  }

  public static async deleteCourse(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        ApiResponse.unauthorized(res, 'Authentication required', 'AUTH_REQUIRED');
        return;
      }

      await AcademicProgramService.deleteCourse(
        req.user.universityId,
        req.params.id,
        req.params.courseId
      );

      ApiResponse.success(res, 'Subject removed from scheme of studies');
    } catch (error) {
      handleError(res, error, 'Failed to remove subject');
    }
  }
}
