/**
 * End-to-end API tests against a real MySQL database.
 *
 * Each test drives the Express app through supertest — the same HTTP surface
 * Postman uses — so the route, controller, validator, model and SQL are all
 * exercised together.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const request = require('supertest');

require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const {
  setupDatabase,
  clearStudents,
  teardownDatabase,
  useTestDatabase,
} = require('./helpers');

let app;
let dbReady = false;
let skipReason = '';

/** A valid payload; individual tests override single fields. */
function payload(overrides = {}) {
  return {
    name: 'Aarti Sharma',
    rollNumber: '24SCSE1010001',
    email: 'aarti.sharma@example.com',
    course: 'B.Tech Computer Science',
    semester: 3,
    phone: '9876543210',
    ...overrides,
  };
}

test.before(async () => {
  useTestDatabase();
  const setup = await setupDatabase();
  if (!setup.available) {
    skipReason = `MySQL unavailable: ${setup.reason}`;
    return;
  }
  dbReady = true;
  // Required after DB_NAME is set so the pool points at the test database.
  app = require('../../src/app');
});

test.after(async () => {
  if (dbReady) {
    const { closePool } = require('../../src/config/db');
    await closePool();
    await teardownDatabase();
  }
});

test.beforeEach(async (t) => {
  if (!dbReady) return t.skip(skipReason);
  await clearStudents();
});

// ---------------------------------------------------------------- health

test('GET /api/health reports the database is connected', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  const res = await request(app).get('/api/health');

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.database, 'connected');
  assert.equal(res.body.students, 0);
});

// ------------------------------------------------------------------ list

test('GET /api/students returns an empty list when there are no records', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  const res = await request(app).get('/api/students');

  assert.equal(res.status, 200);
  assert.deepEqual(res.body.data, []);
  assert.equal(res.body.count, 0);
});

// ---------------------------------------------------------------- create

test('POST /api/students creates a student and returns 201 with camelCase fields', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  const res = await request(app).post('/api/students').send(payload());

  assert.equal(res.status, 201);
  assert.equal(res.body.success, true);
  assert.equal(typeof res.body.data.id, 'number');
  assert.equal(res.body.data.name, 'Aarti Sharma');
  assert.equal(res.body.data.rollNumber, '24SCSE1010001');
  assert.equal(res.body.data.email, 'aarti.sharma@example.com');
  assert.equal(res.body.data.course, 'B.Tech Computer Science');
  assert.equal(res.body.data.semester, 3);
  assert.equal(res.body.data.phone, '9876543210');
  assert.ok(res.body.data.createdAt, 'expected a createdAt timestamp');
});

test('POST /api/students with no phone stores it as an empty string', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  const res = await request(app)
    .post('/api/students')
    .send(payload({ phone: '' }));

  assert.equal(res.status, 201);
  assert.equal(res.body.data.phone, '');
});

test('POST /api/students rejects a missing required field with 400', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  const body = payload();
  delete body.name;

  const res = await request(app).post('/api/students').send(body);

  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  assert.ok(res.body.error.details.name);
});

test('POST /api/students rejects a malformed email with 400', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  const res = await request(app)
    .post('/api/students')
    .send(payload({ email: 'not-an-email' }));

  assert.equal(res.status, 400);
  assert.ok(res.body.error.details.email);
});

test('POST /api/students rejects a semester outside 1-8 with 400', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  const res = await request(app)
    .post('/api/students')
    .send(payload({ semester: 9 }));

  assert.equal(res.status, 400);
  assert.match(res.body.error.details.semester, /between 1 and 8/);
});

test('POST /api/students rejects a blank semester with a "please enter" message', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  const res = await request(app)
    .post('/api/students')
    .send(payload({ semester: '' }));

  assert.equal(res.status, 400);
  assert.match(res.body.error.details.semester, /Please enter a semester/);
});

