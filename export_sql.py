"""Write every Task 1-6 query to sql/04_queries.sql.  Usage:  python export_sql.py"""
from pathlib import Path

from backend.queries import TASKS

out = """-- =====================================================================
--  College Management System  |  Task queries (PostgreSQL)
--  Generated from backend/queries.py by "python export_sql.py".
--  Run any of them in psql, pgAdmin, DBeaver or the app's SQL Playground.
-- =====================================================================
"""
for t in TASKS:
    select = t["kind"] == "select"
    out += f"\n\n-- #####################################################################\n-- Task {t['number']} - {t['title']}{'' if select else ' (verification queries)'}\n-- #####################################################################\n"
    section = None
    for i in t["items"]:
        if i.get("section") and i["section"] != section:
            section = i["section"]
            out += f"\n-- ---------- {section} ----------\n"
        out += f"\n-- {i['id']}  {i['title']}\n"
        if i.get("note"):
            out += f"-- Note: {i['note']}\n"
        out += (i["sql"] if select else i["verify"]).strip() + "\n"
(Path(__file__).resolve().parent / "sql" / "04_queries.sql").write_text(out, encoding="utf-8")
print("Wrote sql/04_queries.sql")
