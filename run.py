"""Start the College Management System:  python run.py

Options (or set them in .env):
  python run.py --port 8001     use another port
  python run.py --reload        restart automatically when code changes
"""
import argparse
import os
import socket
import sys
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent
load_dotenv(ROOT / ".env")

FORBIDDEN = "access to this port is forbidden (on Windows it is usually reserved by Hyper-V, WSL or Docker)"


def port_problem(host: str, port: int):
    """Return None if we can listen on host:port, else a short explanation."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        try:
            s.bind((host, port))
        except PermissionError:
            return FORBIDDEN
        except OSError as err:
            if getattr(err, "winerror", None) == 10013:
                return FORBIDDEN
            return "the port is already in use (is the app already running in another terminal?)"
    return None


def free_port(host: str, start: int):
    for p in range(start + 1, start + 50):
        if port_problem(host, p) is None:
            return p
    return None


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="College Management System")
    ap.add_argument("--host", default=os.getenv("HOST", "127.0.0.1"))
    ap.add_argument("--port", type=int, default=int(os.getenv("PORT", "8000")))
    ap.add_argument("--reload", action="store_true", default=os.getenv("RELOAD", "false").lower() == "true")
    args = ap.parse_args()

    problem = port_problem(args.host, args.port)
    if problem:
        alt = free_port(args.host, args.port)
        print(f"\n  Cannot start on port {args.port}: {problem}.")
        if alt:
            print(f"  Port {alt} is free. Start with:   python run.py --port {alt}")
            print(f"  or put PORT={alt} in your .env file.\n")
        sys.exit(1)

    os.chdir(ROOT)  # so "backend.app" imports no matter which folder this is started from
    sys.path.insert(0, str(ROOT))
    shown = "localhost" if args.host == "0.0.0.0" else args.host
    print(f"\n  College Management System running at http://{shown}:{args.port}")
    print(f"  API docs (Swagger UI):               http://{shown}:{args.port}/api/docs")
    print("  Open the first address in your browser (no need for VS Code Live Server).\n")

    import uvicorn

    uvicorn.run("backend.app:app", host=args.host, port=args.port, reload=args.reload,
                reload_dirs=[str(ROOT / "backend"), str(ROOT / "frontend")] if args.reload else None)
