"""
Build the database from sql/01_schema.sql, 02_seed.sql and 03_backup_tasks.sql.
Usage:  python setup_db.py
WARNING: drops and recreates the project tables in the target database.
"""
import sys
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent / ".env")

from backend import db  # noqa: E402


def main() -> int:
    try:
        with db.connection() as conn:
            info = db.query(conn, "SELECT current_database() AS db, current_user AS usr")[0]
        print(f'Connected to "{info["db"]}" as {info["usr"]}\n')
        for name in db.SETUP_FILES:
            print(f"> {name}")
            db.run_file(name, lambda e: print(f"   {e['command']:<8} {str(e['rowCount'] if e['rowCount'] is not None else ''):>3}  {e['statement']}"))
        print("\nDone. Start the app with:  python run.py")
        return 0
    except Exception as err:  # noqa: BLE001
        info = db.pg_error(err)
        print(f"\nSetup failed: {info['error']}")
        msg = str(err)
        if info.get("code") == "3D000" or "does not exist" in msg and "database" in msg:
            print("The database does not exist yet. Create it first, e.g.  createdb college_db")
        elif info.get("code") == "28P01" or "password authentication failed" in msg:
            print("Wrong username or password in DATABASE_URL.")
        elif "Connection refused" in msg or "couldn't get a connection" in msg or "timeout" in msg.lower():
            print("Is PostgreSQL running, and is DATABASE_URL in .env correct?")
        return 1
    finally:
        db.close_pool()


if __name__ == "__main__":
    sys.exit(main())
