import math

from .llm import INFERENCE_LOCK, snapshot
from .settings import BACKEND, RERANKER_MODEL, RERANKER_REVISION
from .text import clean

TOKEN_LIMIT = 512
QUERY_LIMIT = 192
BATCH_SIZE = 8
TASK = "Given a Chinese orthopedics question, retrieve relevant passages that help answer it."
PREFIX = (
    '<|im_start|>system\nJudge whether the Document meets the requirements based on the Query '
    'and the Instruct provided. Note that the answer can only be "yes" or "no".'
    '<|im_end|>\n<|im_start|>user\n'
)
SUFFIX = "<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n"


class Reranker:
    def __init__(self):
        if BACKEND == "torch":
            from .torch_backend import load
            self.model, self.tokenizer = load(snapshot(RERANKER_MODEL, RERANKER_REVISION), "rank")
        else:
            from mlx_lm import load

            with INFERENCE_LOCK:
                model, self.tokenizer = load(snapshot(RERANKER_MODEL, RERANKER_REVISION))
            self.backbone = model.model
            self.output_head = model.model.embed_tokens.as_linear if model.args.tie_word_embeddings else model.lm_head
        self.yes_token = self.tokenizer.convert_tokens_to_ids("yes")
        self.no_token = self.tokenizer.convert_tokens_to_ids("no")
        self.prefix = self.tokenizer.encode(PREFIX, add_special_tokens=False)
        self.suffix = self.tokenizer.encode(SUFFIX, add_special_tokens=False)

    def scores(self, query, documents):
        query_ids = self.tokenizer.encode(clean(query), add_special_tokens=False, truncation=True, max_length=QUERY_LIMIT)
        instruction = f"<Instruct>: {TASK}\n<Query>: {self.tokenizer.decode(query_ids)}\n<Document>: "
        body_limit = TOKEN_LIMIT - len(self.prefix) - len(self.suffix)
        scores = []
        for start in range(0, len(documents), BATCH_SIZE):
            batch = [
                self.tokenizer.encode(instruction + doc, add_special_tokens=False,
                                      truncation=True, max_length=body_limit)
                for doc in documents[start:start + BATCH_SIZE]
            ]
            tokens = [self.prefix + body + self.suffix for body in batch]
            if BACKEND == "torch":
                from .torch_backend import score
                scores.extend(score(self.model, tokens, self.tokenizer.pad_token_id, self.yes_token, self.no_token))
                continue
            import mlx.core as mx

            width = max(map(len, tokens))
            inputs = mx.array([row + [self.tokenizer.pad_token_id] * (width - len(row)) for row in tokens])
            last = mx.array([len(row) - 1 for row in tokens])
            with INFERENCE_LOCK:
                # A causal model ignores right padding at the last real token.
                hidden = self.backbone(inputs)[mx.arange(len(tokens)), last]
                logits = self.output_head(hidden).astype(mx.float32)
                # The logit difference orders candidates exactly like the two-token softmax.
                scores.extend((logits[:, self.yes_token] - logits[:, self.no_token]).tolist())
        if not all(math.isfinite(score) for score in scores):
            raise RuntimeError("重排模型返回非有限相关性分数")
        return scores

    def rank(self, query, candidates):
        if len(candidates) < 2:
            return candidates
        scores = self.scores(query, [row["search"] for row in candidates])
        # Python's stable sort preserves the fusion order for equal model scores.
        return [row for _, row in sorted(zip(scores, candidates), key=lambda item: -item[0])]
