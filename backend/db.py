"""
Database helpers: connections, SQL script splitter, statement
classifier, schema snapshots for dry-run previews, and value conversion.
"""
import os
import re
import time
import uuid
import datetime as dt
from decimal import Decimal
from pathlib import Path

import psycopg

ROOT = Path(__file__).resolve().parent.parent
SQL_DIR = ROOT / "sql"
SETUP_FILES = ["01_schema.sql", "02_seed.sql", "03_backup_tasks.sql"]
MAX_ROWS = 1000


# ---------------------------------------------------------------------
# Connections
#   DATABASE_URL wins; when it is empty libpq reads the standard
#   PGHOST, PGPORT, PGUSER, PGPASSWORD and PGDATABASE variables.
# ---------------------------------------------------------------------
def _conninfo() -> str:
    return os.getenv("DATABASE_URL", "").strip()


def _connect_kwargs() -> dict:
    timeout = int(os.getenv("STATEMENT_TIMEOUT_MS", "15000"))
    kwargs = {
        "autocommit": True,
        "options": f"-c statement_timeout={timeout}",
        "application_name": "college-management-system",
        "connect_timeout": 8,
    }
    if os.getenv("DATABASE_SSL", "").lower() == "true":
        kwargs["sslmode"] = "require"
    return kwargs


def connection():
    """Open a fresh autocommit connection (use it as a context manager).

    A new connection per request keeps errors such as a wrong password
    immediate and clear; for a local single-user tool the cost is tiny.
    """
    return psycopg.connect(_conninfo(), **_connect_kwargs())


def close_pool():
    """Kept for API compatibility: there is no pool to close."""


# ---------------------------------------------------------------------
# Value conversion so every row is JSON friendly
# ---------------------------------------------------------------------
def to_json_value(v):
    if v is None or isinstance(v, (bool, int, str)):
        return v
    if isinstance(v, float):
        return v
    if isinstance(v, Decimal):
        return int(v) if v == v.to_integral_value() and abs(v) < 2**53 else float(v)
    if isinstance(v, (dt.datetime, dt.date, dt.time)):
        return v.isoformat()
    if isinstance(v, dt.timedelta):
        return str(v)
    if isinstance(v, (bytes, memoryview)):
        return "\\x" + bytes(v).hex()
    if isinstance(v, uuid.UUID):
        return str(v)
    if isinstance(v, (list, tuple)):
        return [to_json_value(x) for x in v]
    if isinstance(v, dict):
        return {k: to_json_value(x) for k, x in v.items()}
    return str(v)


def fetch_dicts(cur):
    if cur.description is None:
        return [], []
    names = [d.name for d in cur.description]
    fields = [{"name": d.name, "dataTypeID": d.type_code} for d in cur.description]
    rows = [{n: to_json_value(v) for n, v in zip(names, r)} for r in cur.fetchall()]
    return fields, rows


def query(conn, sql, params=None):
    """Run one statement and return a list of dict rows."""
    cur = conn.execute(sql, params)
    return fetch_dicts(cur)[1]


def quote_ident(name: str) -> str:
    return '"' + str(name).replace('"', '""') + '"'


def pg_error(err: Exception) -> dict:
    if isinstance(err, psycopg.Error) and err.diag is not None:
        d = err.diag
        pos = d.statement_position
        return {
            "error": d.message_primary or str(err).strip(),
            "code": d.sqlstate,
            "detail": d.message_detail,
            "hint": d.message_hint,
            "position": int(pos) if pos else None,
            "where": d.context,
        }
    return {"error": str(err).strip() or err.__class__.__name__}


# ---------------------------------------------------------------------
# Split a SQL script into statements. Understands -- and /* */ comments,
# 'strings', "identifiers" and $tag$ dollar-quoted bodies.
# ---------------------------------------------------------------------
_DOLLAR = re.compile(r"\$[A-Za-z_]*\$")


def strip_comments(sql: str) -> str:
    return re.sub(r"/\*[\s\S]*?\*/", " ", re.sub(r"--[^\n]*", " ", sql))


def split_sql(sql: str) -> list:
    out, cur, i, n = [], [], 0, len(sql)

    def push():
        text = "".join(cur).strip()
        if strip_comments(text).strip():
            out.append(text)

    while i < n:
        c = sql[i]
        nxt = sql[i + 1] if i + 1 < n else ""
        if c == "-" and nxt == "-":
            end = sql.find("\n", i)
            stop = n if end == -1 else end + 1
        elif c == "/" and nxt == "*":
            end = sql.find("*/", i + 2)
            stop = n if end == -1 else end + 2
        elif c in ("'", '"'):
            j = i + 1
            while j < n:
                if sql[j] == c:
                    if j + 1 < n and sql[j + 1] == c:
                        j += 2
                        continue
                    break
                j += 1
            stop = min(j + 1, n)
        elif c == "$" and _DOLLAR.match(sql, i):
            tag = _DOLLAR.match(sql, i).group(0)
            end = sql.find(tag, i + len(tag))
            stop = n if end == -1 else end + len(tag)
        elif c == ";":
            push()
            cur = []
            i += 1
            continue
        else:
            stop = i + 1
        cur.append(sql[i:stop])
        i = stop
    push()
    return out


