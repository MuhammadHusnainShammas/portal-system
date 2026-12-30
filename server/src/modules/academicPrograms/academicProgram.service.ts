import { Types } from 'mongoose';
import {
  AcademicProgram,
  AcademicProgramLevel,
  AcademicProgramStatus,
} from '../../models/AcademicProgram.js';
import { SchemeCourse } from '../../models/SchemeCourse.js';
import { AppError } from '../../utils/AppError.js';
import { ttlCache } from '../../utils/cache.js';

const escapeRegex = (val: string) => val.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export interface ListAcademicProgramsFilters {
  level?: AcademicProgramLevel;
  faculty?: string;
  status?: AcademicProgramStatus;
  search?: string;
}

export interface CreateAcademicProgramInput {
  name: string;
  code?: string;
  level: AcademicProgramLevel;
  faculty: string;
  totalSemesters: number;
  status?: AcademicProgramStatus;
}

export interface UpdateAcademicProgramInput {
  name?: string;
  code?: string;
  level?: AcademicProgramLevel;
  faculty?: string;
  totalSemesters?: number;
  status?: AcademicProgramStatus;
}

export interface CreateSchemeCourseInput {
  semesterNumber: number;
  courseCode: string;
  courseTitle: string;
  creditHours: number;
}

export interface UpdateSchemeCourseInput {
  semesterNumber?: number;
  courseCode?: string;
  courseTitle?: string;
  creditHours?: number;
}

export class AcademicProgramService {
  public static async listPrograms(
    universityId: string,
    filters: ListAcademicProgramsFilters = {}
  ) {
    const loadPrograms = async () => {
      const query: Record<string, unknown> = {
        universityId: new Types.ObjectId(universityId),
      };

      if (filters.level) {
        query.level = filters.level;
      }

      if (filters.faculty && filters.faculty.trim()) {
        query.faculty = new RegExp(`^${escapeRegex(filters.faculty.trim())}$`, 'i');
      }

      if (filters.status) {
        query.status = filters.status;
      }

      if (filters.search && filters.search.trim()) {
        const pattern = new RegExp(escapeRegex(filters.search.trim()), 'i');
        query.$or = [{ name: pattern }, { code: pattern }, { faculty: pattern }];
      }

      const programs = await AcademicProgram.find(query)
        .sort({ faculty: 1, name: 1 })
        .exec();

      const programIds = programs.map((p) => p._id);
      const statsRows =
        programIds.length > 0
          ? await SchemeCourse.aggregate<{
              _id: Types.ObjectId;
              totalSubjects: number;
              totalCreditHours: number;
            }>([
              {
                $match: {
                  universityId: new Types.ObjectId(universityId),
                  programId: { $in: programIds },
                },
              },
              {
                $group: {
                  _id: '$programId',
                  totalSubjects: { $sum: 1 },
                  totalCreditHours: { $sum: '$creditHours' },
                },
              },
            ])
          : [];

      const statsMap = new Map(
        statsRows.map((row) => [
          row._id.toString(),
          {
            totalSubjects: row.totalSubjects,
            totalCreditHours: Number(row.totalCreditHours.toFixed(1)),
          },
        ])
      );

      return programs.map((program) => {
        const json = program.toJSON() as Record<string, unknown>;
        const stats = statsMap.get(program._id.toString()) ?? {
          totalSubjects: 0,
          totalCreditHours: 0,
        };
        return {
          ...json,
          totalSubjects: stats.totalSubjects,
          totalCreditHours: stats.totalCreditHours,
        };
      });
    };

    const isUnfiltered =
      !filters.level && !filters.faculty?.trim() && !filters.status && !filters.search?.trim();
    if (isUnfiltered) {
      return ttlCache.getOrSet(`academicPrograms:${universityId}:all`, 5 * 60 * 1000, loadPrograms);
    }
    return loadPrograms();
  }

  public static async getProgramScheme(universityId: string, programId: string) {
    if (!Types.ObjectId.isValid(programId)) {
      throw new AppError('Invalid academic program ID', 400, 'INVALID_PROGRAM_ID');
    }

    return ttlCache.getOrSet(`academicProgramScheme:${universityId}:${programId}`, 5 * 60 * 1000, async () => {
      const program = await AcademicProgram.findOne({
        _id: new Types.ObjectId(programId),
        universityId: new Types.ObjectId(universityId),
      });

      if (!program) {
        throw new AppError('Academic program not found', 404, 'PROGRAM_NOT_FOUND');
      }

      const courses = await SchemeCourse.find({
        programId: program._id,
        universityId: new Types.ObjectId(universityId),
      })
        .sort({ semesterNumber: 1, createdAt: 1, courseCode: 1 })
        .exec();

      const maxCourseSemester = courses.reduce(
        (max, c) => (c.semesterNumber > max ? c.semesterNumber : max),
        0
      );
      const semesterCount = Math.max(program.totalSemesters, maxCourseSemester);

      const grouped = new Map<number, typeof courses>();
      for (let sem = 1; sem <= semesterCount; sem++) {
        grouped.set(sem, []);
      }
      for (const course of courses) {
        const bucket = grouped.get(course.semesterNumber) ?? [];
        bucket.push(course);
        grouped.set(course.semesterNumber, bucket);
      }

      const semesters = Array.from(grouped.entries()).map(([semesterNumber, semCourses]) => {
        const totalCreditHours = semCourses.reduce((sum, c) => sum + c.creditHours, 0);
        return {
          semesterNumber,
          totalCreditHours: Number(totalCreditHours.toFixed(1)),
          courses: semCourses.map((c) => c.toJSON()),
        };
      });

      const overallCreditHours = Number(
        semesters.reduce((sum, sem) => sum + sem.totalCreditHours, 0).toFixed(1)
      );

      return {
        program: program.toJSON(),
        semesters,
        overallCreditHours,
        totalSubjects: courses.length,
      };
    });
  }

