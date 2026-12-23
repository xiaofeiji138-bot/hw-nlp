import argparse
import json
import random
import subprocess
import sys

from .data import evidence
from .llm import model_path
from .rag import FRAMING, message, selection_instruction
from .settings import BACKEND, DATA


def examples():
    randomizer = random.Random(42)
    canonical = list(evidence())
    train, validation = [], []
    held_topics = {"锁骨骨折", "应力性骨折"}
    for row in canonical:
        split = validation if row["topic"] in held_topics else train
        pool = [other for other in canonical if other["topic"] != row["topic"]
                and (other["topic"] in held_topics) == (row["topic"] in held_topics)]
        for query in (row["title"], f"请解释一下{row['title']}。", f"想了解{row['title']}，能科普一下吗？"):
            docs = randomizer.sample(pool, 2) + [row]
            randomizer.shuffle(docs)
            materials = "\n".join(f"[{i}] {doc['title']}｜{doc['text']}" for i, doc in enumerate(docs, 1))
            split.append({
                "messages": [
                    message("system", FRAMING + selection_instruction()),
                    message("user", f"候选资料\n{materials}\n\n当前问题\n{query}"),
                    message("assistant", json.dumps({"ids": [docs.index(row) + 1]})),
                ]
            })
        distractors = randomizer.sample(pool, 2)
        materials = "\n".join(f"[{i}] {doc['title']}｜{doc['text']}" for i, doc in enumerate(distractors, 1))
        split.append({"messages": [
            message("system", FRAMING + selection_instruction()),
            message("user", f"候选资料\n{materials}\n\n当前问题\n{row['title']}"),
            message("assistant", '{"ids":[]}'),
        ]})
    return train, validation


def main():
    parser = argparse.ArgumentParser(description="可选 MLX QLoRA 引用选择微调")
    parser.add_argument("--iters", type=int, default=60)
    args = parser.parse_args()
    if BACKEND != "mlx":
        raise SystemExit("可选的 QLoRA 训练需要 Apple 芯片 Mac 和 MLX。")
    directory = DATA / "sft"
    directory.mkdir(parents=True, exist_ok=True)
    for filename, rows in zip(("train.jsonl", "valid.jsonl"), examples()):
        (directory / filename).write_text("".join(
            json.dumps(row, ensure_ascii=False) + "\n" for row in rows
        ), encoding="utf-8")
    subprocess.run([
        sys.executable, "-m", "mlx_lm", "lora", "--model", model_path(), "--data", str(directory),
        "--train", "--fine-tune-type", "lora", "--mask-prompt", "--seed", "42",
        "--num-layers", "4", "--batch-size", "1", "--iters", str(args.iters),
        "--val-batches", "2", "--steps-per-report", "1", "--steps-per-eval", str(args.iters),
        "--adapter-path", str(DATA / "adapters-qwen35-9b"), "--max-seq-length", "1024",
        "--grad-checkpoint",
    ], check=True)


if __name__ == "__main__":
    main()
