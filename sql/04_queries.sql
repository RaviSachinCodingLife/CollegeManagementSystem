-- =====================================================================
--  College Management System  |  Task queries (PostgreSQL)
--  Generated from backend/queries.py by "python export_sql.py".
--  Run any of them in psql, pgAdmin, DBeaver or the app's SQL Playground.
-- =====================================================================


-- #####################################################################
-- Task 1 - DDL Operations (verification queries)
-- #####################################################################

-- 1.1  Create all six tables
-- Note: Oracle NUMBER becomes NUMERIC and VARCHAR2 becomes VARCHAR. The full script with named constraints is sql/01_schema.sql.
SELECT t.table_name, COUNT(c.column_name) AS column_count
FROM information_schema.tables t
JOIN information_schema.columns c ON c.table_name = t.table_name AND c.table_schema = t.table_schema
WHERE t.table_schema = current_schema()
  AND t.table_name IN ('department','student','course','faculty','enrollment','payment')
GROUP BY t.table_name
ORDER BY t.table_name;

-- 1.2  PRIMARY KEY constraints on all tables
SELECT conrelid::regclass AS table_name, conname AS constraint_name, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE contype = 'p' AND connamespace = current_schema()::regnamespace
ORDER BY 1;

-- 1.3  FOREIGN KEY constraints wherever required
SELECT conrelid::regclass AS child_table, conname AS constraint_name, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE contype = 'f' AND connamespace = current_schema()::regnamespace
ORDER BY 1, 2;

-- 1.4  UNIQUE constraint on Student Email
SELECT conname AS constraint_name, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE contype = 'u' AND conrelid = 'student'::regclass;

-- 1.5  NOT NULL constraint on Student_Name
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = current_schema() AND table_name = 'student'
ORDER BY ordinal_position;

-- 1.6  CHECK constraint: Fees greater than zero
SELECT conname AS constraint_name, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE contype = 'c' AND conrelid = 'course'::regclass;

-- 1.7  Add a new column Mobile_No to STUDENT
-- Note: The column is added and later dropped (steps 1.14 and 1.15), so it appears below as a dropped attribute.
SELECT attnum, attname, attisdropped AS is_dropped
FROM pg_attribute
WHERE attrelid = 'student'::regclass AND attnum > 0
ORDER BY attnum;

-- 1.8  Modify the size of Course_Name to VARCHAR(60)
SELECT column_name, data_type, character_maximum_length
FROM information_schema.columns
WHERE table_schema = current_schema() AND table_name = 'course' AND column_name = 'course_name';

-- 1.9  Rename Faculty_Name to Full_Name
SELECT ordinal_position, column_name, data_type
FROM information_schema.columns
WHERE table_schema = current_schema() AND table_name = 'faculty'
ORDER BY ordinal_position;

-- 1.10  DEFAULT 'Active' for ENROLLMENT.Status
SELECT column_name, column_default
FROM information_schema.columns
WHERE table_schema = current_schema() AND table_name = 'enrollment' AND column_name = 'status';

-- 1.11  Add comments to STUDENT and COURSE
SELECT c.relname AS table_name, obj_description(c.oid, 'pg_class') AS table_comment
FROM pg_class c
WHERE c.relname IN ('student', 'course') AND c.relnamespace = current_schema()::regnamespace;

-- 1.12  Backup of STUDENT using CTAS
-- Note: Runs after the seed data (sql/03_backup_tasks.sql) so the backup contains rows. It is renamed to student_archive in step 1.16.
SELECT 'student' AS table_name, COUNT(*) AS row_count FROM student
UNION ALL
SELECT 'student_archive (the backup)', COUNT(*) FROM student_archive;

-- 1.13  Create an empty copy of PAYMENT
-- Note: WHERE 1 = 2 is never true, so only the structure is copied.
SELECT to_regclass('payment_empty_copy') IS NOT NULL AS still_exists;  -- false because step 1.17 dropped it

-- 1.14  Mark Mobile_No as UNUSED
-- Note: PostgreSQL has no SET UNUSED. DROP COLUMN does the same thing internally: it only flags the column as dropped in the catalog (attisdropped = true) without rewriting the table.
SELECT attname, attisdropped AS marked_unused
FROM pg_attribute
WHERE attrelid = 'student'::regclass AND attnum > 0 AND attisdropped;

