import { Types } from 'mongoose';
import {
  ISupportTicket,
  SUPPORT_TICKET_CATEGORIES,
  SupportTicket,
  TicketPriority,
  TicketStatus,
} from '../../models/SupportTicket.js';
import { User } from '../../models/User.js';
import { validateAvatarInput } from '../../utils/avatarValidation.js';
import { CreateStudentTicketInput, UpdateTicketStatusInput } from './ticket.validator.js';
import { NotificationService } from '../notifications/notification.service.js';

const POPULATE_STUDENT_FIELDS =
  'firstName lastName email role identifier avatarUrl departmentName programName semesterLabel';

export class TicketService {
  private static serializeTicket(ticket: any) {
    const studentDoc =
      ticket.userId && typeof ticket.userId === 'object' ? ticket.userId : null;
    const studentId = studentDoc
      ? (studentDoc._id || studentDoc.id).toString()
      : ticket.userId?.toString?.() || '';

    return {
      id: (ticket._id || ticket.id).toString(),
      _id: (ticket._id || ticket.id).toString(),
      title: ticket.subject,
      category: ticket.category || 'General',
      body: ticket.description,
      image: ticket.image || '',
      status: ticket.status,
      adminNote: ticket.adminResponse || '',
      resolvedAt: ticket.resolvedAt ? new Date(ticket.resolvedAt).toISOString() : null,
      createdAt: new Date(ticket.createdAt).toISOString(),
      updatedAt: new Date(ticket.updatedAt).toISOString(),
      student: studentDoc
        ? {
            id: studentId,
            name: `${studentDoc.firstName || ''} ${studentDoc.lastName || ''}`.trim() || 'Student',
            firstName: studentDoc.firstName || '',
            lastName: studentDoc.lastName || '',
            rollNo: studentDoc.identifier || 'Not Assigned',
            avatarUrl: studentDoc.avatarUrl || '',
            department: studentDoc.departmentName || '',
            program: studentDoc.programName || '',
            semester: studentDoc.semesterLabel || '',
            email: studentDoc.email || '',
          }
        : {
            id: studentId,
            name: 'Student',
            firstName: '',
            lastName: '',
            rollNo: 'Not Assigned',
            avatarUrl: '',
            department: '',
            program: '',
            semester: '',
            email: '',
          },
    };
  }

  public static async createTicket(
    universityId: string,
    studentUserId: string,
    input: CreateStudentTicketInput
  ) {
    let validatedImage = '';
    if (input.image) {
      const check = validateAvatarInput(input.image);
      if (!check.ok) {
        const err: any = new Error(check.message);
        err.statusCode = 400;
        throw err;
      }
      validatedImage = check.value;
    }

    const created = await SupportTicket.create({
      userId: new Types.ObjectId(studentUserId),
      universityId: new Types.ObjectId(universityId),
      subject: input.title,
      category: input.category,
      description: input.body,
      image: validatedImage,
      priority: TicketPriority.MEDIUM,
      status: TicketStatus.OPEN,
    });

    await created.populate('userId', POPULATE_STUDENT_FIELDS);
    const serialized = this.serializeTicket(created);

    void NotificationService.notifyAdmins({
      universityId,
      actorId: studentUserId,
      type: 'TICKET_UPDATE',
      title: 'New Support Ticket',
      message: `${serialized.student.name} opened a ticket: "${created.subject}".`,
      link: '/admin/tickets',
      entityType: 'SupportTicket',
      entityId: created._id.toString(),
    });

    return serialized;
  }

  public static async getMyTickets(universityId: string, studentUserId: string) {
    const tickets = await SupportTicket.find({
      userId: new Types.ObjectId(studentUserId),
      universityId: new Types.ObjectId(universityId),
    })
      .populate('userId', POPULATE_STUDENT_FIELDS)
      .sort({ createdAt: -1 })
      .lean();

    return tickets.map((t) => this.serializeTicket(t));
  }

  public static async listAllTickets(
    universityId: string,
    query: { status?: string; category?: string; search?: string }
  ) {
    const uniObjId = new Types.ObjectId(universityId);
    const filter: Record<string, any> = { universityId: uniObjId };

    if (query.status && Object.values(TicketStatus).includes(query.status as TicketStatus)) {
      filter.status = query.status;
    }

    if (
      query.category &&
      (SUPPORT_TICKET_CATEGORIES as readonly string[]).includes(query.category)
    ) {
      filter.category = query.category;
    }

    if (query.search && query.search.trim()) {
      const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');

      const matchingStudents = await User.find({
        universityId: uniObjId,
        $or: [
          { firstName: regex },
          { lastName: regex },
          { identifier: regex },
          { email: regex },
        ],
      })
        .select('_id')
        .lean();

      filter.$or = [
        { subject: regex },
        { description: regex },
        ...(matchingStudents.length > 0
          ? [{ userId: { $in: matchingStudents.map((s) => s._id) } }]
          : []),
      ];
    }

    const tickets = await SupportTicket.find(filter)
      .populate('userId', POPULATE_STUDENT_FIELDS)
      .sort({ createdAt: -1 })
      .lean();

    return tickets.map((t) => this.serializeTicket(t));
  }

  public static async getTicketById(
    universityId: string,
    callerUserId: string,
    callerRole: string,
    ticketId: string
  ) {
    if (!Types.ObjectId.isValid(ticketId)) {
      const err: any = new Error('Invalid ticket ID format');
      err.statusCode = 400;
      throw err;
    }

    const filter: Record<string, any> = {
      _id: new Types.ObjectId(ticketId),
      universityId: new Types.ObjectId(universityId),
    };

    if (callerRole !== 'ADMIN') {
      filter.userId = new Types.ObjectId(callerUserId);
    }

    const ticket = await SupportTicket.findOne(filter)
      .populate('userId', POPULATE_STUDENT_FIELDS)
      .lean();

    if (!ticket) {
      const err: any = new Error('Support ticket not found or access denied');
      err.statusCode = 404;
      throw err;
    }

    return this.serializeTicket(ticket);
  }

  public static async updateTicketStatus(
    universityId: string,
    adminId: string,
    ticketId: string,
    input: UpdateTicketStatusInput
  ) {
    if (!Types.ObjectId.isValid(ticketId)) {
      const err: any = new Error('Invalid ticket ID format');
      err.statusCode = 400;
      throw err;
    }

    const ticket: ISupportTicket | null = await SupportTicket.findOne({
      _id: new Types.ObjectId(ticketId),
      universityId: new Types.ObjectId(universityId),
    });

    if (!ticket) {
      const err: any = new Error('Support ticket not found');
      err.statusCode = 404;
      throw err;
    }

    ticket.status = input.status;
    if (input.status === TicketStatus.RESOLVED) {
      ticket.resolvedAt = new Date();
      ticket.resolvedBy = new Types.ObjectId(adminId);
    } else {
      ticket.resolvedAt = undefined;
    }

    if (input.adminNote !== undefined) {
      ticket.adminResponse = input.adminNote;
    }

    await ticket.save();
    await ticket.populate('userId', POPULATE_STUDENT_FIELDS);

    void NotificationService.notifyUsers({
      universityId,
      recipientIds: [ticket.userId],
      actorId: adminId,
      type: 'TICKET_UPDATE',
      title: 'Support Ticket Updated',
      message: `Your support ticket "${ticket.subject}" is now ${ticket.status.replace('_', ' ')}.`,
      link: '/student/support',
      entityType: 'SupportTicket',
      entityId: ticket._id.toString(),
    });

    return this.serializeTicket(ticket);
  }
}
