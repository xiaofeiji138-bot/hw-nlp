from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
SOURCES = ROOT / "sources"
EXPERIMENTS = ROOT / "experiments"
DOCS = ROOT / "docs"
EVALUATION_RUNS = ROOT / ".runtime" / "evaluation"
EVALUATION_MODES = ("baseline", "optimized")
MODEL = "mlx-community/Qwen3.5-9B-4bit"
MODEL_REVISION = "8b2b98c00a6b4d291155e4890773ca8f769aee53"
EMBEDDING_MODEL = "mlx-community/Qwen3-Embedding-0.6B-8bit"
EMBEDDING_REVISION = "407ad2329cd30702720aafe83f74a1ba30fdfbca"
RERANKER_MODEL = "mlx-community/Qwen3-Reranker-0.6B-4bit"
RERANKER_REVISION = "5f324548f1d20c2b5a450f126fc6ef2fb1126524"
RERANK_POOL = 16
INDEX = DATA / "ortho-qwen3.sqlite"
CONTEXT_TOKENS = 40960
MAX_NEW_TOKENS = 320
