"""Text-only Qwen inference for Windows. Imported lazily to keep MLX independent."""
import os
from functools import lru_cache

import psutil
import torch
from transformers import AutoModel, AutoModelForCausalLM, AutoTokenizer, Qwen3_5ForCausalLM

from .llm import Generation, INFERENCE_LOCK


@lru_cache(maxsize=1)
def device():
    choice = os.getenv("ORTHO_DEVICE", "auto").lower()
    if choice not in {"auto", "cuda", "cpu"}:
        raise ValueError("ORTHO_DEVICE 请选择 auto、cpu 或 cuda")
    available = torch.cuda.is_available()
    if choice == "cuda" and not available:
        raise RuntimeError("CUDA 不可用，请检查显卡驱动及 PyTorch 版本，或设置 ORTHO_DEVICE=cpu")
    # Leave room for all three models and a short generation cache.
    if choice == "auto":
        choice = "cuda" if available and torch.cuda.mem_get_info()[0] >= 22 * 1024**3 else "cpu"
    print(f"PyTorch 推理设备 {choice}", flush=True)
    return torch.device(choice)


def load(path, task):
    target = device()
    dtype = torch.float16 if target.type == "cuda" and not torch.cuda.is_bf16_supported() else torch.bfloat16
    # Use portable FP32 CPU kernels for the smaller models on Windows hosts
    # without native bfloat16 support. Keep the 9B memory budget unchanged.
    if target.type == "cpu" and task != "chat":
        dtype = torch.float32
    cls = {"embed": AutoModel, "rank": AutoModelForCausalLM, "chat": Qwen3_5ForCausalLM}[task]
    tokenizer = AutoTokenizer.from_pretrained(path)
    model = cls.from_pretrained(path, dtype=dtype).to(target).eval()
    return model, tokenizer


def last_hidden(model, rows, pad):
    lengths = torch.tensor([len(row) for row in rows], device=model.device)
    width = max(map(len, rows))
    ids = torch.tensor([row + [pad] * (width - len(row)) for row in rows], device=model.device)
    mask = torch.arange(width, device=model.device)[None, :] < lengths[:, None]
    hidden = model(input_ids=ids, attention_mask=mask.long(), use_cache=False).last_hidden_state
    return hidden[torch.arange(len(rows), device=model.device), lengths - 1]


@torch.inference_mode()
def embed(model, rows, pad):
    with INFERENCE_LOCK:
        hidden = last_hidden(model, rows, pad)
        return torch.nn.functional.normalize(hidden.float(), dim=1).cpu().numpy().astype("<f4", copy=False)


@torch.inference_mode()
def score(model, rows, pad, yes, no):
    with INFERENCE_LOCK:
        hidden = last_hidden(model.model, rows, pad)
        logits = model.get_output_embeddings()(hidden).float()
        return (logits[:, yes] - logits[:, no]).tolist()


@torch.inference_mode()
def generate(model, tokenizer, prompt, limit):
    ids = torch.tensor([prompt], device=model.device)
    with INFERENCE_LOCK:
        cuda = model.device.type == "cuda"
        if cuda:
            torch.cuda.reset_peak_memory_stats()
        result = model.generate(input_ids=ids, attention_mask=torch.ones_like(ids),
                                do_sample=False, max_new_tokens=limit, use_cache=True,
                                pad_token_id=tokenizer.pad_token_id)
        tokens = result[0, len(prompt):].tolist()
        memory = psutil.Process().memory_info()
        peak = torch.cuda.max_memory_allocated() if cuda else getattr(memory, "peak_wset", memory.rss)
    text = tokenizer.decode(tokens, skip_special_tokens=True).strip()
    return Generation(text, len(prompt), len(tokens), peak / 1e9)
