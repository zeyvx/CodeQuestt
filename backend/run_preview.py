import argparse
import os
import subprocess
import sys
import urllib.request
from pathlib import Path


def ensure_venv(backend_dir: Path) -> str:
    venv_dir = backend_dir / ".venv"
    venv_python = venv_dir / "bin" / "python"

    def _has_deps(py_exe: str) -> bool:
        res = subprocess.run(
            [py_exe, "-c", "import fastapi, uvicorn, pydantic"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        return res.returncode == 0

    if venv_python.exists() and _has_deps(str(venv_python)):
        return str(venv_python)

    # Check if system python already has dependencies installed
    if _has_deps(sys.executable):
        return sys.executable

    print("[CODEQUEST] Bootstrapping Python virtual environment...", flush=True)
    if not venv_python.exists():
        subprocess.check_call([sys.executable, "-m", "venv", "--without-pip", str(venv_dir)])

    pip_check = subprocess.run(
        [str(venv_python), "-m", "pip", "--version"],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    if pip_check.returncode != 0:
        get_pip_path = backend_dir / ".get-pip.py"
        urllib.request.urlretrieve("https://bootstrap.pypa.io/get-pip.py", str(get_pip_path))
        try:
            subprocess.check_call([str(venv_python), str(get_pip_path), "--no-warn-script-location", "-q"])
        finally:
            if get_pip_path.exists():
                get_pip_path.unlink()

    req_file = backend_dir / "requirements.txt"
    subprocess.check_call(
        [
            str(venv_python),
            "-m",
            "pip",
            "install",
            "--no-cache-dir",
            "--disable-pip-version-check",
            "-q",
            "-r",
            str(req_file),
        ]
    )
    return str(venv_python)


def main() -> None:
    parser = argparse.ArgumentParser(add_help=False)
    parser.add_argument("--port", default=os.environ.get("PORT", "3000"))
    parser.add_argument("--host", default="0.0.0.0")
    parser.add_argument("--bootstrap-only", action="store_true")
    args, _ = parser.parse_known_args()

    root_dir = Path(__file__).resolve().parent.parent
    backend_dir = root_dir / "backend"
    python_exe = ensure_venv(backend_dir)

    if args.bootstrap_only:
        print(f"[CODEQUEST] Python environment ready: {python_exe}", flush=True)
        return

    os.chdir(backend_dir)
    cmd = [
        python_exe,
        "-m",
        "uvicorn",
        "app.main:app",
        "--host",
        str(args.host),
        "--port",
        str(args.port),
    ]
    os.execv(python_exe, cmd)


if __name__ == "__main__":
    main()
