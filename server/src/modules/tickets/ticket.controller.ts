import { Request, Response } from 'express';
import { TicketService } from './ticket.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';
import { SystemLogService } from '../adminLogs/systemLog.service.js';

export class TicketController {
  public static async createTicket(req: Request, res: Response): Promise<void> {
    try {
      const ticket = await TicketService.createTicket(
        req.user!.universityId,
        req.user!.userId,
        req.body
      );
      await SystemLogService.record({
        universityId: req.user!.universityId,
        action: 'SUPPORT_TICKET_CREATED',
        category: 'SUPPORT',
        actor: req.user!.userId,
        targetUser: req.user!.userId,
        email: ticket.student?.email,
        rollNo: ticket.student?.rollNo,
        status: 'INFO',
        message: `Support ticket submitted (${ticket.category}): "${ticket.title}"`,
        ipAddress: req.ip || req.socket.remoteAddress,
      });
      ApiResponse.created(res, 'Support ticket submitted successfully', { ticket });
    } catch (error: any) {
      ApiResponse.error(
        res,
        error?.message || 'Failed to submit support ticket',
        error?.statusCode || 500
      );
    }
  }

  public static async getMyTickets(req: Request, res: Response): Promise<void> {
    try {
      const tickets = await TicketService.getMyTickets(
        req.user!.universityId,
        req.user!.userId
      );
      ApiResponse.success(res, 'Student support tickets retrieved', { tickets });
    } catch (error: any) {
      ApiResponse.error(
        res,
        error?.message || 'Failed to load support tickets',
        error?.statusCode || 500
      );
    }
  }

  public static async getAllTickets(req: Request, res: Response): Promise<void> {
    try {
      const tickets = await TicketService.listAllTickets(req.user!.universityId, {
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
      });
      ApiResponse.success(res, 'Support tickets retrieved', { tickets });
    } catch (error: any) {
      ApiResponse.error(
        res,
        error?.message || 'Failed to load support tickets',
        error?.statusCode || 500
      );
    }
  }

  public static async getTicketById(req: Request, res: Response): Promise<void> {
    try {
      const ticket = await TicketService.getTicketById(
        req.user!.universityId,
        req.user!.userId,
        req.user!.role,
        req.params.id
      );
      ApiResponse.success(res, 'Support ticket details retrieved', { ticket });
    } catch (error: any) {
      ApiResponse.error(
        res,
        error?.message || 'Failed to load ticket details',
        error?.statusCode || 500
      );
    }
  }

  public static async updateTicketStatus(req: Request, res: Response): Promise<void> {
    try {
      const ticket = await TicketService.updateTicketStatus(
        req.user!.universityId,
        req.user!.userId,
        req.params.id,
        req.body
      );
      if (ticket.status === 'RESOLVED') {
        await SystemLogService.record({
          universityId: req.user!.universityId,
          action: 'SUPPORT_TICKET_RESOLVED',
          category: 'SUPPORT',
          actor: req.user!.userId,
          targetUser: ticket.student?.id || null,
          email: ticket.student?.email,
          rollNo: ticket.student?.rollNo,
          status: 'SUCCESS',
          message: `Support ticket resolved: "${ticket.title}"`,
          ipAddress: req.ip || req.socket.remoteAddress,
        });
      }
      ApiResponse.success(res, 'Support ticket updated successfully', { ticket });
    } catch (error: any) {
      ApiResponse.error(
        res,
        error?.message || 'Failed to update ticket status',
        error?.statusCode || 500
      );
    }
  }
}
