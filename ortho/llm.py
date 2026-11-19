import os
from dataclasses import dataclass
from threading import Lock

from .settings import CONTEXT_TOKENS, MAX_NEW_TOKENS, MODEL, MODEL_REVISION


@dataclass(frozen=True)
class Generation:
    text: str
    prompt_tokens: int
    generated_tokens: int


class Model:
    def __init__(self):
        from huggingface_hub import snapshot_download
        from mlx_lm import load

        model_dir = os.getenv("ORTHO_MODEL")
        if not model_dir:
            model_dir = snapshot_download(
                MODEL,
                revision=MODEL_REVISION,
                allow_patterns=["*.json", "*.jinja", "*.safetensors", "*.txt"],
            )
        self.model, self.tokenizer = load(model_dir, adapter_path=os.getenv("ORTHO_ADAPTER"))
        self.lock = Lock()

    def tokenize(self, messages):
        return self.tokenizer.apply_chat_template(
            messages, add_generation_prompt=True, enable_thinking=False,
        )

    def generate(self, messages, limit=MAX_NEW_TOKENS):
        from mlx_lm import stream_generate
        from mlx_lm.sample_utils import make_sampler

        prompt = self.tokenize(messages)
        while len(prompt) + limit > CONTEXT_TOKENS and len(messages) > 2:
            messages = [messages[0], *messages[3:]]
            prompt = self.tokenize(messages)
        if len(prompt) + limit > CONTEXT_TOKENS:
            raise ValueError("本轮材料超出 40,960 token 上下文，请缩短输入或参考笔记。")
        content = []
        with self.lock:
            for response in stream_generate(
                self.model, self.tokenizer, prompt, max_tokens=limit, sampler=make_sampler(temp=0),
            ):
                content.append(response.text)
        return Generation("".join(content).strip(), len(prompt), response.generation_tokens)