  public static async createProgram(
    universityId: string,
    payload: CreateAcademicProgramInput
  ) {
    const uniObjId = new Types.ObjectId(universityId);
    const normalizedName = payload.name.trim();
    const normalizedCode = payload.code?.trim().toUpperCase() || undefined;

    const duplicate = await AcademicProgram.findOne({
      universityId: uniObjId,
      level: payload.level,
      name: new RegExp(`^${escapeRegex(normalizedName)}$`, 'i'),
    });

    if (duplicate) {
      throw new AppError(
        `Program "${normalizedName}" already exists under ${payload.level.toLowerCase()}`,
        400,
        'PROGRAM_ALREADY_EXISTS'
      );
    }

    const program = await AcademicProgram.create({
      universityId: uniObjId,
      name: normalizedName,
      ...(normalizedCode ? { code: normalizedCode } : {}),
      level: payload.level,
      faculty: payload.faculty.trim(),
      totalSemesters: payload.totalSemesters,
      status: payload.status ?? AcademicProgramStatus.ACTIVE,
    });

    ttlCache.del(`academicPrograms:${universityId}:all`);

    return {
      ...program.toJSON(),
      totalSubjects: 0,
      totalCreditHours: 0,
    };
  }

  public static async updateProgram(
    universityId: string,
    programId: string,
    payload: UpdateAcademicProgramInput
  ) {
    if (!Types.ObjectId.isValid(programId)) {
      throw new AppError('Invalid academic program ID', 400, 'INVALID_PROGRAM_ID');
    }

    const uniObjId = new Types.ObjectId(universityId);
    const program = await AcademicProgram.findOne({
      _id: new Types.ObjectId(programId),
      universityId: uniObjId,
    });

    if (!program) {
      throw new AppError('Academic program not found', 404, 'PROGRAM_NOT_FOUND');
    }

    if (
      payload.totalSemesters !== undefined &&
      payload.totalSemesters < program.totalSemesters
    ) {
      const highestCourse = await SchemeCourse.findOne({
        programId: program._id,
        universityId: uniObjId,
        semesterNumber: { $gt: payload.totalSemesters },
      }).sort({ semesterNumber: -1 });

      if (highestCourse) {
        throw new AppError(
          `Cannot reduce total semesters to ${payload.totalSemesters} while Semester ${highestCourse.semesterNumber} still has courses assigned.`,
          400,
          'SEMESTERS_IN_USE'
        );
      }
    }

    const nextLevel = payload.level ?? program.level;
    const nextName = payload.name !== undefined ? payload.name.trim() : program.name;

    if (payload.name !== undefined || payload.level !== undefined) {
      const duplicate = await AcademicProgram.findOne({
        _id: { $ne: program._id },
        universityId: uniObjId,
        level: nextLevel,
        name: new RegExp(`^${escapeRegex(nextName)}$`, 'i'),
      });
      if (duplicate) {
        throw new AppError(
          `Another program named "${nextName}" already exists under ${nextLevel.toLowerCase()}`,
          400,
          'PROGRAM_ALREADY_EXISTS'
        );
      }
    }

    if (payload.name !== undefined) program.name = nextName;
    if (payload.code !== undefined) {
      const trimmedCode = payload.code.trim().toUpperCase();
      program.code = trimmedCode || undefined;
    }
    if (payload.level !== undefined) program.level = payload.level;
    if (payload.faculty !== undefined) program.faculty = payload.faculty.trim();
    if (payload.totalSemesters !== undefined) {
      program.totalSemesters = payload.totalSemesters;
    }
    if (payload.status !== undefined) program.status = payload.status;

    await program.save();
    ttlCache.del(`academicPrograms:${universityId}:all`);
    ttlCache.del(`academicProgramScheme:${universityId}:${programId}`);
    return program.toJSON();
  }

  public static async deleteProgram(universityId: string, programId: string) {
    if (!Types.ObjectId.isValid(programId)) {
      throw new AppError('Invalid academic program ID', 400, 'INVALID_PROGRAM_ID');
    }

    const uniObjId = new Types.ObjectId(universityId);
    const program = await AcademicProgram.findOneAndDelete({
      _id: new Types.ObjectId(programId),
      universityId: uniObjId,
    });

    if (!program) {
      throw new AppError('Academic program not found', 404, 'PROGRAM_NOT_FOUND');
    }

    await SchemeCourse.deleteMany({
      programId: program._id,
      universityId: uniObjId,
    });
    ttlCache.del(`academicPrograms:${universityId}:all`);
    ttlCache.del(`academicProgramScheme:${universityId}:${programId}`);
  }

