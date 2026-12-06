/**
 * Student controllers.
 *
 * Each handler: parse input -> validate -> talk to the model -> shape a
 * response. Errors are thrown, not written inline, so `errorHandler` owns all
 * HTTP status decisions.
 */

const model = require('../models/studentModel');
const { normalise, validate, unknownFields } = require('../validators/studentValidator');
const { validationError, notFound, conflict, AppError } = require('../utils/errors');

/** Reject a payload that contains fields we do not store, so typos are visible. */
function rejectUnknownFields(body) {
  const unknown = unknownFields(body);
  if (unknown.length > 0) {
    throw new AppError(
      400,
      'UNKNOWN_FIELD',
      `Unknown field${unknown.length > 1 ? 's' : ''}: ${unknown.join(', ')}.`,
      Object.fromEntries(unknown.map((field) => [field, 'Unknown field.']))
    );
  }
}

/**
 * Parse `:id` into a positive integer.
 *
 * Ids are auto-increment integers in MySQL. Anything else (`abc`, `0`, `-1`,
 * `1.5`) cannot exist, so it is a 404 rather than a 500 from the driver.
 */
function parseId(raw) {
  if (!/^\d+$/.test(String(raw))) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/** GET /api/students?search=... */
async function list(req, res) {
  const rawSearch = req.query.search;
  if (rawSearch !== undefined && typeof rawSearch !== 'string') {
    throw new AppError(400, 'INVALID_QUERY', 'The search parameter must be a single value.');
  }

  const search = (rawSearch ?? '').trim();
  if (search.length > 100) {
    throw new AppError(400, 'INVALID_QUERY', 'The search term must be 100 characters or fewer.');
  }

  const students = await model.findAll({ search });
  res.status(200).json({
    success: true,
    count: students.length,
    data: students,
  });
}

/** GET /api/students/:id */
async function getOne(req, res) {
  const id = parseId(req.params.id);
  if (id === null) throw notFound(req.params.id);

  const student = await model.findById(id);
  if (!student) throw notFound(id);

  res.status(200).json({ success: true, data: student });
}

/**
 * Shared create/update body handling: normalise, validate, then check for
 * duplicate roll number and email in the database.
 */
async function prepareStudent(body, excludeId = null) {
  rejectUnknownFields(body);

  const record = normalise(body ?? {});
  const errors = validate(record);
  if (Object.keys(errors).length > 0) throw validationError(errors);

  const conflicts = await model.findConflicts({
    rollNumber: record.rollNumber,
    email: record.email,
    excludeId,
  });

  if (conflicts.rollNumber) throw conflict('rollNumber', record.rollNumber);
  if (conflicts.email) throw conflict('email', record.email);

  return record;
}

/** POST /api/students */
async function create(req, res) {
  const record = await prepareStudent(req.body);
  const student = await model.create(record);

  res.status(201).json({
    success: true,
    message: 'Student registered successfully.',
    data: student,
  });
}

/** PUT /api/students/:id */
async function update(req, res) {
  const id = parseId(req.params.id);
  if (id === null) throw notFound(req.params.id);

  // Check existence before validating the body: a request for a missing id
  // should say "not found" rather than complain about the payload.
  const existing = await model.findById(id);
  if (!existing) throw notFound(id);

  const record = await prepareStudent(req.body, id);
  const student = await model.update(id, record);

  if (!student) throw notFound(id);

  res.status(200).json({
    success: true,
    message: 'Student updated successfully.',
    data: student,
  });
}

/** DELETE /api/students/:id */
async function remove(req, res) {
  const id = parseId(req.params.id);
  if (id === null) throw notFound(req.params.id);

  const existing = await model.findById(id);
  if (!existing) throw notFound(id);

  await model.remove(id);

  res.status(200).json({
    success: true,
    message: `${existing.name} was deleted.`,
    data: { id },
  });
}

module.exports = { list, getOne, create, update, remove, parseId };