-- 1.15  Drop all UNUSED columns
-- Note: VACUUM FULL rewrites the table, physically removing the data of dropped columns.
SELECT column_name FROM information_schema.columns
WHERE table_schema = current_schema() AND table_name = 'student'
ORDER BY ordinal_position;

-- 1.16  Rename the backup table
SELECT to_regclass('student_backup')  AS old_name,
       to_regclass('student_archive') AS new_name;

-- 1.17  Drop the empty PAYMENT copy
SELECT table_name FROM information_schema.tables
WHERE table_schema = current_schema()
ORDER BY table_name;


-- #####################################################################
-- Task 2 - DML Operations (verification queries)
-- #####################################################################

-- 2.1  Insert at least 5 departments
SELECT 'department' AS table_name, COUNT(*) AS rows_inserted, 5 AS required_minimum,
       CASE WHEN COUNT(*) >= 5 THEN 'PASS' ELSE 'FAIL' END AS result
FROM department;

-- 2.2  Insert at least 15 students
SELECT 'student' AS table_name, COUNT(*) AS rows_inserted, 15 AS required_minimum,
       CASE WHEN COUNT(*) >= 15 THEN 'PASS' ELSE 'FAIL' END AS result
FROM student;

-- 2.3  Insert at least 8 courses
SELECT 'course' AS table_name, COUNT(*) AS rows_inserted, 8 AS required_minimum,
       CASE WHEN COUNT(*) >= 8 THEN 'PASS' ELSE 'FAIL' END AS result
FROM course;

-- 2.4  Insert at least 5 faculty members
SELECT 'faculty' AS table_name, COUNT(*) AS rows_inserted, 5 AS required_minimum,
       CASE WHEN COUNT(*) >= 5 THEN 'PASS' ELSE 'FAIL' END AS result
FROM faculty;

-- 2.5  Insert at least 20 enrollment records
SELECT 'enrollment' AS table_name, COUNT(*) AS rows_inserted, 20 AS required_minimum,
       CASE WHEN COUNT(*) >= 20 THEN 'PASS' ELSE 'FAIL' END AS result
FROM enrollment;

-- 2.6  Insert at least 15 payment records
SELECT 'payment' AS table_name, COUNT(*) AS rows_inserted, 15 AS required_minimum,
       CASE WHEN COUNT(*) >= 15 THEN 'PASS' ELSE 'FAIL' END AS result
FROM payment;


-- #####################################################################
-- Task 3 - SELECT Queries
-- #####################################################################

-- ---------- Basic queries ----------

-- 3.1  Display all student records
SELECT *
FROM student
ORDER BY student_id;

-- 3.2  Display student names and email addresses
SELECT student_name, email
FROM student
ORDER BY student_name;

-- 3.3  Students belonging to the Computer department
SELECT s.*
FROM student s
WHERE s.dept_id = (SELECT dept_id FROM department WHERE dept_name = 'Computer')
ORDER BY s.student_id;

-- 3.4  Courses whose fees are greater than ₹30,000
SELECT *
FROM course
WHERE fees > 30000
ORDER BY fees DESC;

-- 3.5  Faculty with salary between ₹30,000 and ₹60,000
SELECT *
FROM faculty
WHERE salary BETWEEN 30000 AND 60000
ORDER BY salary;

-- 3.6  Students whose names start with 'A'
SELECT *
FROM student
WHERE student_name LIKE 'A%'
ORDER BY student_name;

-- 3.7  Students born after 1 January 2004
SELECT *
FROM student
WHERE dob > DATE '2004-01-01'
ORDER BY dob;

-- 3.8  All distinct payment modes
SELECT DISTINCT payment_mode
FROM payment
ORDER BY payment_mode;

-- ---------- Aggregate functions ----------

-- 3.9  Total number of students
SELECT COUNT(*) AS total_students
FROM student;

-- 3.10  Average course fees
SELECT ROUND(AVG(fees), 2) AS average_fees
FROM course;

-- 3.11  Maximum faculty salary
SELECT MAX(salary) AS max_salary
FROM faculty;

-- 3.12  Minimum course fees
SELECT MIN(fees) AS min_fees
FROM course;

-- 3.13  Total payment collected
SELECT SUM(amount) AS total_collected
FROM payment;

