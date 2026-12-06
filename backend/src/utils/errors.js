/**
 * Small error types so controllers can `throw` and let one middleware decide
 * the HTTP status. Every message here is safe to show a client — no SQL text,
 * no stack traces, no credentials.
 */

class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    if (details) this.details = details;
  }
}

/** 400 — the request body failed validation. */
function validationError(fieldErrors) {
  return new AppError(
    400,
    'VALIDATION_ERROR',
    'Some fields need attention.',
    fieldErrors
  );
}

/** 404 — no student with that id. */
function notFound(id) {
  return new AppError(404, 'NOT_FOUND', `No student found with id ${id}.`);
}

/** 409 — roll number or email already in use. */
function conflict(field, value) {
  const label = field === 'rollNumber' ? 'Roll number' : 'Email';
  return new AppError(409, 'CONFLICT', `${label} ${value} is already registered.`, {
    [field]: `${label} ${value} is already registered.`,
  });
}

module.exports = { AppError, validationError, notFound, conflict };
