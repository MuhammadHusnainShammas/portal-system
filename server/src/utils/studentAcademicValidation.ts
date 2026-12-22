import { Types } from 'mongoose';
import { User } from '../models/User.js';
import { Department } from '../models/Department.js';
import { Program } from '../models/Program.js';
import { UserRole } from '../constants/roles.js';

export const ROLL_NO_REGEX = /^(\d{4})-([A-Za-z]{2,10})-(\d{5})$/;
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
      message:
        'Roll number is required and must follow YYYY-DEPT-NNNNN format (e.g., 2022-CS-27194).',
    };
  }

  const match = trimmed.match(ROLL_NO_REGEX);
  if (!match) {
    return {
      ok: false,
      statusCode: 400,
      message: 'Roll number must follow YYYY-DEPT-NNNNN format (e.g., 2022-CS-27194).',
    };
  }

  const normalizedRoll = `${match[1]}-${match[2].toUpperCase()}-${match[3]}`;
  const fiveDigitSuffix = match[3];

  const duplicateRollUser = await User.findOne({
    _id: { $ne: new Types.ObjectId(targetUserId) },
    universityId: new Types.ObjectId(universityId),
    role: UserRole.STUDENT,
    identifier: { $regex: new RegExp(`-${fiveDigitSuffix}$`, 'i') },
  })
    .select('_id')
    .lean();

  if (duplicateRollUser) {
    return {
      ok: false,
      statusCode: 409,
      message: `The 5-digit roll number ${fiveDigitSuffix} is already assigned to another student.`,
    };
  }

  return { ok: true, value: normalizedRoll };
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
