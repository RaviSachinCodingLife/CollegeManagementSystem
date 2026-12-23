-- =====================================================================
--  College Management System  |  Task 2 - DML Operations (PostgreSQL)
--  6 departments, 18 students, 10 courses, 8 faculty,
--  23 enrollments, 22 payments.
--  The data is shaped so that every query in Tasks 3-6 returns
--  something meaningful (a department with no students, students with
--  no enrollment, courses with no enrollment, students who never paid).
-- =====================================================================

-- ---------------------------------------------------------------------
-- DEPARTMENT (at least 5)
-- ---------------------------------------------------------------------
INSERT INTO department (dept_id, dept_name, location) VALUES
    (1, 'Computer',    'Pune'),
    (2, 'Electronics', 'Mumbai'),
    (3, 'Mechanical',  'Nashik'),
    (4, 'Civil',       'Nagpur'),
    (5, 'Electrical',  'Aurangabad'),
    (6, 'Commerce',    'Pune');          -- has no students (for LEFT JOIN demo)

-- ---------------------------------------------------------------------
-- STUDENT (at least 15)
-- ---------------------------------------------------------------------
INSERT INTO student (student_id, student_name, gender, dob, email, dept_id) VALUES
    (101, 'Aarav Sharma',      'Male',   DATE '2003-05-14', 'aarav.sharma@college.edu',   1),
    (102, 'Ananya Patil',      'Female', DATE '2004-02-20', 'ananya.patil@college.edu',   1),
    (103, 'Rohan Deshmukh',    'Male',   DATE '2003-11-02', 'rohan.deshmukh@college.edu', 2),
    (104, 'Sneha Kulkarni',    'Female', DATE '2004-07-09', 'sneha.kulkarni@college.edu', 1),
    (105, 'Vikram Joshi',      'Male',   DATE '2002-12-25', 'vikram.joshi@college.edu',   3),
    (106, 'Priya Nair',        'Female', DATE '2004-03-18', 'priya.nair@college.edu',     2),
    (107, 'Aditya Kumar',      'Male',   DATE '2005-01-10', 'aditya.kumar@college.edu',   1),
    (108, 'Kavya Reddy',       'Female', DATE '2003-08-30', 'kavya.reddy@college.edu',    4),
    (109, 'Arjun Mehta',       'Male',   DATE '2004-10-05', 'arjun.mehta@college.edu',    3),
    (110, 'Isha Gupta',        'Female', DATE '2003-04-22', 'isha.gupta@college.edu',     5),
    (111, 'Neha Singh',        'Female', DATE '2004-06-12', 'neha.singh@college.edu',     1),
    (112, 'Rahul Verma',       'Male',   DATE '2003-09-17', 'rahul.verma@college.edu',    2),
    (113, 'Meera Iyer',        'Female', DATE '2005-02-28', 'meera.iyer@college.edu',     4),
    (114, 'Siddharth Rao',     'Male',   DATE '2002-07-07', 'siddharth.rao@college.edu',  3),
    (115, 'Tanvi Shah',        'Female', DATE '2004-11-19', 'tanvi.shah@college.edu',     5),
    (116, 'Amit Pawar',        'Male',   DATE '2003-01-03', 'amit.pawar@college.edu',     4),
    (117, 'Pooja Jadhav',      'Female', DATE '2004-12-01', 'pooja.jadhav@college.edu',   1),
    (118, 'Karan Bhosale',     'Male',   DATE '2003-06-26', 'karan.bhosale@college.edu',  2);

-- ---------------------------------------------------------------------
-- COURSE (at least 8)
-- ---------------------------------------------------------------------
INSERT INTO course (course_id, course_name, duration, fees, dept_id) VALUES
    (201, 'Data Structures and Algorithms',       6, 35000.00, 1),
    (202, 'Full Stack Web Development',           6, 45000.00, 1),
    (203, 'Database Management with SQL',         4, 28000.00, 1),
    (204, 'Embedded Systems',                     5, 32000.00, 2),
    (205, 'VLSI Design',                          6, 52000.00, 2),
    (206, 'AutoCAD and SolidWorks',               3, 22000.00, 3),
    (207, 'Structural Analysis and Design',       4, 26000.00, 4),
    (208, 'Power Systems and Smart Grids',        4, 30000.00, 5),   -- no enrollments
    (209, 'Machine Learning Fundamentals',        6, 55000.00, 1),   -- most expensive
    (210, 'Financial Accounting',                 3, 18000.00, 6);   -- no enrollments

