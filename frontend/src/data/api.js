/**
 * The one place that talks to the REST API.
 *
 * Every component goes through these functions instead of calling `fetch`
 * directly, so there is exactly one place to change a URL, add a header or
 * translate an error.
 *
 * Design decisions worth knowing:
 *
 * - **No localStorage fallback.** If the API is unreachable the app reports it
 *   and stops. Silently falling back to browser storage would let a user "save"
 *   records that never reach the database, and then vanish on another machine.
 * - **Server errors are translated, not swallowed.** The API returns
 *   `{ error: { code, message, details } }`; this module turns that into an
 *   `ApiError` carrying `status`, `code` and per-field `details` so the form can
 *   show messages next to the right inputs.
 * - **The base URL comes from the environment**, not from a hard-coded string.
 */

/**
 * Base URL of the API.
 *
 * `import.meta.env` only exists inside Vite's build/dev pipeline. The optional
 * chaining keeps this module importable by Node's test runner, which has no
 * `import.meta.env` — without it, the unit tests could not load this file.
 */
const BASE_URL = (
  import.meta.env?.VITE_API_BASE_URL || 'http://localhost:3000'
).replace(/\/+$/, '');

/**
 * Request timeout.
 *
 * Generous on purpose. Free Node hosts (Render, Railway) put idle services to
 * sleep, and a cold start can take 30–60 seconds. A 10-second timeout would
 * show "could not reach the server" to every first visitor of the day, which
 * is exactly the wrong first impression. 60s covers a cold start while still
 * failing eventually if the backend is genuinely down.
 */
const TIMEOUT_MS = 60_000;

/**
 * An error from the API (or from failing to reach it).
 *
 * `details` is the per-field map from a 400 response, shaped exactly like the
 * client-side validation errors, so both can go straight into the same form
 * error state.
 */
export class ApiError extends Error {
  constructor(message, { status = 0, code = 'NETWORK_ERROR', details = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /** True when the server could not be reached at all. */
  get isNetworkError() {
    return this.status === 0;
  }

  /** True when a duplicate roll number or email caused the failure. */
  get isConflict() {
    return this.status === 409;
  }

  /** True when the server rejected the payload's contents. */
  get isValidation() {
    return this.status === 400 && Boolean(this.details);
  }
}

/**
 * Perform one request and normalise the result.
 *
 * @param {string} path    e.g. '/api/students'
 * @param {object} options fetch options
 * @returns {Promise<any>} the parsed `data` field
 */
async function request(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      ...options,
    });
  } catch (error) {
    // A timeout aborts with AbortError; anything else is a connection failure.
    const message =
      error.name === 'AbortError'
        ? `The server did not respond within ${TIMEOUT_MS / 1000} seconds.`
        : 'Could not reach the server. Check that the API is running.';
    throw new ApiError(message, { status: 0, code: 'NETWORK_ERROR' });
  } finally {
    clearTimeout(timeout);
  }

  // 204 has no body; nothing here returns it, but be safe.
  if (response.status === 204) return null;

  let body = null;
  try {
    body = await response.json();
  } catch {
    // A non-JSON body means the request did not reach our Express app at all
    // (a proxy error page, for example).
    throw new ApiError('The server returned an unexpected response.', {
      status: response.status,
      code: 'BAD_RESPONSE',
    });
  }

  if (!response.ok) {
    const error = body?.error ?? {};
    throw new ApiError(error.message || 'The request failed.', {
      status: response.status,
      code: error.code || 'REQUEST_FAILED',
      details: error.details ?? null,
    });
  }

  return body?.data ?? body;
}

/* ------------------------------------------------------------------ reads */

/** All students, newest first. */
export function listStudents() {
  return request('/api/students');
}

/**
 * Search by name, roll number or email.
 *
 * The API supports server-side search. The app still filters locally for instant
 * feedback while typing, so this is available for callers that want the database
 * to do the work.
 */
export function searchStudents(term) {
  return request(`/api/students?search=${encodeURIComponent(term)}`);
}

/** One student by id. */
export function getStudent(id) {
  return request(`/api/students/${encodeURIComponent(id)}`);
}

/* ----------------------------------------------------------------- writes */

/**
 * Create a student.
 *
 * Only the six editable fields are sent. `id`, `createdAt` and `updatedAt` are
 * owned by the server; sending them would be rejected as unknown fields.
 */
export function createStudent(student) {
  return request('/api/students', {
    method: 'POST',
    body: JSON.stringify(toPayload(student)),
  });
}

/** Update a student. PUT replaces the whole record, so all six fields are sent. */
export function updateStudent(id, student) {
  return request(`/api/students/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(toPayload(student)),
  });
}

/** Delete a student. */
export function deleteStudent(id) {
  return request(`/api/students/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/** Health check, used to show a clear "API offline" banner. */
export function checkHealth() {
  return request('/api/health');
}

/**
 * Reduce a record to exactly the fields the API accepts.
 *
 * Without this, a record loaded from the API (which has `createdAt`,
 * `updatedAt`) would be sent straight back and rejected as an unknown field.
 */
function toPayload(student) {
  return {
    name: student.name,
    rollNumber: student.rollNumber,
    email: student.email,
    course: student.course,
    semester: student.semester,
    phone: student.phone ?? '',
  };
}

export { BASE_URL };
