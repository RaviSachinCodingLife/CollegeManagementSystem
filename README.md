# College Management System (SQL Mini Project)

The full SQL mini project (6 tables, DDL, DML, SELECT, JOIN, subqueries and
advanced SQL) built on **PostgreSQL**, with a **Python (FastAPI)** backend
and a glass-style web interface that runs every task live against your own
database.

![stack](https://img.shields.io/badge/PostgreSQL-12%2B-336791) ![stack](https://img.shields.io/badge/Python-3.9%2B-3776AB) ![stack](https://img.shields.io/badge/FastAPI-psycopg%203-009688)

---

## What's inside

| Screen | What it does |
| --- | --- |
| **Dashboard** | KPI cards and charts: monthly fee collection, payment modes, students per department, popular courses, enrollment status, faculty salary, recent payments. |
| **Project Tasks** | All **64 requirements** from the document, grouped as Task 1 to Task 6. Hover an item to preview its SQL. Click it to run it and see the result live. Switch the result between **Table**, **Chart**, **JSON** and a big-number **Value** view, filter rows, and copy or download them as CSV. Task 1 and 2 items show the statement plus a verification query that proves the step was applied. Progress ticks are remembered. |
| **Data Explorer** | Browse every table with server-side paging, sorting and search across all columns. Tabs for Structure (types, PK, FK, UNIQUE, NOT NULL, DEFAULT, comments), Constraints and the reconstructed DDL. |
| **ER Diagram** | Live entity-relationship diagram read from the catalog. Drag tables, zoom, pan, highlight relationships, export as SVG. |
| **SQL Playground** | Syntax-highlighted editor with line numbers. **Run** (Ctrl+Enter), **Preview / dry run** (Ctrl+Shift+Enter) and **Explain**. Every statement is classified as read only, changes data or changes structure, with warnings for DROP, TRUNCATE, or UPDATE/DELETE without WHERE. Anything that changes data shows a preview first and asks for confirmation. Includes a schema browser, sample snippets and query history. |
| **Setup & Files** | Connection status, a one-click "create tables and load data" (or reset), and a viewer for every SQL file. |

### How the previews work
* **Result preview**: every task result renders immediately as a table, and as a chart when the result has a text column and a number column.
* **Dry-run preview**: the playground runs your SQL inside a transaction, records the row counts and columns of every table before and after, then **rolls back**. You see the rows that would be affected (including `RETURNING` output) and a diff such as `payment 22 → 20 (−2)` or `student + mobile_no varchar(15)`. Nothing is saved until you press **Apply**.
* **Explain preview**: `EXPLAIN (ANALYZE, BUFFERS)` runs inside a rolled-back transaction and is drawn as a plan tree with timings.

---

## Requirements

* **PostgreSQL 12 or newer**, running on your computer (or any server you can reach)
* **Python 3.9 or newer**

---

## Setup (about 3 minutes)

### 1. Create an empty database

With psql:

```bash
psql -U postgres -c "CREATE DATABASE college_db;"
```

Or in **pgAdmin**: right-click *Databases* → *Create* → *Database…* → name it `college_db`.

### 2. Install the Python packages

```bash
cd college-management-system
python -m venv .venv

# Windows
.venv\Scripts\activate
# macOS / Linux
source .venv/bin/activate

pip install -r requirements.txt
```

### 3. Point the app at your database

Copy `.env.example` to `.env` and put in your own PostgreSQL user and password:

```bash
# Windows
copy .env.example .env
# macOS / Linux
cp .env.example .env
```

```ini
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/college_db
```

No credentials are stored in the code. If your password contains special
characters such as `@`, `#` or `/`, URL-encode them (for example `@` becomes `%40`).
You can also leave `DATABASE_URL` empty and use the standard `PGHOST`,
`PGPORT`, `PGUSER`, `PGPASSWORD` and `PGDATABASE` variables instead.

### 4. Create the tables and load the sample data

Choose one:

```bash
python setup_db.py
```

or start the app (step 5) and click **Setup & Files → Create tables and load data**,

or run the SQL files yourself in psql / pgAdmin, in this order:

```bash
psql -U postgres -d college_db -f sql/01_schema.sql
psql -U postgres -d college_db -f sql/02_seed.sql
psql -U postgres -d college_db -f sql/03_backup_tasks.sql
```

### 5. Start the app

```bash
python run.py
```

Open **http://127.0.0.1:8000** in your browser.
The interactive API documentation is at **http://127.0.0.1:8000/api/docs**.

The Python backend serves the web pages itself, so you do not need VS Code
Live Server. (If you do open `frontend/index.html` with Live Server, the page
now finds the backend on port 8000 by itself, as long as `python run.py` is running.
For another port add `?api=http://127.0.0.1:8001` to the page address once.)

Always run commands from the project folder (the one with `run.py`), not from
`backend/`. To auto-restart on code changes use `python run.py --reload`.

---

## Project structure

```
college-management-system/
├── backend/
│   ├── app.py          FastAPI routes (API + serves the frontend)
│   ├── db.py           connection pool, SQL splitter, statement classifier, dry-run diff
│   └── queries.py      every task from the document (SQL, notes, verification queries)
├── frontend/
│   ├── index.html
│   ├── css/styles.css  glass theme (dark and light)
│   └── js/             app.js (screens), components.js (grid, charts), util.js
├── sql/
│   ├── 01_schema.sql        Task 1: CREATE TABLE + constraints + ALTERs + comments + UNUSED column
│   ├── 02_seed.sql          Task 2: 6 departments, 18 students, 10 courses, 8 faculty, 23 enrollments, 22 payments
│   ├── 03_backup_tasks.sql  Task 1: VACUUM FULL, CTAS backup, empty copy, rename, drop
│   └── 04_queries.sql       Tasks 3–6: every query, ready to run in psql or pgAdmin
├── run.py              starts the server
├── setup_db.py         builds the database from the SQL files
├── export_sql.py       regenerates sql/04_queries.sql from backend/queries.py
├── requirements.txt
└── .env.example
```

---

## Oracle to PostgreSQL notes

The document is written for Oracle. Here is how each Oracle-only item maps to PostgreSQL:

| Oracle | PostgreSQL used here |
| --- | --- |
| `NUMBER(5)`, `NUMBER(8,2)` | `NUMERIC(5)`, `NUMERIC(8,2)` |
| `VARCHAR2(n)` | `VARCHAR(n)` |
| `ALTER TABLE … MODIFY col VARCHAR2(60)` | `ALTER TABLE … ALTER COLUMN col TYPE VARCHAR(60)` |
| `ALTER TABLE … MODIFY status DEFAULT 'Active'` | `ALTER TABLE … ALTER COLUMN status SET DEFAULT 'Active'` |
| `SET UNUSED (mobile_no)` | `DROP COLUMN mobile_no`. PostgreSQL only marks the column as dropped in the catalog (`attisdropped`), which is what SET UNUSED does. |
| `DROP UNUSED COLUMNS` | `VACUUM FULL student` rewrites the table and reclaims the space. |
| `CREATE TABLE … AS SELECT … WHERE 1 = 2` | identical |
| `FETCH FIRST n ROWS ONLY` | identical (PostgreSQL also supports it) |

Interpretation choices:
* The CTAS backup runs **after** the sample data is loaded (in `03_backup_tasks.sql`) so the backup holds rows. The backup is renamed to `student_archive`.
* **6.3 "total fees collected course-wise"**: PAYMENT has no course column, so this is the course fee multiplied by its non-dropped enrollments.
* **4.10 "student, course and payment amount"**: payments belong to students, not courses, so a student with 2 courses and 2 payments appears in 4 rows. A note explains this in the app.
* The sample data is shaped so every query returns something meaningful: Commerce has no students, students 115 and 118 never enrolled, courses 208 and 210 have no enrollments, and students 113, 115 and 118 never paid.

---

## Configuration (.env)

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | (empty) | `postgresql://user:password@host:port/database` |
| `HOST` | `127.0.0.1` | Address the web server listens on. Keep it local: the playground can run any SQL. |
| `PORT` | `8000` | Web server port |
| `DATABASE_SSL` | `false` | Set to `true` for hosted databases that require SSL |
| `STATEMENT_TIMEOUT_MS` | `15000` | Cancels any single statement that runs longer |
| `RELOAD` | `false` | `true` restarts the server when Python files change (development) |

---

## Troubleshooting

| Message | Fix |
| --- | --- |
| `password authentication failed` | Wrong user or password in `DATABASE_URL`. |
| `database "college_db" does not exist` | Do step 1 first. |
| `Connection refused` | PostgreSQL is not running, or the port is not 5432. |
| Dashboard says "The database is empty" | Run `python setup_db.py` or use the Setup screen. |
| `relation "student" does not exist` in pgAdmin | You are connected to a different database than `college_db`. |
| Port 8000 already in use, or `[WinError 10013] An attempt was made to access a socket in a way forbidden` | Another program is using port 8000, or Windows has reserved it (Hyper-V, WSL, Docker). `python run.py` now checks this and suggests a free port: run `python run.py --port 8001` or set `PORT=8001` in `.env`. Run `netsh interface ipv4 show excludedportrange protocol=tcp` to see reserved ports. |
| `ModuleNotFoundError: No module named 'backend'` | You ran uvicorn from inside `backend/`. Go back to the project folder and use `python run.py`. |
| Page shows "Cannot reach the Python backend" or `Server returned 404` | The page was opened without the backend (for example through Live Server on port 5500). Start `python run.py` and open http://127.0.0.1:8000. |

## API overview

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | connection details and whether the tables exist |
| GET | `/api/tasks` | the full task catalog |
| POST | `/api/tasks/{id}/run` | run one task in a read-only transaction |
| POST | `/api/query` | `{"sql": "...", "mode": "analyze" \| "preview" \| "explain" \| "run", "confirmed": true}` |
| GET | `/api/tables`, `/api/tables/{name}` | table list, and one table's columns, constraints and paged rows |
| GET | `/api/schema` | every table with columns and foreign keys (for the ER diagram) |
| GET | `/api/stats` | dashboard numbers |
| GET | `/api/sql-files` | contents of `sql/*.sql` |
| POST | `/api/setup` | `{"confirm": "RESET"}` rebuilds the project tables |