test('POST /api/students rejects an unknown field with 400', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  const res = await request(app)
    .post('/api/students')
    .send(payload({ nickname: 'Aarti' }));

  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'UNKNOWN_FIELD');
});

test('POST /api/students rejects a duplicate roll number with 409', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  await request(app).post('/api/students').send(payload());

  const res = await request(app)
    .post('/api/students')
    .send(payload({ email: 'different@example.com' }));

  assert.equal(res.status, 409);
  assert.equal(res.body.error.code, 'CONFLICT');
  assert.match(res.body.error.message, /Roll number/);
});

test('duplicate roll numbers are detected case-insensitively', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  await request(app).post('/api/students').send(payload({ rollNumber: '24SCSE1' }));

  const res = await request(app)
    .post('/api/students')
    .send(payload({ rollNumber: '24scse1', email: 'other@example.com' }));

  assert.equal(res.status, 409);
});

test('a duplicate email is rejected with 409', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  await request(app).post('/api/students').send(payload());

  const res = await request(app)
    .post('/api/students')
    .send(payload({ rollNumber: '24SCSE1019999' }));

  assert.equal(res.status, 409);
  assert.match(res.body.error.message, /Email/);
});

test('POST /api/students rejects a malformed JSON body with 400', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  const res = await request(app)
    .post('/api/students')
    .set('Content-Type', 'application/json')
    .send('{"name": ');

  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'INVALID_JSON');
});

// -------------------------------------------------------------- retrieve

