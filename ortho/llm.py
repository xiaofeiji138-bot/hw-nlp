import os
from dataclasses import dataclass
from threading import Lock

from .settings import BACKEND, CONTEXT_TOKENS, MAX_NEW_TOKENS, MODEL, MODEL_REVISION

INFERENCE_LOCK = Lock()


@dataclass(frozen=True)
class Generation:
    text: str
    prompt_tokens: int
    generated_tokens: int
    peak_memory_gb: float


def snapshot(repo, revision):
    from huggingface_hub import snapshot_download

    return snapshot_download(repo, revision=revision,
                             allow_patterns=["*.json", "*.jinja", "*.safetensors", "*.txt"])


def model_path():
    return os.getenv("ORTHO_MODEL") or snapshot(MODEL, MODEL_REVISION)


class Model:
    def __init__(self):
        if BACKEND == "torch":
            if os.getenv("ORTHO_ADAPTER"):
                raise ValueError("MLX 适配器不能直接用于 PyTorch")
            from .torch_backend import load
            self.model, self.tokenizer = load(model_path(), "chat")
            return
        from mlx_lm import load

        self.model, self.tokenizer = load(model_path(), adapter_path=os.getenv("ORTHO_ADAPTER"))

    def tokenize(self, messages):
        if BACKEND == "torch":
            return self.tokenizer.apply_chat_template(
                messages, add_generation_prompt=True, enable_thinking=False, tokenize=True, return_dict=False,
            )
        return self.tokenizer.apply_chat_template(
            messages, add_generation_prompt=True, enable_thinking=False,
        )

    def fit_prompt(self, messages, limit):
        prompt = self.tokenize(messages)
        while len(prompt) + limit > CONTEXT_TOKENS and len(messages) > 2:
            messages = [messages[0], *messages[3:]]
            prompt = self.tokenize(messages)
        if len(prompt) + limit > CONTEXT_TOKENS:
            raise ValueError("本轮材料超出 40,960 token 上下文，请缩短输入或参考笔记。")
        return prompt

    def generate(self, messages, limit=MAX_NEW_TOKENS):
        if BACKEND == "torch":
            from .torch_backend import generate
            return generate(self.model, self.tokenizer, self.fit_prompt(messages, limit), limit)
        import mlx.core as mx
        from mlx_lm import stream_generate
        from mlx_lm.sample_utils import make_sampler

        prompt = self.fit_prompt(messages, limit)
        content = []
        with INFERENCE_LOCK:
            mx.reset_peak_memory()
            for response in stream_generate(
                self.model, self.tokenizer, prompt, max_tokens=limit, sampler=make_sampler(temp=0),
                prefill_step_size=1024,
            ):
                content.append(response.text)
        return Generation("".join(content).strip(), len(prompt), response.generation_tokens,
                          response.peak_memory)
