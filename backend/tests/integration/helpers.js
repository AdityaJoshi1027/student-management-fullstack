/**
 * Integration test harness for the Week 4 backend.
 *
 * Same approach as Week 3: create a throwaway database, exercise the real
 * Express app over HTTP, then drop it. The demo database is never touched.
 *
 * If MySQL is unreachable the suite skips with a printed reason rather than
 * failing, so `npm test` works on a machine without a database.
 */

const mysql = require('mysql2/promise');

const TEST_DB = process.env.TEST_DB_NAME || 'student_management_fs_test';

function baseConfig() {
  return {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
  };
}

async function setupDatabase() {
  let connection;
  try {
    connection = await mysql.createConnection({ ...baseConfig(), connectTimeout: 4000 });
  } catch (error) {
    return { available: false, reason: error.message };
  }

  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${TEST_DB}\`
         CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await connection.query(`USE \`${TEST_DB}\``);
    await connection.query(`
      CREATE TABLE IF NOT EXISTS students (
        id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
        name        VARCHAR(80)  NOT NULL,
        roll_number VARCHAR(20)  NOT NULL,
        email       VARCHAR(120) NOT NULL,
        course      VARCHAR(60)  NOT NULL,
        semester    TINYINT UNSIGNED NOT NULL,
        phone       VARCHAR(20)  NULL,
        created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                             ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_students_roll_number (roll_number),
        UNIQUE KEY uq_students_email (email),
        CONSTRAINT chk_students_semester CHECK (semester BETWEEN 1 AND 8),
        KEY idx_students_name (name)
      ) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci
    `);
    return { available: true };
  } finally {
    await connection.end();
  }
}

async function clearStudents() {
  const connection = await mysql.createConnection({ ...baseConfig(), database: TEST_DB });
  try {
    await connection.query('DELETE FROM students');
  } finally {
    await connection.end();
  }
}

async function teardownDatabase() {
  const connection = await mysql.createConnection(baseConfig());
  try {
    await connection.query(`DROP DATABASE IF EXISTS \`${TEST_DB}\``);
  } finally {
    await connection.end();
  }
}

function useTestDatabase() {
  process.env.DB_NAME = TEST_DB;
}

module.exports = {
  TEST_DB,
  setupDatabase,
  clearStudents,
  teardownDatabase,
  useTestDatabase,
};
