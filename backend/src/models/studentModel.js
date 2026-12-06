/**
 * Data access for the `students` table.
 *
 * This is the only layer that knows SQL. Controllers call these functions and
 * never build query strings themselves, which keeps every user-supplied value
 * on a `?` placeholder and out of the SQL text.
 *
 * Column names are snake_case in MySQL; every function returns camelCase so the
 * JSON matches the Week 2 field names exactly.
 */

const { query } = require('../config/db');

/** Columns selected for every read, aliased to the JSON field names. */
const SELECT_COLUMNS = `
  id,
  name,
  roll_number AS rollNumber,
  email,
  course,
  semester,
  phone,
  created_at AS createdAt,
  updated_at AS updatedAt
`;

/**
 * Convert a database row into the public student shape.
 *
 * `phone` is NULL in SQL when not provided; the API returns `''` so the
 * frontend can bind it to an input without special-casing null.
 */
function toStudent(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    rollNumber: row.rollNumber,
    email: row.email,
    course: row.course,
    semester: row.semester,
    phone: row.phone ?? '',
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/**
 * List students, newest first.
 *
 * When `search` is given, it matches name, roll number or email
 * case-insensitively. `LIKE ?` with the wildcards in the *parameter* (not the
 * SQL) keeps this parameterised.
 */
async function findAll({ search } = {}) {
  if (search) {
    const like = `%${search}%`;
    const rows = await query(
      `SELECT ${SELECT_COLUMNS}
         FROM students
        WHERE name LIKE ? OR roll_number LIKE ? OR email LIKE ?
        ORDER BY id DESC`,
      [like, like, like]
    );
    return rows.map(toStudent);
  }

  const rows = await query(
    `SELECT ${SELECT_COLUMNS} FROM students ORDER BY id DESC`
  );
  return rows.map(toStudent);
}

/** Fetch one student, or null when the id does not exist. */
async function findById(id) {
  const rows = await query(
    `SELECT ${SELECT_COLUMNS} FROM students WHERE id = ? LIMIT 1`,
    [id]
  );
  return toStudent(rows[0]);
}

/**
 * Look for an existing record with the same roll number or email.
 *
 * Case-insensitive comparison happens in SQL via `LOWER()`. `excludeId` lets an
 * update ignore the row being edited so it does not conflict with itself.
 *
 * @returns {Promise<{rollNumber: boolean, email: boolean}>}
 */
async function findConflicts({ rollNumber, email, excludeId = null }) {
  const rows = await query(
    `SELECT roll_number AS rollNumber, email
       FROM students
      WHERE (LOWER(roll_number) = LOWER(?) OR LOWER(email) = LOWER(?))
        AND (? IS NULL OR id <> ?)`,
    [rollNumber, email, excludeId, excludeId]
  );

  return {
    rollNumber: rows.some(
      (row) => row.rollNumber.toLowerCase() === String(rollNumber).toLowerCase()
    ),
    email: rows.some(
      (row) => row.email.toLowerCase() === String(email).toLowerCase()
    ),
  };
}

/** Insert a validated record and return it as stored. */
async function create(student) {
  const result = await query(
    `INSERT INTO students (name, roll_number, email, course, semester, phone)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      student.name,
      student.rollNumber,
      student.email,
      student.course,
      student.semester,
      student.phone || null,
    ]
  );
  return findById(result.insertId);
}

/**
 * Update a record in place and return the new version, or null if it vanished
 * between the existence check and the write.
 */
async function update(id, student) {
  await query(
    `UPDATE students
        SET name = ?, roll_number = ?, email = ?, course = ?, semester = ?, phone = ?
      WHERE id = ?`,
    [
      student.name,
      student.rollNumber,
      student.email,
      student.course,
      student.semester,
      student.phone || null,
      id,
    ]
  );
  return findById(id);
}

/** Delete a student. Returns true when a row was actually removed. */
async function remove(id) {
  const result = await query('DELETE FROM students WHERE id = ?', [id]);
  return result.affectedRows > 0;
}

/** Count rows. Used by the health endpoint to prove the table is queryable. */
async function count() {
  const rows = await query('SELECT COUNT(*) AS total FROM students');
  return rows[0].total;
}

module.exports = {
  findAll,
  findById,
  findConflicts,
  create,
  update,
  remove,
  count,
  toStudent,
};
