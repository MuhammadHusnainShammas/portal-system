import { Types } from 'mongoose';
import { Grade, IGrade } from '../../models/Grade.js';
import { Exam } from '../../models/Exam.js';
import { Result } from '../../models/Result.js';
import { Course } from '../../models/Course.js';
import { Enrollment, EnrollmentStatus } from '../../models/Enrollment.js';
import { User } from '../../models/User.js';
import { University } from '../../models/University.js';
import { StudentSemesterRecord, ISemesterCourse } from '../../models/StudentSemesterRecord.js';
import { AcademicProgram } from '../../models/AcademicProgram.js';
import { SchemeCourse } from '../../models/SchemeCourse.js';

export const GRADE_POINTS_MAP: Record<string, number> = {
  'A+': 4.0,
  'A': 4.0,
  'A-': 3.7,
  'B+': 3.3,
  'B': 3.0,
  'B-': 2.7,
  'C+': 2.3,
  'C': 2.0,
  'C-': 1.7,
  'D': 1.0,
  'F': 0.0,
};

export interface GradeScaleResult {
  gradeLetter: string;
  gpa: number;
}

export interface SGPAResult {
  sgpa: number;
  totalCredits: number;
  earnedCredits: number;
}

export interface CGPAResult {
  cgpa: number;
  totalCredits: number;
  earnedCredits: number;
}

export class GradingService {
  /**
   * Standard Higher Education Commission (HEC) / International Grade Conversion Scale
   */
  public static calculateCourseGrade(percentage: number): GradeScaleResult {
    const marks = Math.max(0, Math.min(100, percentage));

    if (marks >= 85) {
      return { gradeLetter: 'A', gpa: 4.0 };
    } else if (marks >= 80) {
      return { gradeLetter: 'A-', gpa: 3.7 };
    } else if (marks >= 75) {
      return { gradeLetter: 'B+', gpa: 3.3 };
    } else if (marks >= 70) {
      return { gradeLetter: 'B', gpa: 3.0 };
    } else if (marks >= 65) {
      return { gradeLetter: 'B-', gpa: 2.7 };
    } else if (marks >= 61) {
      return { gradeLetter: 'C+', gpa: 2.3 };
    } else if (marks >= 58) {
      return { gradeLetter: 'C', gpa: 2.0 };
    } else if (marks >= 55) {
      return { gradeLetter: 'C-', gpa: 1.7 };
    } else if (marks >= 50) {
      return { gradeLetter: 'D', gpa: 1.0 };
    } else {
      return { gradeLetter: 'F', gpa: 0.0 };
    }
  }

  /**
   * Calculates SGPA (Semester Grade Point Average)
   * Formula: Sum(GPA * Course Credit Hours) / Sum(Course Credit Hours)
   */
  public static calculateSGPA(courses: Array<{ gpa: number; creditHours: number }>): SGPAResult {
    if (!courses || courses.length === 0) {
      return { sgpa: 0.0, totalCredits: 0, earnedCredits: 0 };
    }

    let qualityPoints = 0;
    let totalCredits = 0;
    let earnedCredits = 0;

    for (const item of courses) {
      const credits = Number(item.creditHours) || 0;
      const gpa = Number(item.gpa) || 0;

      qualityPoints += gpa * credits;
      totalCredits += credits;
      if (gpa > 0) {
        earnedCredits += credits;
      }
    }

    if (totalCredits === 0) {
      return { sgpa: 0.0, totalCredits: 0, earnedCredits: 0 };
    }

    const rawSGPA = qualityPoints / totalCredits;
    const sgpa = Math.round(rawSGPA * 100) / 100;

    return { sgpa, totalCredits, earnedCredits };
  }

  /**
   * Calculates CGPA (Cumulative Grade Point Average) across all completed semesters
   */
  public static calculateCGPA(allCourses: Array<{ gpa: number; creditHours: number }>): CGPAResult {
    if (!allCourses || allCourses.length === 0) {
      return { cgpa: 0.0, totalCredits: 0, earnedCredits: 0 };
    }

    let totalQualityPoints = 0;
    let totalAttemptedCredits = 0;
    let totalEarnedCredits = 0;

    for (const item of allCourses) {
      const credits = Number(item.creditHours) || 0;
      const gpa = Number(item.gpa) || 0;

      totalQualityPoints += gpa * credits;
      totalAttemptedCredits += credits;
      if (gpa > 0) {
        totalEarnedCredits += credits;
      }
    }

    if (totalAttemptedCredits === 0) {
      return { cgpa: 0.0, totalCredits: 0, earnedCredits: 0 };
    }

    const rawCGPA = totalQualityPoints / totalAttemptedCredits;
    const cgpa = Math.round(rawCGPA * 100) / 100;

    return {
      cgpa,
      totalCredits: totalAttemptedCredits,
      earnedCredits: totalEarnedCredits,
    };
  }

