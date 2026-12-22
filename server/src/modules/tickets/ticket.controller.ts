import { Request, Response } from 'express';
import { TicketService } from './ticket.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class TicketController {
  public static async createTicket(req: Request, res: Response): Promise<void> {
    try {
      const ticket = await TicketService.createTicket(
        req.user!.universityId,
        req.user!.userId,
        req.body
      );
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
