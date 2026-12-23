-- =====================================================================
--  College Management System  |  Task 1 (continued) - Backup tasks
--  Run after 02_seed.sql so the CTAS backup actually contains data.
-- =====================================================================

-- Reclaim the space of the dropped (UNUSED) mobile_no column.
-- Oracle: ALTER TABLE student DROP UNUSED COLUMNS;
-- Must run outside a transaction block (psql runs it fine).
VACUUM FULL student;

-- Create a backup of STUDENT using CTAS (Create Table As Select)
CREATE TABLE student_backup AS
    SELECT * FROM student;

-- Create an empty copy of the PAYMENT table (structure only, no rows)
-- Oracle: CREATE TABLE payment_empty_copy AS SELECT * FROM payment WHERE 1 = 2;
CREATE TABLE payment_empty_copy AS
    SELECT * FROM payment WHERE 1 = 2;

-- Rename the backup table
ALTER TABLE student_backup RENAME TO student_archive;

-- Drop the empty PAYMENT copy
DROP TABLE payment_empty_copy;
