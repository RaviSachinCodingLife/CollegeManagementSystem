"""
Catalog of every task in the SQL Mini Project document.

Each item has:   id, title, sql
Optional:        verify  (a catalog query that proves a DDL/DML step worked)
                 note    (PostgreSQL-specific explanation)

Task 1 (DDL) and Task 2 (DML) items show the statement for reference and run
their *verify* query. Tasks 3-6 run their *sql* directly (read-only).
"""

TASKS = [
    {
        "id": 'task1',
        "number": 1,
        "title": 'DDL Operations',
        "subtitle": 'Tables, constraints and structure changes',
        "kind": 'ddl',
        "items": [
            {
                "id": '1.1',
                "title": 'Create all six tables',
                "sql": """CREATE TABLE department (dept_id NUMERIC(5) PRIMARY KEY, dept_name VARCHAR(30), location VARCHAR(30));
CREATE TABLE student    (student_id NUMERIC(5) PRIMARY KEY, student_name VARCHAR(50) NOT NULL, gender VARCHAR(10),
                         dob DATE, email VARCHAR(50) UNIQUE, dept_id NUMERIC(5) REFERENCES department);
CREATE TABLE course     (course_id NUMERIC(5) PRIMARY KEY, course_name VARCHAR(40), duration NUMERIC(2),
                         fees NUMERIC(8,2) CHECK (fees > 0), dept_id NUMERIC(5) REFERENCES department);
CREATE TABLE faculty    (faculty_id NUMERIC(5) PRIMARY KEY, faculty_name VARCHAR(50), salary NUMERIC(10,2),
                         joining_date DATE, dept_id NUMERIC(5) REFERENCES department);
CREATE TABLE enrollment (enrollment_id NUMERIC(5) PRIMARY KEY, student_id NUMERIC(5) REFERENCES student,
                         course_id NUMERIC(5) REFERENCES course, enrollment_date DATE, status VARCHAR(20));
CREATE TABLE payment    (payment_id NUMERIC(5) PRIMARY KEY, student_id NUMERIC(5) REFERENCES student,
                         amount NUMERIC(10,2), payment_date DATE, payment_mode VARCHAR(20));""",
                "verify": """SELECT t.table_name, COUNT(c.column_name) AS column_count
FROM information_schema.tables t
JOIN information_schema.columns c ON c.table_name = t.table_name AND c.table_schema = t.table_schema
WHERE t.table_schema = current_schema()
  AND t.table_name IN ('department','student','course','faculty','enrollment','payment')
GROUP BY t.table_name
ORDER BY t.table_name;""",
                "note": 'Oracle NUMBER becomes NUMERIC and VARCHAR2 becomes VARCHAR. The full script with named constraints is sql/01_schema.sql.',
            },
            {
                "id": '1.2',
                "title": 'PRIMARY KEY constraints on all tables',
                "sql": """-- declared inline, e.g.
dept_id NUMERIC(5) CONSTRAINT pk_department PRIMARY KEY""",
                "verify": """SELECT conrelid::regclass AS table_name, conname AS constraint_name, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE contype = 'p' AND connamespace = current_schema()::regnamespace
ORDER BY 1;""",
            },
            {
                "id": '1.3',
                "title": 'FOREIGN KEY constraints wherever required',
                "sql": """dept_id    NUMERIC(5) CONSTRAINT fk_student_dept       REFERENCES department (dept_id)
student_id NUMERIC(5) CONSTRAINT fk_enrollment_student REFERENCES student (student_id)
course_id  NUMERIC(5) CONSTRAINT fk_enrollment_course  REFERENCES course (course_id)
-- ...and the same for course, faculty and payment""",
                "verify": """SELECT conrelid::regclass AS child_table, conname AS constraint_name, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE contype = 'f' AND connamespace = current_schema()::regnamespace
ORDER BY 1, 2;""",
            },
            {
                "id": '1.4',
                "title": 'UNIQUE constraint on Student Email',
                "sql": """email VARCHAR(50) CONSTRAINT uq_student_email UNIQUE""",
                "verify": """SELECT conname AS constraint_name, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE contype = 'u' AND conrelid = 'student'::regclass;""",
            },
            {
                "id": '1.5',
                "title": 'NOT NULL constraint on Student_Name',
                "sql": """student_name VARCHAR(50) NOT NULL""",
                "verify": """SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = current_schema() AND table_name = 'student'
ORDER BY ordinal_position;""",
            },
            {
                "id": '1.6',
                "title": 'CHECK constraint: Fees greater than zero',
                "sql": """fees NUMERIC(8,2) CONSTRAINT chk_course_fees CHECK (fees > 0)""",
                "verify": """SELECT conname AS constraint_name, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE contype = 'c' AND conrelid = 'course'::regclass;""",
            },
            {
                "id": '1.7',
                "title": 'Add a new column Mobile_No to STUDENT',
                "sql": """ALTER TABLE student ADD COLUMN mobile_no VARCHAR(15);""",
                "verify": """SELECT attnum, attname, attisdropped AS is_dropped
FROM pg_attribute
WHERE attrelid = 'student'::regclass AND attnum > 0
ORDER BY attnum;""",
                "note": 'The column is added and later dropped (steps 1.14 and 1.15), so it appears below as a dropped attribute.',
            },
            {
                "id": '1.8',
                "title": 'Modify the size of Course_Name to VARCHAR(60)',
                "sql": """-- Oracle: ALTER TABLE course MODIFY course_name VARCHAR2(60);
ALTER TABLE course ALTER COLUMN course_name TYPE VARCHAR(60);""",
                "verify": """SELECT column_name, data_type, character_maximum_length
FROM information_schema.columns
WHERE table_schema = current_schema() AND table_name = 'course' AND column_name = 'course_name';""",
            },
            {
                "id": '1.9',
                "title": 'Rename Faculty_Name to Full_Name',
                "sql": """ALTER TABLE faculty RENAME COLUMN faculty_name TO full_name;""",
                "verify": """SELECT ordinal_position, column_name, data_type
FROM information_schema.columns
WHERE table_schema = current_schema() AND table_name = 'faculty'
ORDER BY ordinal_position;""",
            },
            {
                "id": '1.10',
                "title": "DEFAULT 'Active' for ENROLLMENT.Status",
                "sql": """-- Oracle: ALTER TABLE enrollment MODIFY status DEFAULT 'Active';
ALTER TABLE enrollment ALTER COLUMN status SET DEFAULT 'Active';""",
                "verify": """SELECT column_name, column_default
FROM information_schema.columns
WHERE table_schema = current_schema() AND table_name = 'enrollment' AND column_name = 'status';""",
            },
            {
                "id": '1.11',
                "title": 'Add comments to STUDENT and COURSE',
                "sql": """COMMENT ON TABLE student IS 'Stores personal and departmental details of every student';
COMMENT ON TABLE course  IS 'Stores all courses offered by the college with duration (months) and fees';""",
                "verify": """SELECT c.relname AS table_name, obj_description(c.oid, 'pg_class') AS table_comment
FROM pg_class c
WHERE c.relname IN ('student', 'course') AND c.relnamespace = current_schema()::regnamespace;""",
            },
            {
                "id": '1.12',
                "title": 'Backup of STUDENT using CTAS',
                "sql": """CREATE TABLE student_backup AS
SELECT * FROM student;""",
                "verify": """SELECT 'student' AS table_name, COUNT(*) AS row_count FROM student
UNION ALL
SELECT 'student_archive (the backup)', COUNT(*) FROM student_archive;""",
                "note": 'Runs after the seed data (sql/03_backup_tasks.sql) so the backup contains rows. It is renamed to student_archive in step 1.16.',
            },
            {
                "id": '1.13',
                "title": 'Create an empty copy of PAYMENT',
                "sql": """CREATE TABLE payment_empty_copy AS
SELECT * FROM payment WHERE 1 = 2;""",
                "verify": """SELECT to_regclass('payment_empty_copy') IS NOT NULL AS still_exists;  -- false because step 1.17 dropped it""",
                "note": 'WHERE 1 = 2 is never true, so only the structure is copied.',
            },
            {
                "id": '1.14',
                "title": 'Mark Mobile_No as UNUSED',
                "sql": """-- Oracle: ALTER TABLE student SET UNUSED (mobile_no);
ALTER TABLE student DROP COLUMN mobile_no;""",
                "verify": """SELECT attname, attisdropped AS marked_unused
FROM pg_attribute
WHERE attrelid = 'student'::regclass AND attnum > 0 AND attisdropped;""",
                "note": 'PostgreSQL has no SET UNUSED. DROP COLUMN does the same thing internally: it only flags the column as dropped in the catalog (attisdropped = true) without rewriting the table.',
            },
            {
                "id": '1.15',
                "title": 'Drop all UNUSED columns',
                "sql": """-- Oracle: ALTER TABLE student DROP UNUSED COLUMNS;
VACUUM FULL student;""",
                "verify": """SELECT column_name FROM information_schema.columns
WHERE table_schema = current_schema() AND table_name = 'student'
ORDER BY ordinal_position;""",
                "note": 'VACUUM FULL rewrites the table, physically removing the data of dropped columns.',
            },
            {
                "id": '1.16',
                "title": 'Rename the backup table',
                "sql": """ALTER TABLE student_backup RENAME TO student_archive;""",
                "verify": """SELECT to_regclass('student_backup')  AS old_name,
       to_regclass('student_archive') AS new_name;""",
            },
            {
                "id": '1.17',
                "title": 'Drop the empty PAYMENT copy',
                "sql": """DROP TABLE payment_empty_copy;""",
                "verify": """SELECT table_name FROM information_schema.tables
WHERE table_schema = current_schema()
ORDER BY table_name;""",
            },
        ],
    },
    {
        "id": 'task2',
        "number": 2,
        "title": 'DML Operations',
        "subtitle": 'Sample data for every table',
        "kind": 'dml',
        "items": [
            {
                "id": '2.1',
                "title": 'Insert at least 5 departments',
                "sql": """-- see sql/02_seed.sql for every row
INSERT INTO department VALUES (...), (...), ...;""",
                "verify": """SELECT 'department' AS table_name, COUNT(*) AS rows_inserted, 5 AS required_minimum,
       CASE WHEN COUNT(*) >= 5 THEN 'PASS' ELSE 'FAIL' END AS result
FROM department;""",
            },
            {
                "id": '2.2',
                "title": 'Insert at least 15 students',
                "sql": """-- see sql/02_seed.sql for every row
INSERT INTO student VALUES (...), (...), ...;""",
                "verify": """SELECT 'student' AS table_name, COUNT(*) AS rows_inserted, 15 AS required_minimum,
       CASE WHEN COUNT(*) >= 15 THEN 'PASS' ELSE 'FAIL' END AS result
FROM student;""",
            },
            {
                "id": '2.3',
                "title": 'Insert at least 8 courses',
                "sql": """-- see sql/02_seed.sql for every row
INSERT INTO course VALUES (...), (...), ...;""",
                "verify": """SELECT 'course' AS table_name, COUNT(*) AS rows_inserted, 8 AS required_minimum,
       CASE WHEN COUNT(*) >= 8 THEN 'PASS' ELSE 'FAIL' END AS result
FROM course;""",
            },
            {
                "id": '2.4',
                "title": 'Insert at least 5 faculty members',
                "sql": """-- see sql/02_seed.sql for every row
INSERT INTO faculty VALUES (...), (...), ...;""",
                "verify": """SELECT 'faculty' AS table_name, COUNT(*) AS rows_inserted, 5 AS required_minimum,
       CASE WHEN COUNT(*) >= 5 THEN 'PASS' ELSE 'FAIL' END AS result
FROM faculty;""",
            },
            {
                "id": '2.5',
                "title": 'Insert at least 20 enrollment records',
                "sql": """-- see sql/02_seed.sql for every row
INSERT INTO enrollment VALUES (...), (...), ...;""",
                "verify": """SELECT 'enrollment' AS table_name, COUNT(*) AS rows_inserted, 20 AS required_minimum,
       CASE WHEN COUNT(*) >= 20 THEN 'PASS' ELSE 'FAIL' END AS result
FROM enrollment;""",
            },
            {
                "id": '2.6',
                "title": 'Insert at least 15 payment records',
                "sql": """-- see sql/02_seed.sql for every row
INSERT INTO payment VALUES (...), (...), ...;""",
                "verify": """SELECT 'payment' AS table_name, COUNT(*) AS rows_inserted, 15 AS required_minimum,
       CASE WHEN COUNT(*) >= 15 THEN 'PASS' ELSE 'FAIL' END AS result
FROM payment;""",
            },
        ],
    },
    {
        "id": 'task3',
        "number": 3,
        "title": 'SELECT Queries',
        "subtitle": 'Basic filters and aggregate functions',
        "kind": 'select',
        "sections": [
            {
                "title": 'Basic queries',
                "items": [
                    {
                        "id": '3.1',
                        "title": 'Display all student records',
                        "sql": """SELECT *
FROM student
ORDER BY student_id;""",
                    },
                    {
                        "id": '3.2',
                        "title": 'Display student names and email addresses',
                        "sql": """SELECT student_name, email
FROM student
ORDER BY student_name;""",
                    },
                    {
                        "id": '3.3',
                        "title": 'Students belonging to the Computer department',
                        "sql": """SELECT s.*
FROM student s
WHERE s.dept_id = (SELECT dept_id FROM department WHERE dept_name = 'Computer')
ORDER BY s.student_id;""",
                    },
                    {
                        "id": '3.4',
                        "title": 'Courses whose fees are greater than ₹30,000',
                        "sql": """SELECT *
FROM course
WHERE fees > 30000
ORDER BY fees DESC;""",
                    },
                    {
                        "id": '3.5',
                        "title": 'Faculty with salary between ₹30,000 and ₹60,000',
                        "sql": """SELECT *
FROM faculty
WHERE salary BETWEEN 30000 AND 60000
ORDER BY salary;""",
                    },
                    {
                        "id": '3.6',
                        "title": "Students whose names start with 'A'",
                        "sql": """SELECT *
FROM student
WHERE student_name LIKE 'A%'
ORDER BY student_name;""",
                    },
                    {
                        "id": '3.7',
                        "title": 'Students born after 1 January 2004',
                        "sql": """SELECT *
FROM student
WHERE dob > DATE '2004-01-01'
ORDER BY dob;""",
                    },
                    {
                        "id": '3.8',
                        "title": 'All distinct payment modes',
                        "sql": """SELECT DISTINCT payment_mode
FROM payment
ORDER BY payment_mode;""",
                    },
                ],
            },
            {
                "title": 'Aggregate functions',
                "items": [
                    {
                        "id": '3.9',
                        "title": 'Total number of students',
                        "sql": """SELECT COUNT(*) AS total_students
FROM student;""",
                    },
                    {
                        "id": '3.10',
                        "title": 'Average course fees',
                        "sql": """SELECT ROUND(AVG(fees), 2) AS average_fees
FROM course;""",
                    },
                    {
                        "id": '3.11',
                        "title": 'Maximum faculty salary',
                        "sql": """SELECT MAX(salary) AS max_salary
FROM faculty;""",
                    },
                    {
                        "id": '3.12',
                        "title": 'Minimum course fees',
                        "sql": """SELECT MIN(fees) AS min_fees
FROM course;""",
                    },
                    {
                        "id": '3.13',
                        "title": 'Total payment collected',
                        "sql": """SELECT SUM(amount) AS total_collected
FROM payment;""",
                    },
                    {
                        "id": '3.14',
                        "title": 'Count students department-wise',
                        "sql": """SELECT d.dept_name, COUNT(s.student_id) AS student_count
FROM department d
LEFT JOIN student s ON s.dept_id = d.dept_id
GROUP BY d.dept_id, d.dept_name
ORDER BY d.dept_id;""",
                    },
                    {
                        "id": '3.15',
                        "title": 'Average salary department-wise',
                        "sql": """SELECT d.dept_name, ROUND(AVG(f.salary), 2) AS average_salary
FROM faculty f
JOIN department d ON d.dept_id = f.dept_id
GROUP BY d.dept_id, d.dept_name
ORDER BY average_salary DESC;""",
                    },
                ],
            },
        ],
    },
    {
        "id": 'task4',
        "number": 4,
        "title": 'JOIN Operations',
        "subtitle": 'Inner, outer and anti joins',
        "kind": 'select',
        "items": [
            {
                "id": '4.1',
                "title": 'Student names with their department names',
                "sql": """SELECT s.student_name, d.dept_name
FROM student s
INNER JOIN department d ON d.dept_id = s.dept_id
ORDER BY d.dept_name, s.student_name;""",
            },
            {
                "id": '4.2',
                "title": 'Course names with their department names',
                "sql": """SELECT c.course_name, d.dept_name
FROM course c
INNER JOIN department d ON d.dept_id = c.dept_id
ORDER BY d.dept_name, c.course_name;""",
            },
            {
                "id": '4.3',
                "title": 'Faculty names with their department names',
                "sql": """SELECT f.full_name, d.dept_name
FROM faculty f
INNER JOIN department d ON d.dept_id = f.dept_id
ORDER BY d.dept_name, f.full_name;""",
            },
            {
                "id": '4.4',
                "title": 'Student names with their enrolled course names',
                "sql": """SELECT s.student_name, c.course_name
FROM student s
JOIN enrollment e ON e.student_id = s.student_id
JOIN course c     ON c.course_id  = e.course_id
ORDER BY s.student_name, c.course_name;""",
            },
            {
                "id": '4.5',
                "title": 'Student names, course names and enrollment dates',
                "sql": """SELECT s.student_name, c.course_name, e.enrollment_date
FROM student s
JOIN enrollment e ON e.student_id = s.student_id
JOIN course c     ON c.course_id  = e.course_id
ORDER BY e.enrollment_date;""",
            },
            {
                "id": '4.6',
                "title": 'Student names with their payment details',
                "sql": """SELECT s.student_name, p.payment_id, p.amount, p.payment_date, p.payment_mode
FROM student s
JOIN payment p ON p.student_id = s.student_id
ORDER BY s.student_name, p.payment_date;""",
            },
            {
                "id": '4.7',
                "title": 'All departments, including those with no students',
                "sql": """SELECT d.dept_id, d.dept_name, s.student_name
FROM department d
LEFT OUTER JOIN student s ON s.dept_id = d.dept_id
ORDER BY d.dept_id, s.student_name;""",
            },
            {
                "id": '4.8',
                "title": 'Students who have not enrolled in any course',
                "sql": """SELECT s.student_id, s.student_name, s.email
FROM student s
LEFT JOIN enrollment e ON e.student_id = s.student_id
WHERE e.enrollment_id IS NULL;""",
            },
            {
                "id": '4.9',
                "title": 'Courses in which no students are enrolled',
                "sql": """SELECT c.course_id, c.course_name, c.fees
FROM course c
LEFT JOIN enrollment e ON e.course_id = c.course_id
WHERE e.enrollment_id IS NULL;""",
            },
            {
                "id": '4.10',
                "title": 'Student name, course name and payment amount',
                "sql": """SELECT s.student_name, c.course_name, p.amount AS payment_amount
FROM student s
JOIN enrollment e ON e.student_id = s.student_id
JOIN course c     ON c.course_id  = e.course_id
JOIN payment p    ON p.student_id = s.student_id
ORDER BY s.student_name, c.course_name, p.amount;""",
                "note": 'Payments are recorded per student, not per course, so a student with two courses and two payments appears in 2 x 2 = 4 rows.',
            },
        ],
    },
    {
        "id": 'task5',
        "number": 5,
        "title": 'Subqueries',
        "subtitle": 'Nested and correlated queries',
        "kind": 'select',
        "items": [
            {
                "id": '5.1',
                "title": 'Students in the department with the most students',
                "sql": """SELECT *
FROM student
WHERE dept_id IN (
    SELECT dept_id
    FROM student
    GROUP BY dept_id
    HAVING COUNT(*) = (SELECT MAX(cnt)
                       FROM (SELECT COUNT(*) AS cnt FROM student GROUP BY dept_id) t)
)
ORDER BY student_id;""",
            },
            {
                "id": '5.2',
                "title": 'Faculty earning more than the average salary',
                "sql": """SELECT *
FROM faculty
WHERE salary > (SELECT AVG(salary) FROM faculty)
ORDER BY salary DESC;""",
            },
            {
                "id": '5.3',
                "title": 'Courses with fees above the average course fees',
                "sql": """SELECT *
FROM course
WHERE fees > (SELECT AVG(fees) FROM course)
ORDER BY fees DESC;""",
            },
            {
                "id": '5.4',
                "title": 'Students enrolled in the most expensive course',
                "sql": """SELECT *
FROM student
WHERE student_id IN (
    SELECT student_id
    FROM enrollment
    WHERE course_id IN (SELECT course_id
                        FROM course
                        WHERE fees = (SELECT MAX(fees) FROM course))
)
ORDER BY student_id;""",
            },
            {
                "id": '5.5',
                "title": 'Second-highest faculty salary',
                "sql": """SELECT MAX(salary) AS second_highest_salary
FROM faculty
WHERE salary < (SELECT MAX(salary) FROM faculty);""",
            },
            {
                "id": '5.6',
                "title": 'Students who paid more than the average payment',
                "sql": """SELECT *
FROM student
WHERE student_id IN (
    SELECT student_id
    FROM payment
    WHERE amount > (SELECT AVG(amount) FROM payment)
)
ORDER BY student_id;""",
            },
            {
                "id": '5.7',
                "title": 'Departments with average faculty salary above ₹40,000',
                "sql": """SELECT d.*,
       (SELECT ROUND(AVG(salary), 2) FROM faculty f WHERE f.dept_id = d.dept_id) AS avg_faculty_salary
FROM department d
WHERE d.dept_id IN (
    SELECT dept_id
    FROM faculty
    GROUP BY dept_id
    HAVING AVG(salary) > 40000
)
ORDER BY avg_faculty_salary DESC;""",
            },
            {
                "id": '5.8',
                "title": 'Students in the same course as student ID 101',
                "sql": """SELECT *
FROM student
WHERE student_id IN (
    SELECT student_id
    FROM enrollment
    WHERE course_id IN (SELECT course_id FROM enrollment WHERE student_id = 101)
)
AND student_id <> 101
ORDER BY student_id;""",
            },
            {
                "id": '5.9',
                "title": 'Courses with more enrollments than the average per course',
                "sql": """SELECT c.course_id, c.course_name, COUNT(*) AS enrollments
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
ORDER BY enrollments DESC;""",
                "note": 'The average counts every course, including those with zero enrollments.',
            },
            {
                "id": '5.10',
                "title": 'Students who have not made any payments',
                "sql": """SELECT *
FROM student
WHERE student_id NOT IN (SELECT student_id FROM payment WHERE student_id IS NOT NULL)
ORDER BY student_id;""",
                "note": 'The IS NOT NULL filter protects NOT IN: a single NULL in the subquery would make it return no rows.',
            },
        ],
    },
    {
        "id": 'task6',
        "number": 6,
        "title": 'Advanced SQL',
        "subtitle": 'Grouping, ranking and reporting',
        "kind": 'select',
        "items": [
            {
                "id": '6.1',
                "title": 'Department-wise student count, descending',
                "sql": """SELECT d.dept_name, COUNT(s.student_id) AS student_count
FROM department d
LEFT JOIN student s ON s.dept_id = d.dept_id
GROUP BY d.dept_name
ORDER BY student_count DESC, d.dept_name;""",
            },
            {
                "id": '6.2',
                "title": 'Top 3 highest-paid faculty members',
                "sql": """SELECT faculty_id, full_name, salary
FROM faculty
ORDER BY salary DESC
FETCH FIRST 3 ROWS ONLY;   -- same syntax as Oracle 12c+, LIMIT 3 also works""",
            },
            {
                "id": '6.3',
                "title": 'Total fees collected course-wise',
                "sql": """SELECT c.course_name,
       c.fees,
       COUNT(e.enrollment_id)          AS enrolled_students,
       COUNT(e.enrollment_id) * c.fees AS total_fees
FROM course c
LEFT JOIN enrollment e ON e.course_id = c.course_id AND e.status <> 'Dropped'
GROUP BY c.course_id, c.course_name, c.fees
ORDER BY total_fees DESC;""",
                "note": 'PAYMENT has no course column, so course-wise fees are the course fee multiplied by its non-dropped enrollments.',
            },
            {
                "id": '6.4',
                "title": 'Monthly payment collection',
                "sql": """SELECT TO_CHAR(DATE_TRUNC('month', payment_date), 'Mon YYYY') AS month,
       COUNT(*)    AS payments,
       SUM(amount) AS total_collected
FROM payment
GROUP BY DATE_TRUNC('month', payment_date)
ORDER BY DATE_TRUNC('month', payment_date);""",
            },
            {
                "id": '6.5',
                "title": 'Students enrolled in more than one course',
                "sql": """SELECT s.student_id, s.student_name, COUNT(e.course_id) AS courses
FROM student s
JOIN enrollment e ON e.student_id = s.student_id
GROUP BY s.student_id, s.student_name
HAVING COUNT(DISTINCT e.course_id) > 1
ORDER BY courses DESC, s.student_name;""",
            },
            {
                "id": '6.6',
                "title": 'Department with the highest total faculty salary',
                "sql": """SELECT d.dept_name, SUM(f.salary) AS total_salary
FROM faculty f
JOIN department d ON d.dept_id = f.dept_id
GROUP BY d.dept_name
ORDER BY total_salary DESC
FETCH FIRST 1 ROW WITH TIES;""",
            },
        ],
    },
]

# Flatten sections into a single items list (each item remembers its section)
for _t in TASKS:
    if "sections" in _t:
        _t["items"] = [{**i, "section": s["title"]} for s in _t["sections"] for i in s["items"]]


def find_item(item_id):
    """Return (task, item) for a task item id such as '3.4', or (None, None)."""
    for task in TASKS:
        for item in task["items"]:
            if item["id"] == item_id:
                return task, item
    return None, None
