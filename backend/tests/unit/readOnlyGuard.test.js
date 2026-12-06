/**
 * Tests for read-only mode.
 *
 * The public deployment runs with READ_ONLY=true so visitors cannot modify the
 * sample data. These tests prove that the guard blocks every write method,
 * leaves reads working, and never reaches the database.
 *
 * The middleware is unit tested directly (no server, no database) so the
 * guarantee holds even on a machine without MySQL.
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const readOnlyGuard = require('../../src/middleware/readOnlyGuard');

/** Minimal request/response doubles. */
function fakeRes() {
  const res = {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

function call(guard, method) {
  const req = { method };
  const res = fakeRes();
  let nextCalled = false;
  guard(req, res, () => {
    nextCalled = true;
  });
  return { res, nextCalled };
}

test('read-only OFF lets every method through', () => {
  const guard = readOnlyGuard(false);
  for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
    const { nextCalled } = call(guard, method);
    assert.equal(nextCalled, true, `${method} should pass through`);
  }
});

test('read-only ON allows reads', () => {
  const guard = readOnlyGuard(true);
  for (const method of ['GET', 'HEAD']) {
    const { nextCalled } = call(guard, method);
    assert.equal(nextCalled, true, `${method} should still work`);
  }
});

test('read-only ON allows CORS preflight so the browser sees the real error', () => {
  // If OPTIONS were blocked, the browser would report a network failure and the
  // 403 explanation would never be visible to the user.
  const guard = readOnlyGuard(true);
  const { nextCalled } = call(guard, 'OPTIONS');
  assert.equal(nextCalled, true);
});

test('read-only ON blocks POST, PUT, PATCH and DELETE with 403', () => {
  const guard = readOnlyGuard(true);
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    const { res, nextCalled } = call(guard, method);
    assert.equal(nextCalled, false, `${method} must not reach the route`);
    assert.equal(res.statusCode, 403);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'READ_ONLY');
  }
});

test('the refusal message explains that the full version runs locally', () => {
  const guard = readOnlyGuard(true);
  const { res } = call(guard, 'DELETE');
  assert.match(res.body.error.message, /read-only demo/i);
  assert.match(res.body.error.message, /runs locally/i);
});
