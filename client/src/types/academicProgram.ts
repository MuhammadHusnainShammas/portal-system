export type AcademicProgramLevel = 'UNDERGRADUATE' | 'POSTGRADUATE';
export type AcademicProgramStatus = 'ACTIVE' | 'UPCOMING';

export interface IAcademicProgram {
  id: string;
  _id?: string;
  universityId?: string;
  name: string;
  code?: string;
  level: AcademicProgramLevel;
  faculty: string;
  totalSemesters: number;
  status: AcademicProgramStatus;
  description?: string;
  totalSubjects?: number;
  totalCreditHours?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ISchemeCourse {
  id: string;
  _id?: string;
  programId: string;
  semesterNumber: number;
  courseCode: string;
  courseTitle: string;
  creditHours: number;
  isCore?: boolean;
  isThesisAlt?: boolean;
}

export interface ISemesterScheme {
  semesterNumber: number;
  totalCreditHours: number;
  courses: ISchemeCourse[];
}

export interface IProgramSchemeResponse {
  program: IAcademicProgram;
  semesters: ISemesterScheme[];
  overallCreditHours: number;
  totalSubjects: number;
}

export interface CreateAcademicProgramPayload {
  name: string;
  code?: string;
  level: AcademicProgramLevel;
  faculty: string;
  totalSemesters: number;
  status: AcademicProgramStatus;
}

export type UpdateAcademicProgramPayload = Partial<CreateAcademicProgramPayload>;

export interface CreateSchemeCoursePayload {
  semesterNumber: number;
  courseCode: string;
  courseTitle: string;
  creditHours: number;
  isCore?: boolean;
  isThesisAlt?: boolean;
}

export type UpdateSchemeCoursePayload = Partial<CreateSchemeCoursePayload>;
