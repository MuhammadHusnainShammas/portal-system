import { Request, Response } from 'express';
import { Types } from 'mongoose';
import { User } from '../../models/User.js';
import { SupportTicket, TicketStatus } from '../../models/SupportTicket.js';
import { AccountStatus, UserRole } from '../../constants/roles.js';
import { ApiResponse } from '../../utils/apiResponse.js';
import { StudentController } from '../students/student.controller.js';
import { SystemLogService } from '../adminLogs/systemLog.service.js';
import {
  validateAndNormalizeRollNo,
  validateSemesterLabel,
  validateStudentDepartment,
  validateStudentProgram,
} from '../../utils/studentAcademicValidation.js';

export class AdminStudentController {
  /**
   * GET /api/v1/admin/students
   * Lists all active students in the admin's university with open ticket indicators.
   */
  public static async listActiveStudents(req: Request, res: Response): Promise<void> {
    try {
      const universityId = req.user!.universityId;
      const uniObjId = new Types.ObjectId(universityId);
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

      const filter: Record<string, any> = {
        universityId: uniObjId,
        role: UserRole.STUDENT,
        status: AccountStatus.ACTIVE,
        isApproved: true,
      };

      if (search) {
        const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(escaped, 'i');
        filter.$or = [
          { firstName: regex },
          { lastName: regex },
          { identifier: regex },
          { email: regex },
          { departmentName: regex },
          { programName: regex },
        ];
      }

      const [students, ticketCountsAgg] = await Promise.all([
        User.find(filter)
          .select(
            'firstName lastName email identifier avatarUrl departmentName programName semesterLabel status createdAt'
          )
          .sort({ createdAt: -1 })
          .lean(),
        SupportTicket.aggregate([
          {
            $match: {
              universityId: uniObjId,
              status: { $nin: [TicketStatus.RESOLVED, TicketStatus.CLOSED] },
            },
          },
          {
            $group: {
              _id: '$userId',
              count: { $sum: 1 },
            },
          },
        ]),
      ]);

      const ticketMap = new Map<string, number>();
      for (const row of ticketCountsAgg) {
        if (row._id) {
          ticketMap.set(row._id.toString(), Number(row.count) || 0);
        }
      }

      const enriched = await Promise.all(
        students.map(async (student) => {
          const academic = await StudentController.resolveStudentAcademics(student);
          const sid = student._id.toString();
          const openTicketCount = ticketMap.get(sid) || 0;
          return {
            id: sid,
            firstName: student.firstName,
            lastName: student.lastName,
            name: `${student.firstName} ${student.lastName}`.trim(),
            email: student.email,
            rollNo: student.identifier || 'Not Assigned',
            avatarUrl: student.avatarUrl || '',
            department: academic.department,
            program: academic.program,
            semester: academic.semester,
            status: student.status,
            openTicketCount,
            hasOpenTicket: openTicketCount > 0,
          };
        })
      );

      ApiResponse.success(res, 'Active students retrieved', { students: enriched });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load active students';
      ApiResponse.error(res, message, 500);
    }
  }

  /**
   * GET /api/v1/admin/students/:id
   * Retrieves a student's editable identity & academic info for Admin editing.
   */
  public static async getStudentById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const universityId = req.user!.universityId;

      if (!Types.ObjectId.isValid(id)) {
        ApiResponse.badRequest(res, 'Invalid student ID format');
        return;
      }

      const student = await User.findOne({
        _id: new Types.ObjectId(id),
        universityId: new Types.ObjectId(universityId),
        role: UserRole.STUDENT,
      })
        .select(
          'firstName lastName email identifier avatarUrl departmentName programName semesterLabel status phone'
        )
        .lean();

      if (!student) {
        ApiResponse.notFound(res, 'Student not found');
        return;
      }

      const [academic, openTicketCount] = await Promise.all([
        StudentController.resolveStudentAcademics(student),
        SupportTicket.countDocuments({
          universityId: new Types.ObjectId(universityId),
          userId: student._id,
          status: { $nin: [TicketStatus.RESOLVED, TicketStatus.CLOSED] },
        }),
      ]);

