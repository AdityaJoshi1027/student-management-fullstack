/**
 * Shared student data model.
 *
 * This file is the single source of truth for the shape of a student record and
 * for the rules that decide whether a record is valid. Week 3 (the REST API) and
 * Week 4 (the integrated app) reuse these exact field names so records can move
 * between the browser and the database without translation:
 *
 *   id, name, rollNumber, email, course, semester, phone
 *
 * Keep this file free of React imports so it can be unit tested on its own.
 */

/** Courses offered in this demo. Free text is intentionally avoided. */
export const COURSES = [
  'B.Tech Computer Science',
  'B.Tech Information Technology',
  'B.Tech Electronics',
  'BCA',
  'MCA',
  'B.Sc Computer Science',
];

/** Semester bounds. A semester outside this range is a data-entry mistake. */
export const MIN_SEMESTER = 1;
export const MAX_SEMESTER = 8;

/**
 * The fields shown in the registration form, in display order.
 * `required` drives both the label asterisk and the validation pass.
 */
export const FIELDS = [
  { name: 'name', label: 'Full name', type: 'text', required: true, placeholder: 'e.g. Aarti Sharma' },
  { name: 'rollNumber', label: 'Roll number', type: 'text', required: true, placeholder: 'e.g. 24SCSE1010001' },
  { name: 'email', label: 'Email address', type: 'email', required: true, placeholder: 'e.g. aarti.sharma@example.com' },
  { name: 'course', label: 'Course', type: 'select', required: true, options: COURSES },
  { name: 'semester', label: 'Semester', type: 'number', required: true, min: MIN_SEMESTER, max: MAX_SEMESTER, placeholder: '1 – 8' },
  { name: 'phone', label: 'Phone number', type: 'tel', required: false, placeholder: 'e.g. 9876543210' },
];

/**
 * Create a blank record. Used for the "add student" form and to reset it after
 * a successful save.
 */
export function emptyStudent() {
  return { name: '', rollNumber: '', email: '', course: '', semester: '', phone: '' };
}

/**
 * Trim every string field and coerce semester to a number.
 *
 * Trimming here rather than inside each validator means `"  Aarti "` and
 * `"Aarti"` compare equal for the duplicate-roll-number check, which is what a
 * user expects. Semester is stored as a number so the table can sort correctly.
 */
export function normaliseStudent(record) {
  const trimmed = {};
  for (const field of FIELDS) {
    const raw = record[field.name];
    trimmed[field.name] = typeof raw === 'string' ? raw.trim() : raw ?? '';
  }
  // Number('') is 0, which would silently turn a blank semester into semester 0
  // and produce a confusing "out of range" error. Only coerce when there is
  // actually something to coerce.
  if (trimmed.semester !== '') {
    const semesterNumber = Number(trimmed.semester);
    trimmed.semester = Number.isFinite(semesterNumber) ? semesterNumber : trimmed.semester;
  }
  return trimmed;
}

/** Pragmatic email check: one @, a dot in the domain, no spaces. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Phone is optional; when present accept 10–15 digits, optionally +, spaces or dashes. */
const PHONE_PATTERN = /^\+?[\d\s-]{10,18}$/;

/**
 * Validate one normalised record.
 *
 * @param {object} record    Normalised record (see normaliseStudent).
 * @param {Array}  existing  All other records, for the duplicate roll-number rule.
 * @param {string} editingId Id of the record being edited, so it does not
 *                           conflict with itself.
 * @returns {object} Map of field name -> error message. Empty object means valid.
 */
export function validateStudent(record, existing = [], editingId = null) {
  const errors = {};

  if (!record.name) {
    errors.name = 'Please enter the student\u2019s full name.';
  } else if (record.name.length < 2) {
    errors.name = 'Name must be at least 2 characters.';
  } else if (record.name.length > 80) {
    errors.name = 'Name must be 80 characters or fewer.';
  }

  if (!record.rollNumber) {
    errors.rollNumber = 'Please enter a roll number.';
  } else if (!/^[A-Za-z0-9-]{3,20}$/.test(record.rollNumber)) {
    errors.rollNumber = 'Use 3–20 letters, numbers or dashes.';
  } else {
    // Roll numbers are unique regardless of letter case: 24scse1 == 24SCSE1.
    const duplicate = existing.find(
      (other) =>
        other.id !== editingId &&
        String(other.rollNumber).toLowerCase() === String(record.rollNumber).toLowerCase()
    );
    if (duplicate) {
      errors.rollNumber = `Roll number ${record.rollNumber} is already registered.`;
    }
  }

  if (!record.email) {
    errors.email = 'Please enter an email address.';
  } else if (!EMAIL_PATTERN.test(record.email)) {
    errors.email = 'Enter a valid email, e.g. name@example.com.';
  } else {
    const duplicateEmail = existing.find(
      (other) =>
        other.id !== editingId &&
        String(other.email).toLowerCase() === String(record.email).toLowerCase()
    );
    if (duplicateEmail) {
      errors.email = `Email ${record.email} is already registered.`;
    }
  }

  if (!record.course) {
    errors.course = 'Please choose a course.';
  }

  if (record.semester === '' || record.semester === null) {
    errors.semester = 'Please enter a semester.';
  } else if (!Number.isInteger(record.semester)) {
    errors.semester = 'Semester must be a whole number.';
  } else if (record.semester < MIN_SEMESTER || record.semester > MAX_SEMESTER) {
    errors.semester = `Semester must be between ${MIN_SEMESTER} and ${MAX_SEMESTER}.`;
  }

  if (record.phone && !PHONE_PATTERN.test(record.phone)) {
    errors.phone = 'Enter 10–15 digits, optionally with +, spaces or dashes.';
  }

  return errors;
}

/**
 * Build a new record with a stable id.
 *
 * `crypto.randomUUID` exists in every browser released since 2021 and in Node 19+.
 * The fallback keeps the app working on older browsers and in non-secure contexts
 * where `crypto.randomUUID` is unavailable.
 */
export function createStudentId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'stu-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}
