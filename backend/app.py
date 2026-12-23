"""
College Management System  |  Python API (FastAPI + psycopg 3)

Run from the project folder (not from backend/):
       python run.py   (or)   python run.py --reload
"""
import os
from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")

import psycopg  # noqa: E402
from fastapi import Body, FastAPI, Query, Request  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402
from fastapi.responses import FileResponse, JSONResponse  # noqa: E402
from fastapi.staticfiles import StaticFiles  # noqa: E402

from . import db  # noqa: E402
from .queries import TASKS, find_item  # noqa: E402

FRONTEND = ROOT / "frontend"
CORE_TABLES = ["department", "student", "course", "faculty", "enrollment", "payment"]


@asynccontextmanager
async def lifespan(_app):
    try:
        with db.connection() as conn:
            name = db.query(conn, "SELECT current_database() AS db")[0]["db"]
        print(f'  Connected to PostgreSQL database "{name}"')
    except Exception as err:  # noqa: BLE001
        print(f"  Could not connect to PostgreSQL yet: {db.pg_error(err)['error']}")
        print("  Check DATABASE_URL in your .env file.")
    yield
    db.close_pool()


app = FastAPI(title="College Management System API", version="1.0.0", lifespan=lifespan,
              docs_url="/api/docs", redoc_url=None, openapi_url="/api/openapi.json")

# Let the page call the API even when it is opened from another local origin,
# e.g. VS Code Live Server (http://127.0.0.1:5500) or a file:// path.
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"^(https?://(localhost|127\.0\.0\.1|\[::1\])(:\d+)?|null)$",
    allow_methods=["*"],
    allow_headers=["*"],
)


class ApiError(Exception):
    def __init__(self, status: int, payload: dict):
        self.status = status
        self.payload = payload


@app.exception_handler(ApiError)
async def _api_error(_req: Request, exc: ApiError):
    return JSONResponse(exc.payload, status_code=exc.status)


@app.exception_handler(psycopg.Error)
async def _pg_error(_req: Request, exc: psycopg.Error):
    return JSONResponse(db.pg_error(exc), status_code=400)


@app.exception_handler(Exception)
async def _any_error(_req: Request, exc: Exception):
    return JSONResponse(db.pg_error(exc), status_code=500)


def core_table_count(conn) -> int:
    return db.query(conn, """SELECT COUNT(*)::int AS n FROM information_schema.tables
                             WHERE table_schema = current_schema() AND table_name = ANY(%s)""", (CORE_TABLES,))[0]["n"]


# ---------------------------------------------------------------------
# Health / connection info
# ---------------------------------------------------------------------
@app.get("/api/health")
def health():
    try:
        with db.connection() as conn:
            info = db.query(conn, """
                SELECT current_database() AS database, current_user AS "user", current_schema() AS schema,
                       split_part(version(), ',', 1) AS version,
                       inet_server_addr()::text AS host, inet_server_port() AS port""")[0]
            n = core_table_count(conn)
        return {"connected": True, **info, "ready": n == len(CORE_TABLES), "coreTables": n}
    except Exception as err:  # noqa: BLE001
        return {"connected": False, **db.pg_error(err)}


# ---------------------------------------------------------------------
# Task catalog and runner
# ---------------------------------------------------------------------
@app.get("/api/tasks")
def list_tasks():
    return TASKS


@app.post("/api/tasks/{item_id}/run")
def run_task(item_id: str):
    task, item = find_item(item_id)
    if not item:
        raise ApiError(404, {"error": "Unknown task"})
    sql = item["sql"] if task["kind"] == "select" else item["verify"]
    with db.connection() as conn:
        # Task queries are read-only; enforce that at the database level too
        conn.execute("BEGIN READ ONLY")
        try:
            results = db.run_statements(conn, db.split_sql(sql))
        finally:
            conn.execute("ROLLBACK")
    return {"id": item["id"], "sql": sql, "results": results, "verify": task["kind"] != "select"}


