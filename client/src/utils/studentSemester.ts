import { User } from '../types/auth.js';

/**
 * Parses numeric (e.g. 7) or string semester values (e.g. "7", "7th", "Semester 7")
 * into an integer semester number (1..16).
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

  const embeddedAfterLabel = trimmed.match(
    /\b(?:semester|sem)\s*[-:#]?\s*(\d{1,2})(?:st|nd|rd|th)?\b/i
  );
  if (embeddedAfterLabel) {
    const n = parseInt(embeddedAfterLabel[1], 10);
    return n >= 1 && n <= 16 ? n : null;
  }

  const embeddedBeforeLabel = trimmed.match(
    /\b(\d{1,2})(?:st|nd|rd|th)?\s*(?:semester|sem)\b/i
  );
  if (embeddedBeforeLabel) {
    const n = parseInt(embeddedBeforeLabel[1], 10);
    return n >= 1 && n <= 16 ? n : null;
  }

  return null;
};

/**
 * Resolves a student's current numeric semester from user auth/profile data.
 */
export const getStudentSemesterNumber = (user?: Partial<User> | null): number | null => {
  if (!user || user.status === 'GRADUATED') return null;

  if (typeof user.currentSemester === 'number' && Number.isInteger(user.currentSemester)) {
    return user.currentSemester;
  }

  return parseSemesterNumber(user.semesterLabel);
};

export const isStudentSemester7 = (user?: Partial<User> | null): boolean =>
  getStudentSemesterNumber(user) === 7;
