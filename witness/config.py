"""Settings in one place. Keys come from .env and are never printed."""
import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")

CASE_DIR = ROOT / "case"
FILES_DIR = CASE_DIR / "files"
INDEX_FILE = CASE_DIR / "index.npz"

GEMINI_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GROQ_KEY = os.getenv("GROQ_API_KEY", "").strip()

# Tried in order. Each model has its own free limit, so a busy one is replaced by the next.
CHAT_MODELS = os.getenv("CHAT_MODELS", "gemini-3.5-flash-lite,gemini-3.1-flash-lite").split(",")
# Only used by evals, to review the saved answers. The first one never writes answers, so it is the fairest.
REVIEW_MODELS = os.getenv("REVIEW_MODELS", "gemini-3-flash-preview,gemini-3.1-flash-lite").split(",")
TIMEOUT = 20   # seconds for one call
MAX_WAIT = 12  # seconds a player may wait when every model is busy
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-20b")
EMBED_MODEL = os.getenv("EMBED_MODEL", "gemini-embedding-001")
EMBED_SIZE = 768

TOP_K = 4
MAX_QUESTION = 300
MAX_TURNS = 40
