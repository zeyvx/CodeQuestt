import os
import secrets
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BASE_DIR.parent
FRONTEND_DIR = PROJECT_ROOT / "frontend"
DATA_DIR = PROJECT_ROOT / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

DB_PATH = Path(os.environ.get("CODEQUEST_DB_PATH", str(DATA_DIR / "codequest.db")))
SECRET_KEY = os.environ.get("CODEQUEST_SECRET_KEY") or secrets.token_hex(32)
ADMIN_BOOTSTRAP_TOKEN = os.environ.get("CODEQUEST_ADMIN_BOOTSTRAP_TOKEN", "")
SESSION_TTL_HOURS = int(os.environ.get("CODEQUEST_SESSION_TTL_HOURS", "168"))  # 7 days
SESSION_COOKIE_NAME = "cq_session"

# AST Sandbox Execution Limits
MAX_CODE_LENGTH = 8000
MAX_AST_NODES = 800
MAX_STEPS = 1200
MAX_LOOP_ITERATIONS = 500
MAX_CALL_DEPTH = 25
MAX_OUTPUT_LINES = 60
