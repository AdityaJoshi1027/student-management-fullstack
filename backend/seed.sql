-- =====================================================================
-- Week 3 — optional fictional seed data
--
--   mysql -u root -p < seed.sql
--
-- Every record below is invented for the demo. The roll numbers follow a
-- college-style pattern but belong to nobody, the emails use the reserved
-- example.com domain (RFC 2606), and the phone numbers are placeholders.
--
-- Re-running this file will fail on the unique indexes, which is intentional:
-- it is a seed, not a migration. Truncate the table first if you want a reset:
--   TRUNCATE TABLE students;
-- =====================================================================

USE student_management;

INSERT INTO students (name, roll_number, email, course, semester, phone) VALUES
  ('Aarti Sharma',      '24SCSE1010001', 'aarti.sharma@example.com',    'B.Tech Computer Science',       3, '9876543210'),
  ('Rohan Mehta',       '24SCSE1010002', 'rohan.mehta@example.com',     'B.Tech Information Technology', 4, '9876500011'),
  ('Priya Nair',        '24BCA1010003',  'priya.nair@example.com',      'BCA',                           2, '9876500022'),
  ('Kabir Deshmukh',    '24SCSE1010004', 'kabir.deshmukh@example.com',  'B.Tech Electronics',            5, NULL),
  ('Sneha Iyer',        '24MCA1010005',  'sneha.iyer@example.com',      'MCA',                           1, '9876500044'),
  ('Aditya Rane',       '24BSCS1010006', 'aditya.rane@example.com',     'B.Sc Computer Science',         6, '+91 98765 00055');
