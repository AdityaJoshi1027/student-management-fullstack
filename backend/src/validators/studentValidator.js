/**
 * Server-side validation for a student record.
 *
 * These rules deliberately mirror the Week 2 browser rules in
 * `src/data/model.js`, including the messages where the wording still makes
 * sense, so the UI does not have to translate between two dialects of error.
 *
 * The server copy exists because client-side validation is only a convenience:
 * anyone can POST directly to the API. The server is the authority.
 */

/** Courses offered in this demo. Must match the Week 2 course list exactly. */
const COURSES = [
  'B.Tech Computer Science',
  'B.Tech Information Technology',
  'B.Tech Electronics',
  'BCA',
  'MCA',
  'B.Sc Computer Science',
];

const MIN_SEMESTER = 1;
const MAX_SEMESTER = 8;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ROLL_PATTERN = /^[A-Za-z0-9-]{3,20}$/;
const PHONE_PATTERN = /^\+?[\d\s-]{10,18}$/;

/** The editable fields, in the order they are documented and returned. */
const FIELDS = ['name', 'rollNumber', 'email', 'course', 'semester', 'phone'];

/**
 * Trim strings and coerce semester to a number.
 *
 * `Number('')` is `0`, which would turn a blank semester into an out-of-range
 * error. Blank stays blank so the "required" message is the one the user sees.
 */
function normalise(body) {
  const record = {};
  for (const field of FIELDS) {
    const raw = body?.[field];
    if (field === 'semester') {
      if (raw === '' || raw === null || raw === undefined) {
        record.semester = '';
      } else {
        const asNumber = Number(raw);
        record.semester = Number.isFinite(asNumber) ? asNumber : raw;
      }
    } else if (typeof raw === 'string') {
      record[field] = raw.trim();
    } else if (raw === null || raw === undefined) {
      record[field] = '';
    } else {
      // A number where a string is expected (e.g. rollNumber: 123) is coerced
      // rather than rejected: JSON clients often send numbers for roll numbers.
      record[field] = String(raw).trim();
    }
  }
  return record;
}

/**
 * Validate one normalised record.
 *
 * Duplicate roll number and email are *not* checked here — that needs a
 * database round trip and belongs in the model layer, so this function stays
 * pure and unit-testable.
 *
 * @returns {Object<string, string>} field -> message. Empty object means valid.
 */
function validate(record) {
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
  } else if (!ROLL_PATTERN.test(record.rollNumber)) {
    errors.rollNumber = 'Use 3\u201320 letters, numbers or dashes.';
  }

  if (!record.email) {
    errors.email = 'Please enter an email address.';
  } else if (!EMAIL_PATTERN.test(record.email)) {
    errors.email = 'Enter a valid email, e.g. name@example.com.';
  }

  if (!record.course) {
    errors.course = 'Please choose a course.';
  } else if (!COURSES.includes(record.course)) {
    errors.course = `Course must be one of: ${COURSES.join(', ')}.`;
  }

  if (record.semester === '' || record.semester === null) {
    errors.semester = 'Please enter a semester.';
  } else if (!Number.isInteger(record.semester)) {
    errors.semester = 'Semester must be a whole number.';
  } else if (record.semester < MIN_SEMESTER || record.semester > MAX_SEMESTER) {
    errors.semester = `Semester must be between ${MIN_SEMESTER} and ${MAX_SEMESTER}.`;
  }

  if (record.phone && !PHONE_PATTERN.test(record.phone)) {
    errors.phone = 'Enter 10\u201315 digits, optionally with +, spaces or dashes.';
  }

  return errors;
}

/** True when the body contains only fields this API understands. */
function unknownFields(body) {
  const known = new Set([...FIELDS, 'id']);
  return Object.keys(body ?? {}).filter((key) => !known.has(key));
}

module.exports = {
  COURSES,
  MIN_SEMESTER,
  MAX_SEMESTER,
  FIELDS,
  normalise,
  validate,
  unknownFields,
};