-- ---------------------------------------------------------------------
-- FACULTY (at least 5)   (column was renamed to full_name in Task 1)
-- ---------------------------------------------------------------------
INSERT INTO faculty (faculty_id, full_name, salary, joining_date, dept_id) VALUES
    (301, 'Dr. Suresh Kulkarni',    85000.00, DATE '2012-06-15', 1),
    (302, 'Prof. Anjali Deshpande', 62000.00, DATE '2015-07-01', 1),
    (303, 'Dr. Ramesh Iyer',        58000.00, DATE '2014-01-10', 2),
    (304, 'Prof. Kiran Patil',      45000.00, DATE '2018-08-20', 3),
    (305, 'Prof. Sunita Rao',       38000.00, DATE '2020-06-01', 4),
    (306, 'Dr. Manoj Verma',        72000.00, DATE '2011-03-12', 5),
    (307, 'Prof. Leena Shah',       35000.00, DATE '2021-07-15', 6),
    (308, 'Prof. Nikhil Joshi',     52000.00, DATE '2017-09-01', 2);

-- ---------------------------------------------------------------------
-- ENROLLMENT (at least 20)
-- Rows that omit status pick up the DEFAULT 'Active' added in Task 1.
-- Students 115 and 118 are intentionally not enrolled anywhere.
-- ---------------------------------------------------------------------
INSERT INTO enrollment (enrollment_id, student_id, course_id, enrollment_date, status) VALUES
    (401, 101, 201, DATE '2025-07-01', 'Active'),
    (402, 101, 209, DATE '2025-07-05', 'Active'),
    (403, 102, 201, DATE '2025-07-02', 'Active'),
    (404, 102, 203, DATE '2025-07-10', 'Completed'),
    (405, 103, 204, DATE '2025-07-03', 'Active'),
    (406, 104, 202, DATE '2025-07-04', 'Active'),
    (407, 104, 201, DATE '2025-08-01', 'Active'),
    (408, 105, 206, DATE '2025-07-06', 'Completed'),
    (409, 106, 205, DATE '2025-07-07', 'Active'),
    (410, 107, 209, DATE '2025-07-08', 'Active'),
    (411, 107, 202, DATE '2025-08-12', 'Active'),
    (412, 108, 207, DATE '2025-07-09', 'Active'),
    (413, 109, 206, DATE '2025-07-11', 'Active'),
    (414, 110, 203, DATE '2025-07-12', 'Dropped'),
    (415, 111, 209, DATE '2025-07-13', 'Active'),
    (416, 111, 201, DATE '2025-09-01', 'Active'),
    (417, 112, 204, DATE '2025-07-14', 'Active'),
    (418, 113, 207, DATE '2025-07-15', 'Completed');

-- These rows rely on the DEFAULT value for status
INSERT INTO enrollment (enrollment_id, student_id, course_id, enrollment_date) VALUES
    (419, 114, 206, DATE '2025-07-16'),
    (420, 116, 207, DATE '2025-07-17'),
    (421, 117, 202, DATE '2025-07-18'),
    (422, 117, 203, DATE '2025-08-20'),
    (423, 103, 205, DATE '2025-09-05');

-- ---------------------------------------------------------------------
-- PAYMENT (at least 15)
-- Students 113, 115 and 118 have not paid anything.
-- ---------------------------------------------------------------------
INSERT INTO payment (payment_id, student_id, amount, payment_date, payment_mode) VALUES
    (501, 101, 35000.00, DATE '2025-07-01', 'UPI'),
    (502, 101, 27500.00, DATE '2025-08-05', 'Card'),
    (503, 102, 35000.00, DATE '2025-07-02', 'Net Banking'),
    (504, 102, 28000.00, DATE '2025-07-10', 'Cash'),
    (505, 103, 32000.00, DATE '2025-07-03', 'UPI'),
    (506, 104, 45000.00, DATE '2025-07-04', 'Card'),
    (507, 105, 22000.00, DATE '2025-07-06', 'Cash'),
    (508, 106, 26000.00, DATE '2025-07-07', 'UPI'),
    (509, 107, 55000.00, DATE '2025-07-08', 'Net Banking'),
    (510, 107, 45000.00, DATE '2025-08-12', 'UPI'),
    (511, 108, 26000.00, DATE '2025-07-09', 'Card'),
    (512, 109, 22000.00, DATE '2025-07-11', 'UPI'),
    (513, 110, 14000.00, DATE '2025-07-12', 'Cash'),
    (514, 111, 55000.00, DATE '2025-07-13', 'Card'),
    (515, 112, 32000.00, DATE '2025-07-14', 'UPI'),
    (516, 114, 11000.00, DATE '2025-07-16', 'Cash'),
    (517, 116, 26000.00, DATE '2025-07-17', 'Net Banking'),
    (518, 117, 45000.00, DATE '2025-07-18', 'UPI'),
    (519, 106, 26000.00, DATE '2025-09-10', 'UPI'),
    (520, 111, 17500.00, DATE '2025-09-15', 'Net Banking'),
    (521, 117, 28000.00, DATE '2025-08-20', 'Card'),
    (522, 103, 26000.00, DATE '2025-10-02', 'UPI');