  /**
   * Finalizes course grades: Computes total percentage per student across all course exams,
   * converts to letter grade and GPA, upserts Grade document, and updates Enrollment to COMPLETED.
   */
  public static async finalizeCourseGrades(
    universityId: string,
    courseId: string,
    instructorUserId: string,
    callerRole: string
  ): Promise<{ course: any; finalizedCount: number; grades: any[] }> {
    const course = await Course.findOne({
      _id: new Types.ObjectId(courseId),
      universityId: new Types.ObjectId(universityId),
    }).populate('departmentId', 'name code');

    if (!course) {
      const error: any = new Error('Course not found');
      error.statusCode = 404;
      error.code = 'COURSE_NOT_FOUND';
      throw error;
    }

    if (callerRole !== 'ADMIN') {
      if (!course.assignedTeacherId || course.assignedTeacherId.toString() !== instructorUserId) {
        const error: any = new Error(
          'Access denied. Only the assigned course instructor or administrator can finalize course grades.'
        );
        error.statusCode = 403;
        error.code = 'NOT_COURSE_INSTRUCTOR';
        throw error;
      }
    }

    const exams = await Exam.find({
      courseId: course._id,
      universityId: new Types.ObjectId(universityId),
    });

    if (exams.length === 0) {
      const error: any = new Error(
        `Cannot finalize grades for '${course.code}'. At least one examination must be created.`
      );
      error.statusCode = 400;
      error.code = 'NO_EXAMS_FOUND';
      throw error;
    }

    const totalMaxMarks = exams.reduce((acc, curr) => acc + curr.maxMarks, 0);

    // Fetch enrolled students
    const enrollments = await Enrollment.find({
      courseId: course._id,
      universityId: new Types.ObjectId(universityId),
      status: EnrollmentStatus.ENROLLED,
    });

    if (enrollments.length === 0) {
      const error: any = new Error(`No active student enrollments found for '${course.code}'.`);
      error.statusCode = 400;
      error.code = 'NO_ENROLLED_STUDENTS';
      throw error;
    }

    const finalizedGrades: IGrade[] = [];

    for (const enrollment of enrollments) {
      const studentId = enrollment.studentId;

      // Fetch all marks for this student across exams
      const results = await Result.find({
        courseId: course._id,
        studentId,
        universityId: new Types.ObjectId(universityId),
      });

      const marksSum = results.reduce((sum, r) => sum + r.marksObtained, 0);

      // Percentage calculation rounded to 1 decimal place
      const percentage =
        totalMaxMarks > 0
          ? Math.min(100, Math.round((marksSum / totalMaxMarks) * 100 * 10) / 10)
          : 0;

      const { gradeLetter, gpa } = this.calculateCourseGrade(percentage);

      const gradeDoc = await Grade.findOneAndUpdate(
        {
          studentId,
          courseId: course._id,
        },
        {
          universityId: new Types.ObjectId(universityId),
          semesterId: enrollment.semesterId,
          totalMarks: percentage,
          gradeLetter,
          gpa,
          finalizedBy: new Types.ObjectId(instructorUserId),
          finalizedAt: new Date(),
        },
        {
          upsert: true,
          new: true,
        }
      );

      finalizedGrades.push(gradeDoc);

      // Mark enrollment as COMPLETED
      enrollment.status = EnrollmentStatus.COMPLETED;
      enrollment.completedAt = new Date();
      await enrollment.save();
    }

    return {
      course: course.toJSON(),
      finalizedCount: finalizedGrades.length,
      grades: finalizedGrades,
    };
  }