  public static async addCourse(
    universityId: string,
    programId: string,
    payload: CreateSchemeCourseInput
  ) {
    if (!Types.ObjectId.isValid(programId)) {
      throw new AppError('Invalid academic program ID', 400, 'INVALID_PROGRAM_ID');
    }

    const uniObjId = new Types.ObjectId(universityId);
    const program = await AcademicProgram.findOne({
      _id: new Types.ObjectId(programId),
      universityId: uniObjId,
    });

    if (!program) {
      throw new AppError('Academic program not found', 404, 'PROGRAM_NOT_FOUND');
    }

    if (payload.semesterNumber > program.totalSemesters) {
      throw new AppError(
        `Semester number cannot exceed ${program.totalSemesters} for ${program.name}`,
        400,
        'INVALID_SEMESTER_NUMBER'
      );
    }

    const normalizedCode = payload.courseCode.trim().toUpperCase();
    const existing = await SchemeCourse.findOne({
      programId: program._id,
      universityId: uniObjId,
      semesterNumber: payload.semesterNumber,
      courseCode: normalizedCode,
    });

    if (existing) {
      throw new AppError(
        `Course "${normalizedCode}" is already listed in Semester ${payload.semesterNumber}`,
        400,
        'COURSE_ALREADY_EXISTS'
      );
    }

    const course = await SchemeCourse.create({
      universityId: uniObjId,
      programId: program._id,
      semesterNumber: payload.semesterNumber,
      courseCode: normalizedCode,
      courseTitle: payload.courseTitle.trim(),
      creditHours: payload.creditHours,
    });

    ttlCache.del(`academicPrograms:${universityId}:all`);
    ttlCache.del(`academicProgramScheme:${universityId}:${programId}`);

    return course.toJSON();
  }

  public static async updateCourse(
    universityId: string,
    programId: string,
    courseId: string,
    payload: UpdateSchemeCourseInput
  ) {
    if (!Types.ObjectId.isValid(programId) || !Types.ObjectId.isValid(courseId)) {
      throw new AppError('Invalid program or course ID', 400, 'INVALID_ID');
    }

    const uniObjId = new Types.ObjectId(universityId);
    const program = await AcademicProgram.findOne({
      _id: new Types.ObjectId(programId),
      universityId: uniObjId,
    });

    if (!program) {
      throw new AppError('Academic program not found', 404, 'PROGRAM_NOT_FOUND');
    }

    const course = await SchemeCourse.findOne({
      _id: new Types.ObjectId(courseId),
      programId: program._id,
      universityId: uniObjId,
    });

    if (!course) {
      throw new AppError('Scheme course not found', 404, 'COURSE_NOT_FOUND');
    }

    const targetSemester = payload.semesterNumber ?? course.semesterNumber;
    if (targetSemester > program.totalSemesters) {
      throw new AppError(
        `Semester number cannot exceed ${program.totalSemesters} for ${program.name}`,
        400,
        'INVALID_SEMESTER_NUMBER'
      );
    }

    const targetCode =
      payload.courseCode !== undefined
        ? payload.courseCode.trim().toUpperCase()
        : course.courseCode;

    if (payload.courseCode !== undefined || payload.semesterNumber !== undefined) {
      const duplicate = await SchemeCourse.findOne({
        _id: { $ne: course._id },
        programId: program._id,
        universityId: uniObjId,
        semesterNumber: targetSemester,
        courseCode: targetCode,
      });

      if (duplicate) {
        throw new AppError(
          `Course "${targetCode}" already exists in Semester ${targetSemester}`,
          400,
          'COURSE_ALREADY_EXISTS'
        );
      }
    }

    course.semesterNumber = targetSemester;
    course.courseCode = targetCode;
    if (payload.courseTitle !== undefined) {
      course.courseTitle = payload.courseTitle.trim();
    }
    if (payload.creditHours !== undefined) {
      course.creditHours = payload.creditHours;
    }

    await course.save();
    ttlCache.del(`academicPrograms:${universityId}:all`);
    ttlCache.del(`academicProgramScheme:${universityId}:${programId}`);
    return course.toJSON();
  }

  public static async deleteCourse(
    universityId: string,
    programId: string,
    courseId: string
  ) {
    if (!Types.ObjectId.isValid(programId) || !Types.ObjectId.isValid(courseId)) {
      throw new AppError('Invalid program or course ID', 400, 'INVALID_ID');
    }

    const deleted = await SchemeCourse.findOneAndDelete({
      _id: new Types.ObjectId(courseId),
      programId: new Types.ObjectId(programId),
      universityId: new Types.ObjectId(universityId),
    });

    if (!deleted) {
      throw new AppError('Scheme course not found', 404, 'COURSE_NOT_FOUND');
    }
    ttlCache.del(`academicPrograms:${universityId}:all`);
    ttlCache.del(`academicProgramScheme:${universityId}:${programId}`);
  }
}
