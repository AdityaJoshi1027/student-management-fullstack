-- =====================================================================
-- Week 3 — Student Management REST API
-- Schema for MySQL 8.0+
--
-- Run once:
--   mysql -u root -p < schema.sql
-- or paste into MySQL Workbench / the MySQL command line.
--
-- The database and table are created only if they do not already exist,
-- so re-running this file is safe and never destroys data.
-- =====================================================================

CREATE DATABASE IF NOT EXISTS student_management
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE student_management;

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

  -- Roll numbers are unique per student. utf8mb4_unicode_ci makes the index
  -- case-insensitive, so '24scse1' and '24SCSE1' collide as intended.
  UNIQUE KEY uq_students_roll_number (roll_number),
  UNIQUE KEY uq_students_email (email),

  -- Semester must be 1–8. A CHECK constraint backs up the application rule so
  -- bad data cannot be inserted by hand either.
  CONSTRAINT chk_students_semester CHECK (semester BETWEEN 1 AND 8),

  -- Search filters on name and course; index the name for LIKE 'x%' queries.
  KEY idx_students_name (name)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci;