  private static formatAndScoreCourses(
    coursesInput: Array<{
      courseCode: string;
      courseTitle: string;
      creditHours: number;
      marks?: number | null;
      gradeLetter?: string;
      gradePoints?: number | null;
      isExcludedFromGpa?: boolean;
    }>
  ): {
    formattedCourses: ISemesterCourse[];
    sgpa: number;
    totalCredits: number;
    gpaCredits: number;
    earnedCredits: number;
    qualityPoints: number;
  } {
    let semQualityPoints = 0;
    let semTotalCredits = 0;
    let semGpaCredits = 0;
    let semEarnedCredits = 0;

    const formattedCourses: ISemesterCourse[] = coursesInput.map((c, idx) => {
      const code = (c.courseCode || `COURSE-${idx + 1}`).trim().toUpperCase();
      const title = (c.courseTitle || `Course ${code}`).trim();
      const credits = Math.max(0, Math.min(12, Number(c.creditHours ?? 3)));
      const rawLetter = (c.gradeLetter || '').trim().toUpperCase();
      const hasValidMarks =
        c.marks !== undefined &&
        c.marks !== null &&
        String(c.marks).trim() !== '' &&
        !isNaN(Number(c.marks));
      const hasExplicitGpa =
        c.gradePoints !== undefined &&
        c.gradePoints !== null &&
        String(c.gradePoints).trim() !== '' &&
        !isNaN(Number(c.gradePoints));

      const isExplicitlyUngraded =
        rawLetter === 'PENDING' && !hasValidMarks && (!hasExplicitGpa || Number(c.gradePoints) === 0);

      if (isExplicitlyUngraded || (c.isExcludedFromGpa && !hasValidMarks && rawLetter === 'PENDING')) {
        semTotalCredits += credits;
        return {
          courseCode: code,
          courseTitle: title,
          creditHours: credits,
          marks: undefined,
          gradeLetter: 'PENDING',
          gradePoints: 0,
          qualityPoints: 0,
          isExcludedFromGpa: true,
        };
      }

      let letter = rawLetter;
      let gpa: number;

      // Prioritize explicit decimal gradePoints if provided (e.g., 2.50, 2.40)
      if (hasExplicitGpa) {
        gpa = Math.max(0.0, Math.min(4.0, Math.round(Number(c.gradePoints) * 100) / 100));
      } else if (hasValidMarks) {
        const converted = this.calculateCourseGrade(Number(c.marks));
        letter = letter && letter !== 'PENDING' ? letter : converted.gradeLetter;
        gpa = converted.gpa;
      } else if (letter && GRADE_POINTS_MAP[letter] !== undefined) {
        gpa = GRADE_POINTS_MAP[letter];
      } else {
        gpa = 4.0;
        letter = 'A';
      }

      if (!letter || letter === 'CUSTOM' || letter === 'PENDING') {
        letter =
          gpa >= 4.0
            ? 'A'
            : gpa >= 3.7
              ? 'A-'
              : gpa >= 3.3
                ? 'B+'
                : gpa >= 3.0
                  ? 'B'
                  : gpa >= 2.7
                    ? 'B-'
                    : gpa >= 2.3
                      ? 'C+'
                      : gpa >= 2.0
                        ? 'C'
                        : gpa >= 1.7
                          ? 'C-'
                          : gpa >= 1.0
                            ? 'D'
                            : 'F';
      }

      const qp = Math.round(gpa * credits * 100) / 100;
      semTotalCredits += credits;
      if (credits > 0) {
        semQualityPoints += qp;
        semGpaCredits += credits;
        if (gpa > 0 && letter !== 'F') {
          semEarnedCredits += credits;
        }
      }

      return {
        courseCode: code,
        courseTitle: title,
        creditHours: credits,
        marks: hasValidMarks ? Math.max(0, Math.min(100, Number(c.marks))) : undefined,
        gradeLetter: letter,
        gradePoints: gpa,
        qualityPoints: qp,
        isExcludedFromGpa: credits === 0,
      };
    });

    const rawSgpa = semGpaCredits > 0 ? semQualityPoints / semGpaCredits : 0.0;
    const sgpa = Math.round(rawSgpa * 100) / 100;

    return {
      formattedCourses,
      sgpa,
      totalCredits: semTotalCredits,
      gpaCredits: semGpaCredits,
      earnedCredits: semEarnedCredits,
      qualityPoints: Math.round(semQualityPoints * 100) / 100,
    };
  }

