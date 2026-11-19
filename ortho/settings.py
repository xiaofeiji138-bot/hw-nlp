from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
SOURCES = ROOT / "sources"
EXPERIMENTS = ROOT / "experiments"
DOCS = ROOT / "docs"
MODEL = "mlx-community/Qwen3.5-0.8B-4bit"
MODEL_REVISION = "da28692b5f139cb0ec58a356b437486b7dac7462"
CONTEXT_TOKENS = 40960
MAX_NEW_TOKENS = 320