      ApiResponse.success(res, 'Student details retrieved', {
        student: {
          id: student._id.toString(),
          firstName: student.firstName,
          lastName: student.lastName,
          name: `${student.firstName} ${student.lastName}`.trim(),
          email: student.email,
          rollNo: student.identifier || '',
          avatarUrl: student.avatarUrl || '',
          department: academic.department,
          program: academic.program,
          semester: academic.semester,
          phone: student.phone || '',
          status: student.status,
          openTicketCount,
          hasOpenTicket: openTicketCount > 0,
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load student details';
      ApiResponse.error(res, message, 500);
    }
  }

  /**
   * PATCH /api/v1/admin/students/:id
   * Admin updates a student's locked identity & academic fields.
   */
  public static async updateStudentLockedFields(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const universityId = req.user!.universityId;

      if (!Types.ObjectId.isValid(id)) {
        ApiResponse.badRequest(res, 'Invalid student ID format');
        return;
      }

      const student = await User.findOne({
        _id: new Types.ObjectId(id),
        universityId: new Types.ObjectId(universityId),
        role: UserRole.STUDENT,
      });

      if (!student) {
        ApiResponse.notFound(res, 'Student not found');
        return;
      }

      const {
        firstName,
        lastName,
        name,
        rollNo,
        department,
        departmentName,
        program,
        degree,
        programName,
        semester,
        semesterLabel,
      } = req.body;

      if (typeof name === 'string' && name.trim().length >= 2 && !firstName && !lastName) {
        const parts = name.trim().split(/\s+/);
        student.firstName = parts[0];
        student.lastName = parts.slice(1).join(' ') || parts[0];
      }

      if (firstName !== undefined) {
        const trimmed = typeof firstName === 'string' ? firstName.trim() : '';
        if (trimmed.length < 2) {
          ApiResponse.badRequest(res, 'First name must be at least 2 characters.');
          return;
        }
        student.firstName = trimmed;
      }

      if (lastName !== undefined) {
        const trimmed = typeof lastName === 'string' ? lastName.trim() : '';
        if (trimmed.length < 2) {
          ApiResponse.badRequest(res, 'Last name must be at least 2 characters.');
          return;
        }
        student.lastName = trimmed;
      }

      if (rollNo !== undefined) {
        const rollCheck = await validateAndNormalizeRollNo(
          rollNo,
          student._id,
          student.universityId
        );
        if (!rollCheck.ok) {
          ApiResponse.error(res, rollCheck.message, rollCheck.statusCode);
          return;
        }
        student.identifier = rollCheck.value;
      }

      const rawDept = departmentName !== undefined ? departmentName : department;
      if (rawDept !== undefined) {
        const deptCheck = await validateStudentDepartment(
          rawDept,
          student.universityId,
          student.departmentName
        );
        if (!deptCheck.ok) {
          ApiResponse.badRequest(res, deptCheck.message);
          return;
        }
        student.departmentName = deptCheck.value;
      }

      const rawProg =
        programName !== undefined ? programName : program !== undefined ? program : degree;
      if (rawProg !== undefined) {
        const progCheck = await validateStudentProgram(rawProg, student.universityId);
        if (!progCheck.ok) {
          ApiResponse.badRequest(res, progCheck.message);
          return;
        }
        student.programName = progCheck.value;
      }

      const rawSem = semesterLabel !== undefined ? semesterLabel : semester;
      if (rawSem !== undefined) {
        const semCheck = validateSemesterLabel(rawSem);
        if (!semCheck.ok) {
          ApiResponse.badRequest(res, semCheck.message);
          return;
        }
        student.semesterLabel = semCheck.value;
      }

      await student.save();

      await SystemLogService.record({
        universityId: student.universityId,
        action: 'PROFILE_UPDATED',
        category: 'PROFILE',
        actor: req.user!.userId,
        targetUser: student._id,
        email: student.email,
        rollNo: student.identifier,
        status: 'SUCCESS',
        message: `Admin updated locked academic record for ${student.firstName} ${student.lastName} (${student.identifier || student.email})`,
        ipAddress: req.ip || req.socket.remoteAddress,
      });

      const academic = await StudentController.resolveStudentAcademics(student);

      ApiResponse.success(res, 'Student record updated successfully', {
        student: {
          id: student._id.toString(),
          firstName: student.firstName,
          lastName: student.lastName,
          name: `${student.firstName} ${student.lastName}`.trim(),
          email: student.email,
          rollNo: student.identifier || '',
          avatarUrl: student.avatarUrl || '',
          department: academic.department,
          program: academic.program,
          semester: academic.semester,
          status: student.status,
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update student record';
      ApiResponse.error(res, message, 500);
    }
  }
}