  /**
   * Saves or updates a student semester record, re-evaluating course grades, SGPA, and cumulative stats.
   */
  public static async saveStudentSemester(
    universityId: string,
    studentId: string,
    payload: {
      semesterId?: string;
      semesterName: string;
      semesterNumber?: number;
      academicYear?: string;
      programId?: string;
      schemeSemesterNumber?: number;
      autoImportScheme?: boolean;
      courses: Array<{
        courseCode: string;
        courseTitle: string;
        creditHours: number;
        marks?: number | null;
        gradeLetter?: string;
        gradePoints?: number | null;
      }>;
    }
  ): Promise<any> {
    if (!payload.semesterName || !payload.semesterName.trim()) {
      const error: any = new Error('Semester name or number is required.');
      error.statusCode = 400;
      error.code = 'INVALID_SEMESTER_NAME';
      throw error;
    }

    if (!payload.courses || !Array.isArray(payload.courses)) {
      const error: any = new Error('Courses array is required.');
      error.statusCode = 400;
      error.code = 'INVALID_COURSES_PAYLOAD';
      throw error;
    }

    // Determine semester number from payload or name (e.g. "Semester No 2" -> 2)
    let semNum = payload.semesterNumber;
    if (!semNum) {
      const match = payload.semesterName.match(/\d+/);
      semNum = match ? parseInt(match[0], 10) : 1;
    }

    let resolvedProgramId: Types.ObjectId | undefined;
    let resolvedProgramName: string | undefined;
    let sourceCourses = [...payload.courses];

    if (payload.programId && Types.ObjectId.isValid(payload.programId)) {
      const programDoc = await AcademicProgram.findOne({
        _id: new Types.ObjectId(payload.programId),
        universityId: new Types.ObjectId(universityId),
      }).lean();

      if (programDoc) {
        resolvedProgramId = programDoc._id;
        resolvedProgramName = programDoc.name;

        if (payload.autoImportScheme && sourceCourses.length === 0) {
          const targetSemNum = payload.schemeSemesterNumber || semNum || 1;
          const schemeCourses = await SchemeCourse.find({
            universityId: new Types.ObjectId(universityId),
            programId: programDoc._id,
            semesterNumber: targetSemNum,
          })
            .sort({ createdAt: 1, courseCode: 1 })
            .lean();

          sourceCourses = schemeCourses.map((sc) => ({
            courseCode: sc.courseCode,
            courseTitle: sc.courseTitle,
            creditHours: sc.creditHours,
            gradeLetter: 'PENDING',
            gradePoints: 0,
            isExcludedFromGpa: true,
          }));
        }
      }
    }

    const {
      formattedCourses,
      sgpa,
      totalCredits: semTotalCredits,
      earnedCredits: semEarnedCredits,
      qualityPoints: semQualityPoints,
    } = this.formatAndScoreCourses(sourceCourses);

    let recordDoc;
    const baseUpdate: Record<string, unknown> = {
      semesterName: payload.semesterName.trim(),
      semesterNumber: semNum,
      academicYear: payload.academicYear || '',
      courses: formattedCourses,
      sgpa,
      totalCredits: semTotalCredits,
      semesterCredits: semTotalCredits,
      earnedCredits: semEarnedCredits,
      qualityPoints: semQualityPoints,
      ...(resolvedProgramId ? { programId: resolvedProgramId, programName: resolvedProgramName } : {}),
    };

    if (payload.semesterId && Types.ObjectId.isValid(payload.semesterId)) {
      recordDoc = await StudentSemesterRecord.findOneAndUpdate(
        {
          _id: new Types.ObjectId(payload.semesterId),
          studentId: new Types.ObjectId(studentId),
          universityId: new Types.ObjectId(universityId),
        },
        baseUpdate,
        { new: true, upsert: true }
      );
    } else {
      recordDoc = await StudentSemesterRecord.findOneAndUpdate(
        {
          studentId: new Types.ObjectId(studentId),
          universityId: new Types.ObjectId(universityId),
          semesterName: payload.semesterName.trim(),
        },
        {
          studentId: new Types.ObjectId(studentId),
          universityId: new Types.ObjectId(universityId),
          ...baseUpdate,
        },
        { new: true, upsert: true }
      );
    }

    // Return the updated full transcript
    const updatedTranscript = await this.getStudentTranscript(universityId, studentId);
    return {
      savedRecord: recordDoc,
      importedCount: payload.autoImportScheme ? formattedCourses.length : 0,
      transcript: updatedTranscript,
      ...updatedTranscript,
    };
  }