-- 3.14  Count students department-wise
SELECT d.dept_name, COUNT(s.student_id) AS student_count
FROM department d
LEFT JOIN student s ON s.dept_id = d.dept_id
GROUP BY d.dept_id, d.dept_name
ORDER BY d.dept_id;

-- 3.15  Average salary department-wise
SELECT d.dept_name, ROUND(AVG(f.salary), 2) AS average_salary
FROM faculty f
JOIN department d ON d.dept_id = f.dept_id
GROUP BY d.dept_id, d.dept_name
ORDER BY average_salary DESC;


-- #####################################################################
-- Task 4 - JOIN Operations
-- #####################################################################

-- 4.1  Student names with their department names
SELECT s.student_name, d.dept_name
FROM student s
INNER JOIN department d ON d.dept_id = s.dept_id
ORDER BY d.dept_name, s.student_name;

-- 4.2  Course names with their department names
SELECT c.course_name, d.dept_name
FROM course c
INNER JOIN department d ON d.dept_id = c.dept_id
ORDER BY d.dept_name, c.course_name;

-- 4.3  Faculty names with their department names
SELECT f.full_name, d.dept_name
FROM faculty f
INNER JOIN department d ON d.dept_id = f.dept_id
ORDER BY d.dept_name, f.full_name;

-- 4.4  Student names with their enrolled course names
SELECT s.student_name, c.course_name
FROM student s
JOIN enrollment e ON e.student_id = s.student_id
JOIN course c     ON c.course_id  = e.course_id
ORDER BY s.student_name, c.course_name;

-- 4.5  Student names, course names and enrollment dates
SELECT s.student_name, c.course_name, e.enrollment_date
FROM student s
JOIN enrollment e ON e.student_id = s.student_id
JOIN course c     ON c.course_id  = e.course_id
ORDER BY e.enrollment_date;

-- 4.6  Student names with their payment details
SELECT s.student_name, p.payment_id, p.amount, p.payment_date, p.payment_mode
FROM student s
JOIN payment p ON p.student_id = s.student_id
ORDER BY s.student_name, p.payment_date;

-- 4.7  All departments, including those with no students
SELECT d.dept_id, d.dept_name, s.student_name
FROM department d
LEFT OUTER JOIN student s ON s.dept_id = d.dept_id
ORDER BY d.dept_id, s.student_name;

-- 4.8  Students who have not enrolled in any course
SELECT s.student_id, s.student_name, s.email
FROM student s
LEFT JOIN enrollment e ON e.student_id = s.student_id
WHERE e.enrollment_id IS NULL;

-- 4.9  Courses in which no students are enrolled
SELECT c.course_id, c.course_name, c.fees
FROM course c
LEFT JOIN enrollment e ON e.course_id = c.course_id
WHERE e.enrollment_id IS NULL;

-- 4.10  Student name, course name and payment amount
-- Note: Payments are recorded per student, not per course, so a student with two courses and two payments appears in 2 x 2 = 4 rows.
SELECT s.student_name, c.course_name, p.amount AS payment_amount
FROM student s
JOIN enrollment e ON e.student_id = s.student_id
JOIN course c     ON c.course_id  = e.course_id
JOIN payment p    ON p.student_id = s.student_id
ORDER BY s.student_name, c.course_name, p.amount;


-- #####################################################################
-- Task 5 - Subqueries
-- #####################################################################

-- 5.1  Students in the department with the most students
SELECT *
FROM student
WHERE dept_id IN (
    SELECT dept_id
    FROM student
    GROUP BY dept_id
    HAVING COUNT(*) = (SELECT MAX(cnt)
                       FROM (SELECT COUNT(*) AS cnt FROM student GROUP BY dept_id) t)
)
ORDER BY student_id;

-- 5.2  Faculty earning more than the average salary
SELECT *
FROM faculty
WHERE salary > (SELECT AVG(salary) FROM faculty)
ORDER BY salary DESC;

-- 5.3  Courses with fees above the average course fees
SELECT *
FROM course
WHERE fees > (SELECT AVG(fees) FROM course)
ORDER BY fees DESC;

-- 5.4  Students enrolled in the most expensive course
SELECT *
FROM student
WHERE student_id IN (
    SELECT student_id
    FROM enrollment
    WHERE course_id IN (SELECT course_id
                        FROM course
                        WHERE fees = (SELECT MAX(fees) FROM course))
)
ORDER BY student_id;