# ---------------------------------------------------------------------
# Classify a statement so the UI can warn before anything changes data
# ---------------------------------------------------------------------
READ = {"SELECT", "WITH", "SHOW", "EXPLAIN", "VALUES", "TABLE"}
WRITE = {"INSERT", "UPDATE", "DELETE", "MERGE", "COPY", "CALL"}
DDL = {"CREATE", "ALTER", "DROP", "TRUNCATE", "COMMENT", "GRANT", "REVOKE", "VACUUM",
       "REINDEX", "CLUSTER", "ANALYZE", "REFRESH"}
SESSION = {"BEGIN", "COMMIT", "ROLLBACK", "START", "SAVEPOINT", "SET", "RESET"}


def classify(stmt: str) -> dict:
    clean = re.sub(r"'(?:[^']|'')*'", "''", strip_comments(stmt)).strip()
    upper = clean.upper()
    m = re.match(r"[A-Z]+", upper)
    first = m.group(0) if m else ""
    kind = "other"
    if first in READ:
        kind = "read"
    if first in WRITE:
        kind = "write"
    if first in DDL:
        kind = "ddl"
    if first == "WITH" and re.search(r"\b(INSERT|UPDATE|DELETE|MERGE)\b", upper):
        kind = "write"
    if first == "SELECT" and re.search(r"\bINTO\b", upper):
        kind = "ddl"
    if first in SESSION:
        kind = "session"

    warnings = []
    if first == "DROP":
        warnings.append("Drops a database object permanently.")
    if first == "TRUNCATE":
        warnings.append("Removes every row from the table.")
    if first in ("DELETE", "UPDATE") and not re.search(r"\bWHERE\b", upper):
        warnings.append(f"{first} without a WHERE clause affects every row.")
    if first == "ALTER" and re.search(r"\bDROP\b", upper):
        warnings.append("Removes part of a table definition.")
    return {"kind": kind, "command": first or "?", "destructive": bool(warnings), "warnings": warnings}


# ---------------------------------------------------------------------
# Execute statements one by one and shape each result
# ---------------------------------------------------------------------
def run_statements(conn, statements: list) -> list:
    results = []
    for stmt in statements:
        t0 = time.perf_counter()
        cur = conn.execute(stmt)
        fields, rows = fetch_dicts(cur)
        ms = (time.perf_counter() - t0) * 1000
        status = cur.statusmessage or ""
        results.append({
            "sql": stmt,
            "command": status.split(" ")[0] if status else None,
            "rowCount": cur.rowcount if cur.rowcount >= 0 else None,
            "fields": fields,
            "rows": rows[:MAX_ROWS],
            "truncated": len(rows) > MAX_ROWS,
            "totalRows": len(rows),
            "ms": round(ms, 2),
            **classify(stmt),
        })
    return results


def first_line(stmt: str) -> str:
    line = strip_comments(stmt).strip().split("\n")[0]
    return line[:87] + "..." if len(line) > 90 else line


def run_file(name: str, on_statement=None) -> list:
    """Run one file from sql/ statement by statement (VACUUM needs this)."""
    statements = split_sql((SQL_DIR / name).read_text(encoding="utf-8"))
    log = []
    with connection() as conn:
        for stmt in statements:
            t0 = time.perf_counter()
            cur = conn.execute(stmt)
            status = cur.statusmessage or ""
            entry = {
                "file": name,
                "statement": first_line(stmt),
                "command": status.split(" ")[0],
                "rowCount": cur.rowcount if cur.rowcount >= 0 else None,
                "ms": round((time.perf_counter() - t0) * 1000, 1),
            }
            log.append(entry)
            if on_statement:
                on_statement(entry)
    return log


# ---------------------------------------------------------------------
# Snapshot of the current schema (tables, row counts, columns) used to
# show a before/after diff for the "Preview" (dry run) feature.
# ---------------------------------------------------------------------
def snapshot(conn) -> dict:
    rows = query(conn, """
        SELECT c.relname AS table_name, c.reltuples::bigint AS est,
               COALESCE(json_agg(a.attname || ' ' || format_type(a.atttypid, a.atttypmod) ORDER BY a.attnum)
                        FILTER (WHERE a.attnum > 0 AND NOT a.attisdropped), '[]') AS columns
        FROM pg_class c
        LEFT JOIN pg_attribute a ON a.attrelid = c.oid
        WHERE c.relkind IN ('r', 'p') AND c.relnamespace = current_schema()::regnamespace
        GROUP BY c.relname, c.reltuples""")
    snap = {}
    for r in rows:
        count = r["est"]
        if count < 200000:
            count = query(conn, f"SELECT COUNT(*)::bigint AS n FROM {quote_ident(r['table_name'])}")[0]["n"]
        snap[r["table_name"]] = {"rows": count, "columns": r["columns"]}
    return snap


def diff_snapshots(before: dict, after: dict) -> list:
    changes = []
    for name, a in after.items():
        b = before.get(name)
        if b is None:
            changes.append({"table": name, "type": "created", "detail": f"{len(a['columns'])} columns, {a['rows']} rows"})
            continue
        if a["rows"] != b["rows"]:
            changes.append({"table": name, "type": "rows", "before": b["rows"], "after": a["rows"], "delta": a["rows"] - b["rows"]})
        added = [c for c in a["columns"] if c not in b["columns"]]
        removed = [c for c in b["columns"] if c not in a["columns"]]
        if added or removed:
            changes.append({"table": name, "type": "columns", "added": added, "removed": removed})
    for name, b in before.items():
        if name not in after:
            changes.append({"table": name, "type": "dropped", "detail": f"{b['rows']} rows would be lost"})
    return changes