  /**
   * Imports subjects from an AcademicProgram's Scheme of Studies into an existing semester record.
   */
  public static async importSchemeIntoSemester(
    universityId: string,
    studentId: string,
    semesterId: string,
    payload: {
      programId: string;
      semesterNumber?: number;
    }
  ): Promise<any> {
    if (!Types.ObjectId.isValid(semesterId)) {
      const error: any = new Error('Invalid semester ID.');
      error.statusCode = 400;
      error.code = 'INVALID_SEMESTER_ID';
      throw error;
    }

    if (!payload.programId || !Types.ObjectId.isValid(payload.programId)) {
      const error: any = new Error('Please select a valid Academic Program.');
      error.statusCode = 400;
      error.code = 'INVALID_PROGRAM_ID';
      throw error;
    }

    const uniObjId = new Types.ObjectId(universityId);
    const existing = await StudentSemesterRecord.findOne({
      _id: new Types.ObjectId(semesterId),
      studentId: new Types.ObjectId(studentId),
      universityId: uniObjId,
    });

    if (!existing) {
      const error: any = new Error('Semester record not found.');
      error.statusCode = 404;
      error.code = 'SEMESTER_NOT_FOUND';
      throw error;
    }

    const programDoc = await AcademicProgram.findOne({
      _id: new Types.ObjectId(payload.programId),
      universityId: uniObjId,
    }).lean();

    if (!programDoc) {
      const error: any = new Error('Selected academic program not found.');
      error.statusCode = 404;
      error.code = 'PROGRAM_NOT_FOUND';
      throw error;
    }

    const targetSemNumber = Number(payload.semesterNumber) || existing.semesterNumber || 1;
    const schemeCourses = await SchemeCourse.find({
      universityId: uniObjId,
      programId: programDoc._id,
      semesterNumber: targetSemNumber,
    })
      .sort({ createdAt: 1, courseCode: 1 })
      .lean();

    if (schemeCourses.length === 0) {
      const error: any = new Error(
        `No courses found in Scheme of Studies for "${programDoc.name}" (Semester ${targetSemNumber}).`
      );
      error.statusCode = 404;
      error.code = 'NO_SCHEME_COURSES_FOUND';
      throw error;
    }

    const existingCodes = new Set(
      (existing.courses || []).map((c) => (c.courseCode || '').trim().toUpperCase())
    );

    const newCoursesInput: Array<{
      courseCode: string;
      courseTitle: string;
      creditHours: number;
      gradeLetter?: string;
      gradePoints?: number;
      isExcludedFromGpa?: boolean;
    }> = [];
    let skippedCount = 0;

    for (const sc of schemeCourses) {
      const normCode = (sc.courseCode || '').trim().toUpperCase();
      if (normCode && existingCodes.has(normCode)) {
        skippedCount += 1;
        continue;
      }
      if (normCode) existingCodes.add(normCode);
      newCoursesInput.push({
        courseCode: normCode || sc.courseCode,
        courseTitle: sc.courseTitle,
        creditHours: sc.creditHours,
        gradeLetter: 'PENDING',
        gradePoints: 0,
        isExcludedFromGpa: true,
      });
    }

    const existingInputs = (existing.courses || []).map((c) => ({
      courseCode: c.courseCode,
      courseTitle: c.courseTitle,
      creditHours: c.creditHours,
      marks: c.marks,
      gradeLetter: c.gradeLetter,
      gradePoints: c.gradePoints,
      isExcludedFromGpa: c.isExcludedFromGpa,
    }));

    const { formattedCourses, sgpa, totalCredits, earnedCredits, qualityPoints } =
      this.formatAndScoreCourses([...existingInputs, ...newCoursesInput]);

    existing.courses = formattedCourses;
    existing.sgpa = sgpa;
    existing.totalCredits = totalCredits;
    existing.semesterCredits = totalCredits;
    existing.earnedCredits = earnedCredits;
    existing.qualityPoints = qualityPoints;
    existing.programId = programDoc._id;
    existing.programName = programDoc.name;
    await existing.save();

    const updatedTranscript = await this.getStudentTranscript(universityId, studentId);
    return {
      savedRecord: existing,
      importedCount: newCoursesInput.length,
      skippedCount,
      transcript: updatedTranscript,
      ...updatedTranscript,
    };
  }

