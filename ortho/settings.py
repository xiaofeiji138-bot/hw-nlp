from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
SOURCES = ROOT / "sources"
EXPERIMENTS = ROOT / "experiments"
DOCS = ROOT / "docs"
MODEL = "mlx-community/Qwen3.5-9B-4bit"
MODEL_REVISION = "8b2b98c00a6b4d291155e4890773ca8f769aee53"
EMBEDDING_MODEL = "mlx-community/Qwen3-Embedding-0.6B-8bit"
EMBEDDING_REVISION = "407ad2329cd30702720aafe83f74a1ba30fdfbca"
INDEX = DATA / "ortho-qwen3.sqlite"
CONTEXT_TOKENS = 40960
MAX_NEW_TOKENS = 320
