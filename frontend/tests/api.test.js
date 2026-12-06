/**
 * Unit tests for the API client.
 *
 * These stub `globalThis.fetch` so they need neither a server nor a network.
 * They assert the parts of `api.js` that are easy to get wrong: which fields are
 * sent, how errors are translated, and how a network failure is reported.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  listStudents,
  createStudent,
  updateStudent,
  deleteStudent,
  ApiError,
} from '../src/data/api.js';

/** Replace fetch for one test and restore it afterwards. */
function withFetch(implementation, run) {
  const original = globalThis.fetch;
  globalThis.fetch = implementation;
  return Promise.resolve(run()).finally(() => {
    globalThis.fetch = original;
  });
}

/** Build a Response-like object. */
function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

const RECORD = {
  name: 'Aarti Sharma',
  rollNumber: '24SCSE1010001',
  email: 'aarti.sharma@example.com',
  course: 'B.Tech Computer Science',
  semester: 3,
  phone: '9876543210',
};

test('listStudents unwraps the data array', async () => {
  await withFetch(
    async () => jsonResponse({ success: true, count: 1, data: [RECORD] }),
    async () => {
      const students = await listStudents();
      assert.equal(students.length, 1);
      assert.equal(students[0].name, 'Aarti Sharma');
    }
  );
});

test('createStudent POSTs only the six editable fields', async () => {
  let captured;
  await withFetch(
    async (url, options) => {
      captured = { url, options };
      return jsonResponse({ success: true, data: { id: 7, ...RECORD } }, 201);
    },
    async () => {
      // A record that came from the API carries timestamps; they must not be
      // sent back, because the server rejects unknown fields.
      const created = await createStudent({
        ...RECORD,
        id: 99,
        createdAt: '2026-12-06 10:00:00',
        updatedAt: '2026-12-06 10:00:00',
      });
      assert.equal(created.id, 7);
    }
  );

  const body = JSON.parse(captured.options.body);
  assert.deepEqual(Object.keys(body).sort(), [
    'course',
    'email',
    'name',
    'phone',
    'rollNumber',
    'semester',
  ]);
  assert.equal(captured.options.method, 'POST');
  assert.ok(captured.url.endsWith('/api/students'));
});

test('createStudent turns a missing phone into an empty string', async () => {
  let body;
  await withFetch(
    async (url, options) => {
      body = JSON.parse(options.body);
      return jsonResponse({ success: true, data: { id: 1, ...RECORD } }, 201);
    },
    async () => {
      await createStudent({ ...RECORD, phone: undefined });
    }
  );

  assert.equal(body.phone, '');
});

test('updateStudent sends a PUT to the id URL', async () => {
  let captured;
  await withFetch(
    async (url, options) => {
      captured = { url, options };
      return jsonResponse({ success: true, data: { id: 5, ...RECORD } });
    },
    async () => {
      await updateStudent(5, RECORD);
    }
  );

  assert.equal(captured.options.method, 'PUT');
  assert.ok(captured.url.endsWith('/api/students/5'));
});

test('deleteStudent sends a DELETE', async () => {
  let captured;
  await withFetch(
    async (url, options) => {
      captured = { url, options };
      return jsonResponse({ success: true, data: { id: 5 } });
    },
    async () => {
      await deleteStudent(5);
    }
  );

  assert.equal(captured.options.method, 'DELETE');
  assert.ok(captured.url.endsWith('/api/students/5'));
});

test('a 409 response becomes an ApiError carrying the field details', async () => {
  await withFetch(
    async () =>
      jsonResponse(
        {
          success: false,
          error: {
            code: 'CONFLICT',
            message: 'Roll number 24SCSE1010001 is already registered.',
            details: { rollNumber: 'Roll number 24SCSE1010001 is already registered.' },
          },
        },
        409
      ),
    async () => {
      await assert.rejects(
        () => createStudent(RECORD),
        (error) => {
          assert.ok(error instanceof ApiError);
          assert.equal(error.status, 409);
          assert.equal(error.code, 'CONFLICT');
          assert.equal(error.isConflict, true);
          assert.ok(error.details.rollNumber, 'expected per-field details');
          return true;
        }
      );
    }
  );
});

test('a 400 response is marked as a validation error', async () => {
  await withFetch(
    async () =>
      jsonResponse(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Some fields need attention.',
            details: { email: 'Enter a valid email, e.g. name@example.com.' },
          },
        },
        400
      ),
    async () => {
      await assert.rejects(
        () => createStudent(RECORD),
        (error) => {
          assert.equal(error.isValidation, true);
          assert.ok(error.details.email);
          return true;
        }
      );
    }
  );
});

test('a connection failure becomes a friendly network ApiError', async () => {
  await withFetch(
    async () => {
      throw new TypeError('Failed to fetch');
    },
    async () => {
      await assert.rejects(
        () => listStudents(),
        (error) => {
          assert.ok(error instanceof ApiError);
          assert.equal(error.status, 0);
          assert.equal(error.isNetworkError, true);
          assert.match(error.message, /Could not reach the server/);
          return true;
        }
      );
    }
  );
});

test('a non-JSON error body does not leak a parse error', async () => {
  await withFetch(
    async () => ({
      ok: false,
      status: 502,
      json: async () => {
        throw new SyntaxError('Unexpected token <');
      },
    }),
    async () => {
      await assert.rejects(
        () => listStudents(),
        (error) => {
          assert.ok(error instanceof ApiError);
          assert.equal(error.code, 'BAD_RESPONSE');
          return true;
        }
      );
    }
  );
});
