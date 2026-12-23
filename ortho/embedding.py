import numpy as np

from .llm import INFERENCE_LOCK, snapshot
from .settings import BACKEND, EMBEDDING_MODEL, EMBEDDING_REVISION

DIMENSIONS = 1024
TOKEN_LIMIT = 512
BATCH_SIZE = 32
TASK = "Given a Chinese orthopedics question, retrieve passages that can answer it."


class Encoder:
    def __init__(self):
        if BACKEND == "torch":
            from .torch_backend import load
            self.backbone, self.tokenizer = load(snapshot(EMBEDDING_MODEL, EMBEDDING_REVISION), "embed")
            return
        from mlx_lm import load

        with INFERENCE_LOCK:
            model, self.tokenizer = load(snapshot(EMBEDDING_MODEL, EMBEDDING_REVISION))
        self.backbone = model.model

    def batch(self, texts):
        tokens = [self.tokenizer.encode(text, truncation=True, max_length=TOKEN_LIMIT) for text in texts]
        if BACKEND == "torch":
            from .torch_backend import embed
            return embed(self.backbone, tokens, self.tokenizer.pad_token_id)
        import mlx.core as mx

        lengths = [len(row) for row in tokens]
        width = max(lengths)
        padding = self.tokenizer.pad_token_id
        token_ids = mx.array([row + [padding] * (width - len(row)) for row in tokens])
        last = mx.array(lengths) - 1
        with INFERENCE_LOCK:
            # Causal attention prevents right padding from affecting the last real token.
            hidden = self.backbone(token_ids)
            vectors = hidden[mx.arange(len(texts)), last].astype(mx.float32)
            vectors = vectors / mx.linalg.norm(vectors, axis=1, keepdims=True)
            return np.array(vectors, dtype="<f4")

    def query(self, text):
        return self.batch([f"Instruct: {TASK}\nQuery:{text}"])[0]

    def documents(self, texts):
        count = len(texts)
        encoded = np.empty((count, DIMENSIONS), dtype="<f4")
        order = sorted(range(count), key=lambda i: len(texts[i]))
        for start in range(0, count, BATCH_SIZE):
            indices = order[start:start + BATCH_SIZE]
            encoded[indices] = self.batch([texts[i] for i in indices])
            finished = min(start + BATCH_SIZE, count)
            if finished == count or finished % 512 == 0:
                print(f"Qwen 向量构建 {finished}/{count}", flush=True)
        if not np.isfinite(encoded).all():
            raise ValueError("Qwen 文档向量包含非有限值")
        return encoded
