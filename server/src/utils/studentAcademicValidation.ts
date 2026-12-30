import { Types } from 'mongoose';
import { User } from '../models/User.js';
import { Department } from '../models/Department.js';
import { Program } from '../models/Program.js';
import { Enrollment } from '../models/Enrollment.js';
import { AcademicSemester } from '../models/AcademicSemester.js';
import { StudentSemesterRecord } from '../models/StudentSemesterRecord.js';
import { AccountStatus, UserRole } from '../constants/roles.js';

export const ROLL_NO_REGEX = /^\d{5}$/;
export const STANDARD_DEGREE_OPTIONS = ['Bachelors', 'Masters', 'MPhil', 'PhD', 'Associate'];

export const validateAndNormalizeRollNo = async (
  rawRollNo: unknown,
  targetUserId: Types.ObjectId | string,
  universityId: Types.ObjectId | string
): Promise<{ ok: true; value: string } | { ok: false; statusCode: number; message: string }> => {
  const trimmed = typeof rawRollNo === 'string' ? rawRollNo.trim() : '';
  if (!trimmed) {
    return {
      ok: false,
      statusCode: 400,
      message: 'Roll number is required and must be exactly 5 digits (e.g., 27194).',
    };
  }

  if (!ROLL_NO_REGEX.test(trimmed)) {
    return {
      ok: false,
      statusCode: 400,
      message: 'Roll number must be exactly 5 digits (e.g., 27194).',
    };
  }

  const duplicateRollUser = await User.findOne({
    _id: { $ne: new Types.ObjectId(targetUserId) },
    universityId: new Types.ObjectId(universityId),
    role: UserRole.STUDENT,
    identifier: { $regex: new RegExp(`(^|-)${trimmed}$`) },
  })
    .select('_id')
    .lean();

  if (duplicateRollUser) {
    return {
      ok: false,
      statusCode: 409,
      message: `The 5-digit roll number ${trimmed} is already assigned to another student.`,
    };
  }

  return { ok: true, value: trimmed };
};

export const validateStudentDepartment = async (
  rawDept: unknown,
  universityId: Types.ObjectId | string,
  existingDeptName?: string
): Promise<{ ok: true; value: string } | { ok: false; message: string }> => {
  const trimmed = typeof rawDept === 'string' ? rawDept.trim() : '';
  if (!trimmed) {
    return { ok: true, value: '' };
  }

  const activeDepts = await Department.find({
    universityId: new Types.ObjectId(universityId),
    isActive: true,
  })
    .select('name')
    .lean();

  if (
    activeDepts.length > 0 &&
    trimmed !== existingDeptName &&
    !activeDepts.some((d) => d.name === trimmed)
  ) {
    return {
      ok: false,
      message: 'Selected department does not match an active department.',
    };
  }

  return { ok: true, value: trimmed.slice(0, 120) };
};

export const validateStudentProgram = async (
  rawProg: unknown,
  universityId: Types.ObjectId | string
): Promise<{ ok: true; value: string } | { ok: false; message: string }> => {
  const trimmed = typeof rawProg === 'string' ? rawProg.trim() : '';
  if (!trimmed) {
    return { ok: true, value: '' };
  }

  if (STANDARD_DEGREE_OPTIONS.includes(trimmed)) {
    return { ok: true, value: trimmed };
  }

  const matchingProg = await Program.findOne({
    universityId: new Types.ObjectId(universityId),
    name: trimmed,
    isActive: true,
  })
    .select('name')
    .lean();

  if (!matchingProg) {
    return {
      ok: false,
      message: 'Please select a valid degree / program option.',
    };
  }

  return { ok: true, value: matchingProg.name };
};

export const validateSemesterLabel = (
  rawSemester: unknown
): { ok: true; value: string } | { ok: false; message: string } => {
  const raw =
    typeof rawSemester === 'number'
      ? String(rawSemester)
      : typeof rawSemester === 'string'
        ? rawSemester.trim()
        : '';

  if (!raw) {
    return { ok: true, value: '' };
  }

  const numMatch = raw.match(/^(?:Semester\s*)?(\d{1,2})$/i);
  if (!numMatch) {
    return {
      ok: false,
      message: 'Current semester must be a valid number between 1 and 12.',
    };
  }

  const semNum = parseInt(numMatch[1], 10);
  if (semNum < 1 || semNum > 12) {
    return {
      ok: false,
      message: 'Current semester must be between 1 and 12.',
    };
  }

  return { ok: true, value: `Semester ${semNum}` };
};

