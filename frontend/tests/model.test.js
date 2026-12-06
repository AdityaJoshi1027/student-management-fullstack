/**
 * Unit tests for the shared student model.
 *
 * Run with:  npm test
 *
 * These use Node's built-in test runner (node:test) so the project needs no test
 * framework dependency. The model module is plain JavaScript with no React
 * imports, which is exactly why it is testable this way.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyStudent,
  normaliseStudent,
  validateStudent,
  createStudentId,
  MIN_SEMESTER,
  MAX_SEMESTER,
} from '../src/data/model.js';

/** A record that passes every rule, used as the baseline for mutations. */
function validRecord(overrides = {}) {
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

test('emptyStudent returns all fields blank', () => {
  const blank = emptyStudent();
  assert.deepEqual(blank, {
    name: '',
    rollNumber: '',
    email: '',
    course: '',
    semester: '',
    phone: '',
  });
});

test('normaliseStudent trims strings and coerces semester to a number', () => {
  const result = normaliseStudent({
    name: '  Aarti Sharma  ',
    rollNumber: ' 24SCSE1010001 ',
    email: ' aarti@example.com ',
    course: ' BCA ',
    semester: '5',
    phone: ' 9876543210 ',
  });
  assert.equal(result.name, 'Aarti Sharma');
  assert.equal(result.rollNumber, '24SCSE1010001');
  assert.equal(result.email, 'aarti@example.com');
  assert.equal(result.course, 'BCA');
  assert.equal(result.semester, 5);
  assert.equal(typeof result.semester, 'number');
  assert.equal(result.phone, '9876543210');
});

test('normaliseStudent keeps a non-numeric semester as-is so validation can reject it', () => {
  const result = normaliseStudent(validRecord({ semester: 'third' }));
  assert.equal(result.semester, 'third');
});

test('a valid record produces no errors', () => {
  assert.deepEqual(validateStudent(validRecord()), {});
});

test('phone is optional', () => {
  assert.deepEqual(validateStudent(validRecord({ phone: '' })), {});
});

test('required fields are reported when blank', () => {
  const errors = validateStudent({
    name: '',
    rollNumber: '',
    email: '',
    course: '',
    semester: '',
    phone: '',
  });
  assert.ok(errors.name);
  assert.ok(errors.rollNumber);
  assert.ok(errors.email);
  assert.ok(errors.course);
  assert.ok(errors.semester);
  assert.equal(errors.phone, undefined, 'phone must not be required');
});

test('name must be at least two characters', () => {
  const errors = validateStudent(validRecord({ name: 'A' }));
  assert.match(errors.name, /at least 2 characters/i);
});

test('invalid email formats are rejected', () => {
  for (const email of ['plainaddress', 'no-at-sign.com', 'two@@example.com', 'a@b', 'a b@example.com']) {
    const errors = validateStudent(validRecord({ email }));
    assert.ok(errors.email, `expected ${email} to be rejected`);
  }
});

test('valid email formats are accepted', () => {
  for (const email of ['a@b.co', 'first.last@sub.example.org', 'user+tag@example.com']) {
    const errors = validateStudent(validRecord({ email }));
    assert.equal(errors.email, undefined, `expected ${email} to be accepted`);
  }
});

test('semester below the minimum is rejected', () => {
  const errors = validateStudent(validRecord({ semester: MIN_SEMESTER - 1 }));
  assert.match(errors.semester, /between/i);
});

test('semester above the maximum is rejected', () => {
  const errors = validateStudent(validRecord({ semester: MAX_SEMESTER + 1 }));
  assert.match(errors.semester, /between/i);
});

test('non-integer semester is rejected', () => {
  const errors = validateStudent(validRecord({ semester: 3.5 }));
  assert.match(errors.semester, /whole number/i);
});

test('semester boundaries are inclusive', () => {
  assert.equal(validateStudent(validRecord({ semester: MIN_SEMESTER })).semester, undefined);
  assert.equal(validateStudent(validRecord({ semester: MAX_SEMESTER })).semester, undefined);
});

test('duplicate roll number is rejected, case-insensitively', () => {
  const existing = [{ id: 'a', ...validRecord() }];
  const errors = validateStudent(
    validRecord({ rollNumber: '24scse1010001', email: 'different@example.com' }),
    existing
  );
  assert.match(errors.rollNumber, /already registered/i);
});

test('duplicate email is rejected, case-insensitively', () => {
  const existing = [{ id: 'a', ...validRecord() }];
  const errors = validateStudent(
    validRecord({ rollNumber: 'DIFFERENT-1', email: 'AARTI.SHARMA@example.com' }),
    existing
  );
  assert.match(errors.email, /already registered/i);
});

test('a record does not conflict with itself when editing', () => {
  const existing = [{ id: 'edit-me', ...validRecord() }];
  const errors = validateStudent(validRecord(), existing, 'edit-me');
  assert.deepEqual(errors, {});
});

test('roll number format is enforced', () => {
  const errors = validateStudent(validRecord({ rollNumber: 'ab' }));
  assert.match(errors.rollNumber, /3.20|letters/i);
});

test('phone format is enforced when provided', () => {
  const errors = validateStudent(validRecord({ phone: 'call-me' }));
  assert.ok(errors.phone);
});

test('phone accepts +, spaces and dashes', () => {
  assert.equal(validateStudent(validRecord({ phone: '+91 91234-56789' })).phone, undefined);
});

test('createStudentId returns unique, non-empty ids', () => {
  const ids = new Set(Array.from({ length: 200 }, () => createStudentId()));
  assert.equal(ids.size, 200);
  for (const id of ids) assert.ok(id.length > 0);
});

test('a blank semester is reported as missing, not out of range', () => {
  const normalised = normaliseStudent(validRecord({ semester: '' }));
  assert.equal(normalised.semester, '', 'blank must stay blank, not become 0');
  const errors = validateStudent(normalised);
  assert.match(errors.semester, /enter a semester/i);
  assert.doesNotMatch(errors.semester, /between/i);
});
