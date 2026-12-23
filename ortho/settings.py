import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
SOURCES = ROOT / "sources"
EXPERIMENTS = ROOT / "experiments"
DOCS = ROOT / "docs"
EVALUATION_RUNS = ROOT / ".runtime" / "evaluation"
EVALUATION_MODES = ("baseline", "optimized")
BACKEND = os.getenv("ORTHO_BACKEND", "torch" if sys.platform == "win32" else "mlx")
if BACKEND not in {"mlx", "torch"}:
    raise ValueError("ORTHO_BACKEND 请选择 mlx 或 torch")
if BACKEND == "torch":
    MODEL = "Qwen/Qwen3.5-9B"
    MODEL_REVISION = "c202236235762e1c871ad0ccb60c8ee5ba337b9a"
    EMBEDDING_MODEL = "Qwen/Qwen3-Embedding-0.6B"
    EMBEDDING_REVISION = "97b0c614be4d77ee51c0cef4e5f07c00f9eb65b3"
    RERANKER_MODEL = "Qwen/Qwen3-Reranker-0.6B"
    RERANKER_REVISION = "e61197ed45024b0ed8a2d74b80b4d909f1255473"
else:
    MODEL = "mlx-community/Qwen3.5-9B-4bit"
    MODEL_REVISION = "8b2b98c00a6b4d291155e4890773ca8f769aee53"
    EMBEDDING_MODEL = "mlx-community/Qwen3-Embedding-0.6B-8bit"
    EMBEDDING_REVISION = "407ad2329cd30702720aafe83f74a1ba30fdfbca"
    RERANKER_MODEL = "mlx-community/Qwen3-Reranker-0.6B-4bit"
    RERANKER_REVISION = "5f324548f1d20c2b5a450f126fc6ef2fb1126524"
RERANK_POOL = 16
INDEX = DATA / ("ortho-qwen3-torch.sqlite" if BACKEND == "torch" else "ortho-qwen3.sqlite")
CONTEXT_TOKENS = 40960
MAX_NEW_TOKENS = 320