/**
 * Parses numeric (e.g. 7) or string semester labels (e.g. "7", "7th", "Semester 7", "7th Semester")
 * into an integer semester number (1..16). Returns null for unnumbered terms like "Fall 2026" or "Graduated".
 */
export const parseSemesterNumber = (value: unknown): number | null => {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value >= 1 && value <= 16 ? value : null;
  }

  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || /graduat|alumni/i.test(trimmed)) return null;

  const standaloneOrLabelMatch = trimmed.match(
    /^(?:sem(?:ester)?\s*[-:#]?\s*)?(\d{1,2})(?:st|nd|rd|th)?(?:\s*sem(?:ester)?)?$/i
  );
  if (standaloneOrLabelMatch) {
    const n = parseInt(standaloneOrLabelMatch[1], 10);
    return n >= 1 && n <= 16 ? n : null;
  }

  const embeddedAfterLabel = trimmed.match(/\b(?:semester|sem)\s*[-:#]?\s*(\d{1,2})(?:st|nd|rd|th)?\b/i);
  if (embeddedAfterLabel) {
    const n = parseInt(embeddedAfterLabel[1], 10);
    return n >= 1 && n <= 16 ? n : null;
  }

  const embeddedBeforeLabel = trimmed.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s*(?:semester|sem)\b/i);
  if (embeddedBeforeLabel) {
    const n = parseInt(embeddedBeforeLabel[1], 10);
    return n >= 1 && n <= 16 ? n : null;
  }

  return null;
};

/**
 * Resolves a student's current numeric semester from:
 * 1) User profile fields (currentSemester / semester / semesterLabel),
 * 2) Latest course Enrollment's AcademicSemester (semesterNumber or name),
 * 3) University's active AcademicSemester (semesterNumber or name),
 * 4) Latest StudentSemesterRecord fallback (semesterNumber or semesterName).
 */
export const resolveStudentCurrentSemesterNumber = async (
  studentUserId: Types.ObjectId | string,
  universityId: Types.ObjectId | string,
  preloadedUser?: {
    status?: string;
    semesterLabel?: string;
    currentSemester?: unknown;
    semester?: unknown;
  } | null
): Promise<number | null> => {
  const userDoc =
    preloadedUser ??
    (await User.findById(studentUserId)
      .select('status semesterLabel')
      .lean());

  if (!userDoc || userDoc.status === AccountStatus.GRADUATED) {
    return null;
  }

  const explicitCandidates = [
    (userDoc as any).currentSemester,
    (userDoc as any).semester,
    userDoc.semesterLabel,
  ];
  for (const candidate of explicitCandidates) {
    if (typeof candidate === 'string' && /graduat|alumni/i.test(candidate)) {
      return null;
    }
    const parsed = parseSemesterNumber(candidate);
    if (parsed !== null) {
      return parsed;
    }
  }

  const studentObjId = new Types.ObjectId(studentUserId);
  const uniObjId = new Types.ObjectId(universityId);

  const [latestEnrollment, activeAcademicSemester, latestSemRecord] = await Promise.all([
    Enrollment.findOne({ studentId: studentObjId, universityId: uniObjId })
      .sort({ createdAt: -1 })
      .populate('semesterId', 'name semesterNumber')
      .lean(),
    AcademicSemester.findOne({ universityId: uniObjId, isActive: true })
      .select('name semesterNumber')
      .lean(),
    StudentSemesterRecord.findOne({ studentId: studentObjId, universityId: uniObjId })
      .sort({ semesterNumber: -1, createdAt: -1 })
      .select('semesterNumber semesterName')
      .lean(),
  ]);

  const enrolledSem: any = latestEnrollment?.semesterId;
  const fromEnrollment =
    parseSemesterNumber(enrolledSem?.semesterNumber) ?? parseSemesterNumber(enrolledSem?.name);
  if (fromEnrollment !== null) {
    return fromEnrollment;
  }

  const fromActiveSem =
    parseSemesterNumber(activeAcademicSemester?.semesterNumber) ??
    parseSemesterNumber(activeAcademicSemester?.name);
  if (fromActiveSem !== null) {
    return fromActiveSem;
  }

  const fromRecord =
    parseSemesterNumber(latestSemRecord?.semesterNumber) ??
    parseSemesterNumber(latestSemRecord?.semesterName);
  if (fromRecord !== null) {
    return fromRecord;
  }

  return null;
};
