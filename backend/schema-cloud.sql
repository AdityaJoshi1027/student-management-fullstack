-- =====================================================================
-- Schema for a HOSTED MySQL-compatible database
--
-- Use this file instead of schema.sql when the provider already created the
-- database for you and does not let you run CREATE DATABASE.
-- That is the case on TiDB Cloud Starter (you get a database named `test`)
-- and on most managed MySQL services.
--
-- This file contains NO "CREATE DATABASE" and NO "USE", so it runs against
-- whatever database you are already connected to.
--
-- How to run it:
--   mysql --host <HOST> --port 4000 --user <USER> --ssl-mode=VERIFY_IDENTITY \
--         -p <DATABASE> < schema-cloud.sql
--
--   (TiDB Cloud uses port 4000 and requires TLS. A generic managed MySQL
--    usually uses 3306. Check the provider's "Connect" dialog for the exact
--    host, port and database name.)
--
-- Safe to re-run: the table is only created if it does not already exist.
-- =====================================================================

CREATE TABLE IF NOT EXISTS students (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,

  name         VARCHAR(80)  NOT NULL,
  roll_number  VARCHAR(20)  NOT NULL,
  email        VARCHAR(120) NOT NULL,
  course       VARCHAR(60)  NOT NULL,
  semester     TINYINT UNSIGNED NOT NULL,
  phone        VARCHAR(20)  NULL,

  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                         ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (id),

  -- Case-insensitive uniqueness: '24scse1' and '24SCSE1' collide as intended.
  UNIQUE KEY uq_students_roll_number (roll_number),
  UNIQUE KEY uq_students_email (email),

  -- Semester must be 1–8, enforced by the database as well as the app.
  CONSTRAINT chk_students_semester CHECK (semester BETWEEN 1 AND 8),

  KEY idx_students_name (name)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci;