# ---------------------------------------------------------------------
# SQL playground
#   mode = analyze  -> classify statements only
#   mode = preview  -> dry run inside a transaction that is rolled back,
#                      returning results plus a before/after diff
#   mode = explain  -> EXPLAIN ANALYZE plan (rolled back)
#   mode = run      -> execute for real (writes need confirmed: true)
# ---------------------------------------------------------------------
@app.post("/api/query")
def run_query(body: dict = Body(...)):
    sql = str(body.get("sql") or "")
    mode = body.get("mode") or "run"
    statements = db.split_sql(sql)
    if not statements:
        raise ApiError(400, {"error": "Nothing to run: the editor is empty."})
    analysis = [{"sql": s, **db.classify(s)} for s in statements]
    changes_data = any(a["kind"] != "read" for a in analysis)

    if mode == "analyze":
        return {"analysis": analysis, "changesData": changes_data}

    if mode == "run" and changes_data and not body.get("confirmed"):
        raise ApiError(409, {"needsConfirmation": True, "analysis": analysis,
                             "error": "This SQL changes the database. Preview it first, then confirm."})

    with db.connection() as conn:
        if mode == "preview":
            bad = next((a for a in analysis if a["command"] in ("VACUUM", "BEGIN", "COMMIT", "START")), None)
            if bad:
                raise ApiError(400, {"error": f"{bad['command']} cannot run inside the preview transaction, so it cannot be previewed.",
                                     "analysis": analysis})
            conn.execute("BEGIN")
            try:
                before = db.snapshot(conn)
                try:
                    results = db.run_statements(conn, statements)
                except psycopg.Error as err:
                    conn.execute("ROLLBACK")
                    raise ApiError(400, {**db.pg_error(err), "analysis": analysis, "previewFailed": True})
                after = db.snapshot(conn)
            finally:
                if conn.info.transaction_status != psycopg.pq.TransactionStatus.IDLE:
                    conn.execute("ROLLBACK")
            return {"mode": mode, "analysis": analysis, "results": results,
                    "changes": db.diff_snapshots(before, after), "rolledBack": True}

        if mode == "explain":
            target = statements[-1]
            if db.classify(target)["kind"] not in ("read", "write"):
                raise ApiError(400, {"error": "EXPLAIN works on SELECT, INSERT, UPDATE and DELETE statements."})
            conn.execute("BEGIN")
            try:
                for s in statements[:-1]:
                    conn.execute(s)
                row = conn.execute(f"EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) {target}").fetchone()
            finally:
                conn.execute("ROLLBACK")
            plan = row[0]
            if isinstance(plan, str):
                import json
                plan = json.loads(plan)
            return {"mode": mode, "sql": target, "plan": plan[0]}

        results = db.run_statements(conn, statements)
        return {"mode": "run", "analysis": analysis, "results": results}


# ---------------------------------------------------------------------
# Table browser / schema
# ---------------------------------------------------------------------
def list_tables(conn) -> list:
    rows = db.query(conn, """
        SELECT c.relname AS name,
               obj_description(c.oid, 'pg_class') AS comment,
               (SELECT COUNT(*) FROM pg_attribute a
                 WHERE a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped)::int AS column_count,
               c.reltuples::bigint AS estimated_rows
        FROM pg_class c
        WHERE c.relkind IN ('r', 'p') AND c.relnamespace = current_schema()::regnamespace
        ORDER BY c.relname""")
    for t in rows:
        if t["estimated_rows"] < 200000:
            t["rows"] = db.query(conn, f"SELECT COUNT(*)::int AS n FROM {db.quote_ident(t['name'])}")[0]["n"]
        else:
            t["rows"] = t["estimated_rows"]
        t["core"] = t["name"] in CORE_TABLES
    return rows


TYPE_NAMES = {"p": "PRIMARY KEY", "f": "FOREIGN KEY", "u": "UNIQUE", "c": "CHECK", "x": "EXCLUDE", "n": "NOT NULL"}