test('GET /api/students/:id returns one student', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  const created = await request(app).post('/api/students').send(payload());

  const res = await request(app).get(`/api/students/${created.body.data.id}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.data.id, created.body.data.id);
  assert.equal(res.body.data.name, 'Aarti Sharma');
});

test('GET /api/students/:id returns 404 for a nonexistent id', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  const res = await request(app).get('/api/students/999999');

  assert.equal(res.status, 404);
  assert.equal(res.body.error.code, 'NOT_FOUND');
});

test('GET /api/students/:id returns 404 for a non-numeric id', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  const res = await request(app).get('/api/students/not-an-id');

  assert.equal(res.status, 404);
});

// ---------------------------------------------------------------- search

test('GET /api/students?search= filters by name', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  await request(app).post('/api/students').send(payload({ name: 'Aarti Sharma', rollNumber: 'R001', email: 'a@example.com' }));
  await request(app).post('/api/students').send(payload({ name: 'Rohan Mehta', rollNumber: 'R002', email: 'r@example.com' }));

  const res = await request(app).get('/api/students?search=rohan');

  assert.equal(res.status, 200);
  assert.equal(res.body.count, 1);
  assert.equal(res.body.data[0].name, 'Rohan Mehta');
});

test('GET /api/students?search= filters by roll number and email', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  await request(app).post('/api/students').send(payload({ name: 'Aarti Sharma', rollNumber: 'ABC123', email: 'aarti@example.com' }));
  await request(app).post('/api/students').send(payload({ name: 'Rohan Mehta', rollNumber: 'XYZ789', email: 'rohan@test.org' }));

  const byRoll = await request(app).get('/api/students?search=xyz');
  assert.equal(byRoll.body.count, 1);
  assert.equal(byRoll.body.data[0].name, 'Rohan Mehta');

  const byEmail = await request(app).get('/api/students?search=test.org');
  assert.equal(byEmail.body.count, 1);
});

test('search with no matches returns an empty array, not a 404', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  await request(app).post('/api/students').send(payload());

  const res = await request(app).get('/api/students?search=zzzzzz');

  assert.equal(res.status, 200);
  assert.equal(res.body.count, 0);
  assert.deepEqual(res.body.data, []);
});

test('a search term containing SQL metacharacters is treated as text', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  await request(app).post('/api/students').send(payload());

  const res = await request(app).get("/api/students?search=' OR 1=1 --");

  // The important assertion: it does not return the whole table.
  assert.equal(res.status, 200);
  assert.equal(res.body.count, 0);
});

// ---------------------------------------------------------------- update

test('PUT /api/students/:id updates the record and returns it', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  const created = await request(app).post('/api/students').send(payload());
  const id = created.body.data.id;

  const res = await request(app)
    .put(`/api/students/${id}`)
    .send(payload({ name: 'Aarti S. Sharma', semester: 5 }));

  assert.equal(res.status, 200);
  assert.equal(res.body.data.name, 'Aarti S. Sharma');
  assert.equal(res.body.data.semester, 5);
  assert.equal(res.body.data.id, id);
});

test('PUT keeps the same record and does not conflict with itself', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  const created = await request(app).post('/api/students').send(payload());
  const id = created.body.data.id;

  // Same roll number and email, only the name changes: must not 409.
  const res = await request(app)
    .put(`/api/students/${id}`)
    .send(payload({ name: 'Renamed Student' }));

  assert.equal(res.status, 200);
  assert.equal(res.body.data.rollNumber, '24SCSE1010001');
});

test('PUT rejects a roll number already used by another student with 409', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  const first = await request(app).post('/api/students').send(payload({ rollNumber: 'R001', email: 'one@example.com' }));
  await request(app).post('/api/students').send(payload({ rollNumber: 'R002', email: 'two@example.com' }));

  const res = await request(app)
    .put(`/api/students/${first.body.data.id}`)
    .send(payload({ rollNumber: 'R002', email: 'one@example.com' }));

  assert.equal(res.status, 409);
});

test('PUT on a nonexistent id returns 404', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  const res = await request(app).put('/api/students/999999').send(payload());

  assert.equal(res.status, 404);
});

test('PUT with an invalid body returns 400 and leaves the record unchanged', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  const created = await request(app).post('/api/students').send(payload());
  const id = created.body.data.id;

  const res = await request(app)
    .put(`/api/students/${id}`)
    .send(payload({ email: 'broken' }));

  assert.equal(res.status, 400);

  const after = await request(app).get(`/api/students/${id}`);
  assert.equal(after.body.data.email, 'aarti.sharma@example.com');
});

// ---------------------------------------------------------------- delete

test('DELETE /api/students/:id removes the record', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  const created = await request(app).post('/api/students').send(payload());
  const id = created.body.data.id;

  const res = await request(app).delete(`/api/students/${id}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.data.id, id);

  const after = await request(app).get(`/api/students/${id}`);
  assert.equal(after.status, 404);

  const list = await request(app).get('/api/students');
  assert.equal(list.body.count, 0);
});

test('DELETE on a nonexistent id returns 404', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  const res = await request(app).delete('/api/students/999999');

  assert.equal(res.status, 404);
});

// ------------------------------------------------------- routing / config

test('an unknown route returns a JSON 404', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  const res = await request(app).get('/api/nope');

  assert.equal(res.status, 404);
  assert.equal(res.body.error.code, 'ROUTE_NOT_FOUND');
});

test('a disallowed browser origin is refused', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  const res = await request(app)
    .get('/api/students')
    .set('Origin', 'http://evil.example.com');

  assert.equal(res.status, 403);
  assert.equal(res.body.error.code, 'ORIGIN_NOT_ALLOWED');
});

test('an allowed browser origin receives CORS headers', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  const res = await request(app)
    .get('/api/students')
    .set('Origin', 'http://localhost:5173');

  assert.equal(res.status, 200);
  assert.equal(res.headers['access-control-allow-origin'], 'http://localhost:5173');
});

test('a record persists across a fresh query (survives a restart in effect)', async (t) => {
  if (!dbReady) return t.skip(skipReason);

  const created = await request(app).post('/api/students').send(payload());
  const { closePool } = require('../../src/config/db');

  // Close and reopen the pool: new connections, same database.
  await closePool();

  const res = await request(app).get(`/api/students/${created.body.data.id}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.data.name, 'Aarti Sharma');
});
