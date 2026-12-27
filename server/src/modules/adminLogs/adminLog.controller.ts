import { Request, Response } from 'express';
import { SystemLogService } from './systemLog.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class AdminLogController {
  public static async listLogs(req: Request, res: Response): Promise<void> {
    try {
      const result = await SystemLogService.listLogs(req.user!.universityId, {
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        action: typeof req.query.action === 'string' ? req.query.action : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        source: typeof req.query.source === 'string' ? req.query.source : undefined,
        page: typeof req.query.page === 'string' ? parseInt(req.query.page, 10) : 1,
        limit: typeof req.query.limit === 'string' ? parseInt(req.query.limit, 10) : 20,
      });

      ApiResponse.success(res, 'System logs retrieved successfully', result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load system logs';
      ApiResponse.error(res, message, 500);
    }
  }
}