def table_meta(conn, name: str) -> dict:
    reg = db.quote_ident(name)
    cols = db.query(conn, """
        SELECT a.attnum AS position, a.attname AS name, format_type(a.atttypid, a.atttypmod) AS type,
               a.attnotnull AS not_null, pg_get_expr(d.adbin, d.adrelid) AS default_value,
               col_description(a.attrelid, a.attnum) AS comment
        FROM pg_attribute a
        LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
        WHERE a.attrelid = %s::regclass AND a.attnum > 0 AND NOT a.attisdropped
        ORDER BY a.attnum""", (reg,))
    cons = db.query(conn, """
        SELECT conname AS name, contype::text AS type, pg_get_constraintdef(oid) AS definition,
               NULLIF(confrelid, 0)::regclass::text AS references_table,
               ARRAY(SELECT attname::text FROM pg_attribute WHERE attrelid = conrelid AND attnum = ANY(conkey)) AS columns
        FROM pg_constraint WHERE conrelid = %s::regclass ORDER BY contype, conname""", (reg,))
    for c in cons:
        c["type"] = TYPE_NAMES.get(c["type"], c["type"])
    pk = [col for c in cons if c["type"] == "PRIMARY KEY" for col in c["columns"]]
    fks = [c for c in cons if c["type"] == "FOREIGN KEY"]
    for col in cols:
        col["primary_key"] = col["name"] in pk
        col["foreign_key"] = next((f["references_table"] for f in fks if col["name"] in f["columns"]), None)
        col["unique"] = any(k["type"] == "UNIQUE" and col["name"] in k["columns"] for k in cons)
    return {"name": name, "columns": cols, "constraints": cons}


@app.get("/api/tables")
def tables():
    with db.connection() as conn:
        return list_tables(conn)


@app.get("/api/schema")
def schema():
    with db.connection() as conn:
        return [{**t, **table_meta(conn, t["name"])} for t in list_tables(conn)]


@app.get("/api/tables/{name}")
def table_detail(name: str, limit: int = Query(25), offset: int = Query(0),
                 sort: str = Query(""), dir: str = Query("asc"), q: str = Query("")):
    with db.connection() as conn:
        table = next((t for t in list_tables(conn) if t["name"] == name), None)
        if not table:
            raise ApiError(404, {"error": f"Table {name} not found in the current schema."})
        meta = table_meta(conn, name)
        limit = min(max(limit, 1), 500)
        offset = max(offset, 0)
        col_names = [c["name"] for c in meta["columns"]]
        default_sort = next((c["name"] for c in meta["columns"] if c["primary_key"]), col_names[0] if col_names else None)
        sort = sort if sort in col_names else default_sort
        direction = "DESC" if dir == "desc" else "ASC"
        search = q.strip()
        where = "WHERE t::text ILIKE %s" if search else ""
        params = (f"%{search}%",) if search else None
        src = f"{db.quote_ident(name)} t"
        order = f"ORDER BY {db.quote_ident(sort)} {direction} NULLS LAST" if sort else ""
        cur = conn.execute(f"SELECT t.* FROM {src} {where} {order} LIMIT {limit} OFFSET {offset}", params)
        fields, rows = db.fetch_dicts(cur)
        total = db.query(conn, f"SELECT COUNT(*)::int AS n FROM {src} {where}", params)[0]["n"]
    filt = f" WHERE {name}::text ILIKE '%{search.replace(chr(39), chr(39) * 2)}%'" if search else ""
    return {
        **table, **meta,
        "data": {"fields": fields, "rows": rows, "total": total, "limit": limit, "offset": offset, "sort": sort, "dir": dir},
        "sql": f"SELECT * FROM {name}{filt} ORDER BY {sort} {direction} LIMIT {limit} OFFSET {offset};",
    }


