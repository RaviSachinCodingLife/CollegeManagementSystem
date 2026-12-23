-- =====================================================================
--  College Management System  |  Task 1 - DDL Operations (PostgreSQL)
-- ---------------------------------------------------------------------
--  The original brief targets Oracle. Each Oracle-only feature is
--  translated to its PostgreSQL equivalent and the difference is noted.
--    NUMBER(p)      -> NUMERIC(p)
--    NUMBER(p,s)    -> NUMERIC(p,s)
--    VARCHAR2(n)    -> VARCHAR(n)
--    DATE           -> DATE
--  Running this file again is safe: it starts by dropping the tables.
-- =====================================================================

-- Clean slate (child tables first, CASCADE handles FKs)
DROP TABLE IF EXISTS payment_empty_copy  CASCADE;
DROP TABLE IF EXISTS student_backup      CASCADE;
DROP TABLE IF EXISTS student_archive     CASCADE;
DROP TABLE IF EXISTS payment             CASCADE;
DROP TABLE IF EXISTS enrollment          CASCADE;
DROP TABLE IF EXISTS faculty             CASCADE;
DROP TABLE IF EXISTS course              CASCADE;
DROP TABLE IF EXISTS student             CASCADE;
DROP TABLE IF EXISTS department          CASCADE;

-- ---------------------------------------------------------------------
-- 1.1  Create all six tables with PRIMARY KEY, FOREIGN KEY, UNIQUE,
--      NOT NULL and CHECK constraints.
-- ---------------------------------------------------------------------

-- 1. DEPARTMENT
CREATE TABLE department (
    dept_id     NUMERIC(5)   CONSTRAINT pk_department PRIMARY KEY,
    dept_name   VARCHAR(30),
    location    VARCHAR(30)
);

-- 2. STUDENT
CREATE TABLE student (
    student_id    NUMERIC(5)  CONSTRAINT pk_student PRIMARY KEY,
    student_name  VARCHAR(50) NOT NULL,                              -- NOT NULL constraint
    gender        VARCHAR(10),
    dob           DATE,
    email         VARCHAR(50) CONSTRAINT uq_student_email UNIQUE,    -- UNIQUE constraint
    dept_id       NUMERIC(5)  CONSTRAINT fk_student_dept
                              REFERENCES department (dept_id)
);

-- 3. COURSE
CREATE TABLE course (
    course_id    NUMERIC(5)   CONSTRAINT pk_course PRIMARY KEY,
    course_name  VARCHAR(40),
    duration     NUMERIC(2),
    fees         NUMERIC(8,2) CONSTRAINT chk_course_fees CHECK (fees > 0),  -- CHECK constraint
    dept_id      NUMERIC(5)   CONSTRAINT fk_course_dept
                              REFERENCES department (dept_id)
);

-- 4. FACULTY
CREATE TABLE faculty (
    faculty_id    NUMERIC(5)    CONSTRAINT pk_faculty PRIMARY KEY,
    faculty_name  VARCHAR(50),
    salary        NUMERIC(10,2),
    joining_date  DATE,
    dept_id       NUMERIC(5)    CONSTRAINT fk_faculty_dept
                                REFERENCES department (dept_id)
);

-- 5. ENROLLMENT
CREATE TABLE enrollment (
    enrollment_id    NUMERIC(5)  CONSTRAINT pk_enrollment PRIMARY KEY,
    student_id       NUMERIC(5)  CONSTRAINT fk_enrollment_student
                                 REFERENCES student (student_id),
    course_id        NUMERIC(5)  CONSTRAINT fk_enrollment_course
                                 REFERENCES course (course_id),
    enrollment_date  DATE,
    status           VARCHAR(20)
);

-- 6. PAYMENT
CREATE TABLE payment (
    payment_id    NUMERIC(5)    CONSTRAINT pk_payment PRIMARY KEY,
    student_id    NUMERIC(5)    CONSTRAINT fk_payment_student
                                REFERENCES student (student_id),
    amount        NUMERIC(10,2),
    payment_date  DATE,
    payment_mode  VARCHAR(20)
);

-- ---------------------------------------------------------------------
-- 1.2  Add a new column Mobile_No to STUDENT
-- ---------------------------------------------------------------------
ALTER TABLE student ADD COLUMN mobile_no VARCHAR(15);

-- ---------------------------------------------------------------------
-- 1.3  Modify the size of Course_Name to VARCHAR(60)
--      Oracle: ALTER TABLE course MODIFY course_name VARCHAR2(60);
-- ---------------------------------------------------------------------
ALTER TABLE course ALTER COLUMN course_name TYPE VARCHAR(60);

-- ---------------------------------------------------------------------
-- 1.4  Rename Faculty_Name to Full_Name
-- ---------------------------------------------------------------------
ALTER TABLE faculty RENAME COLUMN faculty_name TO full_name;

-- ---------------------------------------------------------------------
-- 1.5  Add a DEFAULT value 'Active' to ENROLLMENT.Status
--      Oracle: ALTER TABLE enrollment MODIFY status DEFAULT 'Active';
-- ---------------------------------------------------------------------
ALTER TABLE enrollment ALTER COLUMN status SET DEFAULT 'Active';

-- ---------------------------------------------------------------------
-- 1.6  Add comments to the STUDENT and COURSE tables
-- ---------------------------------------------------------------------
COMMENT ON TABLE student IS 'Stores personal and departmental details of every student';
COMMENT ON TABLE course  IS 'Stores all courses offered by the college with duration (months) and fees';
COMMENT ON COLUMN student.email IS 'Unique college e-mail address of the student';
COMMENT ON COLUMN course.fees   IS 'Course fees in INR, must be greater than zero';

-- ---------------------------------------------------------------------
-- 1.7  Mark Mobile_No as UNUSED  /  1.8  Drop all UNUSED columns
--      Oracle : ALTER TABLE student SET UNUSED (mobile_no);
--               ALTER TABLE student DROP UNUSED COLUMNS;
--      PostgreSQL has no SET UNUSED. Its DROP COLUMN already behaves
--      the same way: the column is only marked as dropped in the
--      catalog (pg_attribute.attisdropped = true) and disappears
--      instantly. The space is reclaimed when the table is rewritten,
--      which VACUUM FULL does (the "drop unused columns" step).
--      VACUUM FULL cannot run inside a transaction block, so it is in
--      03_backup_tasks.sql / run by the setup script separately.
-- ---------------------------------------------------------------------
ALTER TABLE student DROP COLUMN mobile_no;