  /**
   * Bulk updates marks/grades for multiple courses in a semester and recalculates SGPA & CGPA.
   */
  public static async bulkUpdateSemesterGrades(
    universityId: string,
    studentId: string,
    semesterId: string,
    payload: {
      courses: Array<{
        courseCode: string;
        courseTitle: string;
        creditHours: number;
        marks?: number | null;
        gradeLetter?: string;
        gradePoints?: number | null;
        isExcludedFromGpa?: boolean;
      }>;
    }
  ): Promise<any> {
    if (!Types.ObjectId.isValid(semesterId)) {
      const error: any = new Error('Invalid semester ID.');
      error.statusCode = 400;
      error.code = 'INVALID_SEMESTER_ID';
      throw error;
    }

    if (!payload.courses || !Array.isArray(payload.courses)) {
      const error: any = new Error('Courses array is required.');
      error.statusCode = 400;
      error.code = 'INVALID_COURSES_PAYLOAD';
      throw error;
    }

    const existing = await StudentSemesterRecord.findOne({
      _id: new Types.ObjectId(semesterId),
      studentId: new Types.ObjectId(studentId),
      universityId: new Types.ObjectId(universityId),
    });

    if (!existing) {
      const error: any = new Error('Semester record not found.');
      error.statusCode = 404;
      error.code = 'SEMESTER_NOT_FOUND';
      throw error;
    }

    const { formattedCourses, sgpa, totalCredits, earnedCredits, qualityPoints } =
      this.formatAndScoreCourses(payload.courses);

    existing.courses = formattedCourses;
    existing.sgpa = sgpa;
    existing.totalCredits = totalCredits;
    existing.semesterCredits = totalCredits;
    existing.earnedCredits = earnedCredits;
    existing.qualityPoints = qualityPoints;
    await existing.save();

    const updatedTranscript = await this.getStudentTranscript(universityId, studentId);
    return {
      savedRecord: existing,
      transcript: updatedTranscript,
      ...updatedTranscript,
    };
  }

  /**
   * Updates semester metadata (name, semester number, academic year) without overwriting courses.
   */
  public static async updateSemesterMetadata(
    universityId: string,
    studentId: string,
    semesterId: string,
    payload: {
      semesterName?: string;
      semesterNumber?: number;
      academicYear?: string;
    }
  ): Promise<any> {
    if (!Types.ObjectId.isValid(semesterId)) {
      const error: any = new Error('Invalid semester ID.');
      error.statusCode = 400;
      error.code = 'INVALID_SEMESTER_ID';
      throw error;
    }

    const existing = await StudentSemesterRecord.findOne({
      _id: new Types.ObjectId(semesterId),
      studentId: new Types.ObjectId(studentId),
      universityId: new Types.ObjectId(universityId),
    });

    if (!existing) {
      const error: any = new Error('Semester record not found.');
      error.statusCode = 404;
      error.code = 'SEMESTER_NOT_FOUND';
      throw error;
    }

    if (payload.semesterName !== undefined && payload.semesterName.trim()) {
      existing.semesterName = payload.semesterName.trim();
    }
    if (payload.semesterNumber !== undefined && !isNaN(Number(payload.semesterNumber))) {
      existing.semesterNumber = Number(payload.semesterNumber);
    }
    if (payload.academicYear !== undefined) {
      existing.academicYear = payload.academicYear.trim();
    }

    await existing.save();
    const updatedTranscript = await this.getStudentTranscript(universityId, studentId);
    return {
      savedRecord: existing,
      transcript: updatedTranscript,
      ...updatedTranscript,
    };
  }

  /**
   * Deletes a student semester record and recalculates cumulative transcript.
   */
  public static async deleteStudentSemester(
    universityId: string,
    studentId: string,
    semesterId: string
  ): Promise<any> {
    if (Types.ObjectId.isValid(semesterId)) {
      await StudentSemesterRecord.findOneAndDelete({
        _id: new Types.ObjectId(semesterId),
        studentId: new Types.ObjectId(studentId),
        universityId: new Types.ObjectId(universityId),
      });
    } else {
      await StudentSemesterRecord.findOneAndDelete({
        semesterName: semesterId,
        studentId: new Types.ObjectId(studentId),
        universityId: new Types.ObjectId(universityId),
      });
    }

    return await this.getStudentTranscript(universityId, studentId);
  }

