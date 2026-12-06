/**
 * Unit tests for the validator.
 *
 * These need no database: `validate` and `normalise` are pure functions. They
 * run on every `npm test`, so a rule regression is caught even without MySQL.
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  normalise,
  validate,
  unknownFields,
  COURSES,
} = require('../../src/validators/studentValidator');

/** A complete, valid payload to start each case from. */
function validBody(overrides = {}) {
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

test('a complete record validates with no errors', () => {
  assert.deepEqual(validate(normalise(validBody())), {});
});

test('phone is optional and an empty string is accepted', () => {
  assert.deepEqual(validate(normalise(validBody({ phone: '' }))), {});
});

test('phone may be omitted entirely', () => {
  const body = validBody();
  delete body.phone;
  assert.deepEqual(validate(normalise(body)), {});
});

test('every required field reports its own message when missing', () => {
  const errors = validate(normalise({}));
  assert.deepEqual(Object.keys(errors).sort(), [
    'course',
    'email',
    'name',
    'rollNumber',
    'semester',
  ]);
});

test('surrounding whitespace is trimmed before validation', () => {
  const record = normalise(validBody({ name: '  Aarti Sharma  ', rollNumber: ' 24SCSE1 ' }));
  assert.equal(record.name, 'Aarti Sharma');
  assert.equal(record.rollNumber, '24SCSE1');
  assert.deepEqual(validate(record), {});
});

test('a one-character name is rejected', () => {
  const errors = validate(normalise(validBody({ name: 'A' })));
  assert.match(errors.name, /at least 2 characters/);
});

test('an 81-character name is rejected', () => {
  const errors = validate(normalise(validBody({ name: 'a'.repeat(81) })));
  assert.match(errors.name, /80 characters or fewer/);
});

test('an 80-character name is accepted', () => {
  assert.deepEqual(validate(normalise(validBody({ name: 'a'.repeat(80) }))), {});
});

test('a roll number with invalid characters is rejected', () => {
  for (const rollNumber of ['24 SCSE1', '24_SCSE1', 'roll#1', 'ab']) {
    const errors = validate(normalise(validBody({ rollNumber })));
    assert.ok(errors.rollNumber, `expected ${rollNumber} to be rejected`);
  }
});

test('a roll number of 3 to 20 characters is accepted', () => {
  for (const rollNumber of ['abc', 'A'.repeat(20), '24-SCSE-101']) {
    const errors = validate(normalise(validBody({ rollNumber })));
    assert.equal(errors.rollNumber, undefined, `expected ${rollNumber} to be accepted`);
  }
});

test('malformed emails are rejected', () => {
  for (const email of ['plain', 'a@b', 'a b@c.com', '@example.com', 'a@@b.com']) {
    const errors = validate(normalise(validBody({ email })));
    assert.ok(errors.email, `expected ${email} to be rejected`);
  }
});

test('a well-formed email is accepted', () => {
  const errors = validate(normalise(validBody({ email: 'first.last+tag@sub.example.co.in' })));
  assert.equal(errors.email, undefined);
});

test('a course outside the allowed list is rejected', () => {
  const errors = validate(normalise(validBody({ course: 'B.Tech Astrology' })));
  assert.match(errors.course, /must be one of/);
});

test('every allowed course is accepted', () => {
  for (const course of COURSES) {
    assert.deepEqual(validate(normalise(validBody({ course }))), {}, `course ${course}`);
  }
});

test('semester outside 1-8 is rejected', () => {
  for (const semester of [0, 9, -1, 100]) {
    const errors = validate(normalise(validBody({ semester })));
    assert.match(errors.semester, /between 1 and 8/, `semester ${semester}`);
  }
});

test('semester 1 and 8 are both accepted', () => {
  for (const semester of [1, 8]) {
    assert.deepEqual(validate(normalise(validBody({ semester }))), {}, `semester ${semester}`);
  }
});

test('a numeric string semester is coerced to a number', () => {
  const record = normalise(validBody({ semester: '4' }));
  assert.equal(record.semester, 4);
  assert.equal(typeof record.semester, 'number');
});

test('a blank semester reports "please enter" rather than out of range', () => {
  // Regression: Number('') is 0, which used to produce a range error instead.
  const errors = validate(normalise(validBody({ semester: '' })));
  assert.match(errors.semester, /Please enter a semester/);
});

test('a fractional semester is rejected', () => {
  const errors = validate(normalise(validBody({ semester: 3.5 })));
  assert.match(errors.semester, /whole number/);
});

test('a non-numeric semester is rejected', () => {
  const errors = validate(normalise(validBody({ semester: 'third' })));
  assert.ok(errors.semester);
});

test('a malformed phone is rejected but a formatted one is accepted', () => {
  assert.ok(validate(normalise(validBody({ phone: '12' }))).phone);
  assert.equal(validate(normalise(validBody({ phone: '+91 98765-43210' }))).phone, undefined);
});

test('a numeric roll number from a JSON client is coerced to a string', () => {
  const record = normalise(validBody({ rollNumber: 123456 }));
  assert.equal(record.rollNumber, '123456');
  assert.deepEqual(validate(record), {});
});

test('unknown fields are reported', () => {
  assert.deepEqual(unknownFields(validBody({ nickname: 'Aarti' })), ['nickname']);
});

test('the known fields plus id are not reported as unknown', () => {
  assert.deepEqual(unknownFields({ ...validBody(), id: 1 }), []);
});