-- 5.5  Second-highest faculty salary
SELECT MAX(salary) AS second_highest_salary
FROM faculty
WHERE salary < (SELECT MAX(salary) FROM faculty);

-- 5.6  Students who paid more than the average payment
SELECT *
FROM student
WHERE student_id IN (
    SELECT student_id
    FROM payment
    WHERE amount > (SELECT AVG(amount) FROM payment)
)
ORDER BY student_id;

-- 5.7  Departments with average faculty salary above ₹40,000
SELECT d.*,
       (SELECT ROUND(AVG(salary), 2) FROM faculty f WHERE f.dept_id = d.dept_id) AS avg_faculty_salary
FROM department d
WHERE d.dept_id IN (
    SELECT dept_id
    FROM faculty
    GROUP BY dept_id
    HAVING AVG(salary) > 40000
)
ORDER BY avg_faculty_salary DESC;

-- 5.8  Students in the same course as student ID 101
SELECT *
FROM student
WHERE student_id IN (
    SELECT student_id
    FROM enrollment
    WHERE course_id IN (SELECT course_id FROM enrollment WHERE student_id = 101)
)
AND student_id <> 101
ORDER BY student_id;

-- 5.9  Courses with more enrollments than the average per course
-- Note: The average counts every course, including those with zero enrollments.
SELECT c.course_id, c.course_name, COUNT(*) AS enrollments
FROM course c
JOIN enrollment e ON e.course_id = c.course_id
GROUP BY c.course_id, c.course_name
HAVING COUNT(*) > (
    SELECT AVG(cnt)
    FROM (SELECT COUNT(e2.enrollment_id) AS cnt
          FROM course c2
          LEFT JOIN enrollment e2 ON e2.course_id = c2.course_id
          GROUP BY c2.course_id) per_course
)
ORDER BY enrollments DESC;

-- 5.10  Students who have not made any payments
-- Note: The IS NOT NULL filter protects NOT IN: a single NULL in the subquery would make it return no rows.
SELECT *
FROM student
WHERE student_id NOT IN (SELECT student_id FROM payment WHERE student_id IS NOT NULL)
ORDER BY student_id;


-- #####################################################################
-- Task 6 - Advanced SQL
-- #####################################################################

-- 6.1  Department-wise student count, descending
SELECT d.dept_name, COUNT(s.student_id) AS student_count
FROM department d
LEFT JOIN student s ON s.dept_id = d.dept_id
GROUP BY d.dept_name
ORDER BY student_count DESC, d.dept_name;

-- 6.2  Top 3 highest-paid faculty members
SELECT faculty_id, full_name, salary
FROM faculty
ORDER BY salary DESC
FETCH FIRST 3 ROWS ONLY;   -- same syntax as Oracle 12c+, LIMIT 3 also works

-- 6.3  Total fees collected course-wise
-- Note: PAYMENT has no course column, so course-wise fees are the course fee multiplied by its non-dropped enrollments.
SELECT c.course_name,
       c.fees,
       COUNT(e.enrollment_id)          AS enrolled_students,
       COUNT(e.enrollment_id) * c.fees AS total_fees
FROM course c
LEFT JOIN enrollment e ON e.course_id = c.course_id AND e.status <> 'Dropped'
GROUP BY c.course_id, c.course_name, c.fees
ORDER BY total_fees DESC;

-- 6.4  Monthly payment collection
SELECT TO_CHAR(DATE_TRUNC('month', payment_date), 'Mon YYYY') AS month,
       COUNT(*)    AS payments,
       SUM(amount) AS total_collected
FROM payment
GROUP BY DATE_TRUNC('month', payment_date)
ORDER BY DATE_TRUNC('month', payment_date);

-- 6.5  Students enrolled in more than one course
SELECT s.student_id, s.student_name, COUNT(e.course_id) AS courses
FROM student s
JOIN enrollment e ON e.student_id = s.student_id
GROUP BY s.student_id, s.student_name
HAVING COUNT(DISTINCT e.course_id) > 1
ORDER BY courses DESC, s.student_name;

-- 6.6  Department with the highest total faculty salary
SELECT d.dept_name, SUM(f.salary) AS total_salary
FROM faculty f
JOIN department d ON d.dept_id = f.dept_id
GROUP BY d.dept_name
ORDER BY total_salary DESC
FETCH FIRST 1 ROW WITH TIES;