  /**
   * Generates student academic transcript with semester-by-semester breakdown and cumulative CGPA.
   */
  public static async getStudentTranscript(
    universityId: string,
    studentId: string
  ): Promise<any> {
    const studentUser = await User.findById(studentId).select(
      'firstName lastName email identifier role universityId programName departmentName'
    );
    const universityDoc = await University.findById(universityId).select('name code domain');

    // 1. Fetch saved semester records
    const savedRecords = await StudentSemesterRecord.find({
      studentId: new Types.ObjectId(studentId),
      universityId: new Types.ObjectId(universityId),
    }).sort({ semesterNumber: 1, createdAt: 1 });

    // 2. Fetch official examination grades
    const grades = await Grade.find({
      studentId: new Types.ObjectId(studentId),
      universityId: new Types.ObjectId(universityId),
    })
      .populate({
        path: 'courseId',
        select: 'title code creditHours departmentId programId',
        populate: [
          { path: 'departmentId', select: 'name code' },
          { path: 'programId', select: 'name code' },
        ],
      })
      .populate('semesterId', 'name academicYear semesterNumber status startDate endDate')
      .sort({ createdAt: 1 });

    // Infer student's program and department from user profile or enrolled/graded courses
    let programInfo = studentUser?.programName || 'Bachelor of Science in Computer Science (BSCS)';
    let departmentInfo = studentUser?.departmentName || 'Department of Computer Science';
    for (const g of grades) {
      const course = g.courseId as any;
      if (course?.programId?.name) {
        programInfo = `${course.programId.name}${course.programId.code ? ` (${course.programId.code})` : ''}`.trim();
      }
      if (course?.departmentId?.name) {
        departmentInfo = course.departmentId.name;
      }
      if (programInfo && departmentInfo) break;
    }

    const semesterMap = new Map<string, any>();
    const allCoursesForCGPA: Array<{ gpa: number; creditHours: number; gradeLetter: string }> = [];

    // First process saved semester records
    for (const rec of savedRecords) {
      const recCourses = (rec.courses || []).map((c: any) => ({
        id: c._id?.toString(),
        gradeId: c._id?.toString(),
        courseId: c._id?.toString(),
        code: c.courseCode,
        courseCode: c.courseCode,
        title: c.courseTitle,
        courseTitle: c.courseTitle,
        creditHours: c.creditHours,
        totalMarks: c.marks,
        marks: c.marks,
        gradeLetter: c.gradeLetter,
        gpa: c.gradePoints,
        gradePoints: c.gradePoints,
        qualityPoints: c.qualityPoints ?? Math.round(c.gradePoints * c.creditHours * 100) / 100,
        isExcludedFromGpa: Boolean(c.isExcludedFromGpa || c.gradeLetter === 'PENDING'),
      }));

      for (const c of recCourses) {
        if (!c.isExcludedFromGpa && c.gradeLetter !== 'PENDING' && c.creditHours > 0) {
          allCoursesForCGPA.push({
            gpa: c.gpa,
            creditHours: c.creditHours,
            gradeLetter: c.gradeLetter,
          });
        }
      }

      const semKey = rec.semesterName.toLowerCase().trim();
      semesterMap.set(semKey, {
        id: rec._id.toString(),
        _id: rec._id.toString(),
        semesterId: rec._id.toString(),
        semesterName: rec.semesterName,
        semesterNumber: rec.semesterNumber || 1,
        academicYear: rec.academicYear || '',
        programId: rec.programId ? rec.programId.toString() : undefined,
        programName: rec.programName || undefined,
        courses: recCourses,
        sgpa: rec.sgpa,
        totalCredits: rec.totalCredits || rec.semesterCredits,
        semesterCredits: rec.semesterCredits || rec.totalCredits,
        earnedCredits: rec.earnedCredits,
        qualityPoints: rec.qualityPoints,
        isCustom: true,
      });
    }

    // Process official examination grades (if any), grouping into semesters not already present
    for (const g of grades) {
      const sem = g.semesterId as any;
      const course = g.courseId as any;
      const semName = sem?.name
        ? `${sem.name} ${sem.academicYear || ''}`.trim()
        : `Semester ${sem?.semesterNumber || 1}`;
      const semKey = semName.toLowerCase().trim();

      if (!semesterMap.has(semKey)) {
        const creditHours = course?.creditHours || 3;
        const courseItem = {
          gradeId: g._id,
          courseId: course?._id,
          code: course?.code || 'N/A',
          courseCode: course?.code || 'N/A',
          title: course?.title || 'Unknown Course',
          courseTitle: course?.title || 'Unknown Course',
          creditHours,
          totalMarks: g.totalMarks,
          marks: g.totalMarks,
          gradeLetter: g.gradeLetter,
          gpa: g.gpa,
          gradePoints: g.gpa,
          qualityPoints: Math.round(g.gpa * creditHours * 100) / 100,
          finalizedAt: g.finalizedAt,
        };

        allCoursesForCGPA.push({
          gpa: g.gpa,
          creditHours,
          gradeLetter: g.gradeLetter,
        });

        // Initialize semester in map
        semesterMap.set(semKey, {
          semester: sem,
          semesterName: semName,
          semesterNumber: sem?.semesterNumber || 1,
          courses: [courseItem],
          sgpa: 0,
          totalCredits: 0,
          semesterCredits: 0,
          earnedCredits: 0,
        });
      }
    }

    // Recalculate SGPA for any non-saved semester records that came from Grade
    const rawSemesters = Array.from(semesterMap.values()).map((entry) => {
      if (entry.sgpa > 0 || (entry.courses && entry.courses.length > 0 && entry.isCustom)) {
        return entry;
      }

      const courseStats = entry.courses.map((c: any) => ({
        gpa: c.gpa,
        creditHours: c.creditHours,
      }));

      const sgpaResult = this.calculateSGPA(courseStats);

      return {
        ...entry,
        sgpa: sgpaResult.sgpa,
        totalCredits: sgpaResult.totalCredits,
        semesterCredits: sgpaResult.totalCredits,
        earnedCredits: sgpaResult.earnedCredits,
      };
    });

    // Chronological order: Semester 1 -> Semester 2 -> Semester 3 -> Semester 4
    rawSemesters.sort((a, b) => {
      const numA = Number(a.semesterNumber) || 0;
      const numB = Number(b.semesterNumber) || 0;
      if (numA !== numB) return numA - numB;

      const nameA = a.semesterName || '';
      const nameB = b.semesterName || '';
      return nameA.localeCompare(nameB);
    });

    // Calculate Cumulative CGPA across ALL courses
    let totalQualityPoints = 0;
    let totalAttemptedCredits = 0;
    let totalEarnedCredits = 0;

    for (const item of allCoursesForCGPA) {
      const credits = Number(item.creditHours) || 0;
      const gpa = Number(item.gpa) || 0;
      const letter = item.gradeLetter?.toUpperCase();

      totalQualityPoints += gpa * credits;
      totalAttemptedCredits += credits;
      if (gpa > 0 && letter !== 'F') {
        totalEarnedCredits += credits;
      }
    }

    const overallCgpa = totalAttemptedCredits > 0
      ? Math.round((totalQualityPoints / totalAttemptedCredits) * 100) / 100
      : 0.0;

    const studentInfo = {
      id: studentUser?._id?.toString() || studentId,
      name: studentUser ? `${studentUser.firstName} ${studentUser.lastName}`.trim() : 'Student Scholar',
      firstName: studentUser?.firstName || 'Student',
      lastName: studentUser?.lastName || 'Scholar',
      email: studentUser?.email || '',
      rollNumber: studentUser?.identifier || 'N/A',
      identifier: studentUser?.identifier || 'N/A',
      program: programInfo,
      department: departmentInfo,
      universityName: universityDoc?.name || 'Riphah International University',
      universityCode: universityDoc?.code || 'RIU',
      creditsRequired: 130,
      creditsEarned: totalEarnedCredits,
      remainingCredits: Math.max(0, 130 - totalEarnedCredits),
    };

    // Determine Academic Standing
    let academicStanding = 'Good Standing';
    if (totalAttemptedCredits > 0) {
      if (overallCgpa >= 3.5) {
        academicStanding = "Dean's Honor List";
      } else if (overallCgpa >= 3.0) {
        academicStanding = 'Good Standing';
      } else if (overallCgpa >= 2.0) {
        academicStanding = 'Satisfactory Standing';
      } else {
        academicStanding = 'Academic Warning / Probation';
      }
    }

    return {
      student: studentInfo,
      overallCgpa,
      cgpa: overallCgpa, // backward compatibility
      totalEarnedCredits,
      totalCreditsEarned: totalEarnedCredits, // backward compatibility
      totalCreditsAttempted: totalAttemptedCredits,
      totalCoursesCompleted: allCoursesForCGPA.length,
      creditsRequired: 130,
      remainingCredits: Math.max(0, 130 - totalEarnedCredits),
      academicStanding,
      semesters: rawSemesters,
      generatedAt: new Date(),
    };
  }
}