# ---------------------------------------------------------------------
# Dashboard statistics
# ---------------------------------------------------------------------
@app.get("/api/stats")
def stats():
    with db.connection() as conn:
        if core_table_count(conn) < len(CORE_TABLES):
            return {"ready": False}
        q = lambda sql: db.query(conn, sql)  # noqa: E731
        return {
            "ready": True,
            "totals": q("""SELECT (SELECT COUNT(*) FROM student) AS students, (SELECT COUNT(*) FROM course) AS courses,
                              (SELECT COUNT(*) FROM faculty) AS faculty, (SELECT COUNT(*) FROM department) AS departments,
                              (SELECT COUNT(*) FROM enrollment) AS enrollments,
                              (SELECT COALESCE(SUM(amount), 0) FROM payment) AS collected,
                              (SELECT COUNT(*) FROM payment) AS payments,
                              (SELECT ROUND(AVG(fees), 0) FROM course) AS avg_fees""")[0],
            "byDept": q("""SELECT d.dept_name AS label, COUNT(s.student_id) AS value FROM department d
                           LEFT JOIN student s ON s.dept_id = d.dept_id GROUP BY d.dept_id, d.dept_name ORDER BY value DESC"""),
            "monthly": q("""SELECT TO_CHAR(DATE_TRUNC('month', payment_date), 'Mon YY') AS label, SUM(amount) AS value
                            FROM payment GROUP BY DATE_TRUNC('month', payment_date) ORDER BY DATE_TRUNC('month', payment_date)"""),
            "modes": q("""SELECT payment_mode AS label, SUM(amount) AS value, COUNT(*) AS count
                          FROM payment GROUP BY payment_mode ORDER BY value DESC"""),
            "status": q("""SELECT COALESCE(status, 'Unknown') AS label, COUNT(*) AS value
                           FROM enrollment GROUP BY status ORDER BY value DESC"""),
            "topCourses": q("""SELECT c.course_name AS label, COUNT(e.enrollment_id) AS value FROM course c
                               LEFT JOIN enrollment e ON e.course_id = c.course_id
                               GROUP BY c.course_id, c.course_name ORDER BY value DESC, label LIMIT 6"""),
            "recent": q("""SELECT p.payment_id, s.student_name, p.amount, p.payment_date, p.payment_mode FROM payment p
                           JOIN student s ON s.student_id = p.student_id
                           ORDER BY p.payment_date DESC, p.payment_id DESC LIMIT 6"""),
            "salary": q("""SELECT d.dept_name AS label, SUM(f.salary) AS value FROM faculty f
                           JOIN department d ON d.dept_id = f.dept_id GROUP BY d.dept_name ORDER BY value DESC"""),
        }


# ---------------------------------------------------------------------
# Database setup (runs sql/01..03). Destructive: drops the project tables.
# ---------------------------------------------------------------------
@app.get("/api/sql-files")
def sql_files():
    files = [{"name": f.name, "content": f.read_text(encoding="utf-8")} for f in sorted(db.SQL_DIR.glob("*.sql"))]
    return {"files": files, "setupOrder": db.SETUP_FILES}


@app.post("/api/setup")
def setup(body: dict = Body(default={})):
    if body.get("confirm") != "RESET":
        raise ApiError(400, {"error": 'Send {"confirm":"RESET"} to rebuild the project tables.'})
    log = []
    for f in db.SETUP_FILES:
        log.extend(db.run_file(f))
    return {"ok": True, "log": log}


# ---------------------------------------------------------------------
# Frontend (single page app)
# ---------------------------------------------------------------------
@app.api_route("/api/{rest:path}", methods=["GET", "POST", "PUT", "DELETE", "PATCH"], include_in_schema=False)
def api_not_found(rest: str):
    raise ApiError(404, {"error": f"No API endpoint at /api/{rest}. See /api/docs for the list."})


app.mount("/css", StaticFiles(directory=FRONTEND / "css"), name="css")
app.mount("/js", StaticFiles(directory=FRONTEND / "js"), name="js")
# Same files under /frontend/ too, so http://127.0.0.1:8000/frontend/index.html also works
app.mount("/frontend", StaticFiles(directory=FRONTEND, html=True), name="frontend")


@app.get("/{path:path}", include_in_schema=False)
def spa(path: str):
    return FileResponse(FRONTEND / "index.html")
