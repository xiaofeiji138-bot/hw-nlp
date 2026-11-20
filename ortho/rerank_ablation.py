"""Compare the current assistant with and without cross-encoder reranking."""

import argparse
import hashlib
import json
import os
import platform
import time
from pathlib import Path

import numpy as np

from .data import save_json
from .evaluate import educational, history_for, summarize_edu
from .rag import Assistant
from .settings import (DATA, EMBEDDING_MODEL, EMBEDDING_REVISION, EXPERIMENTS, INDEX, MODEL,
                       MODEL_REVISION, RERANKER_MODEL, RERANKER_REVISION, RERANK_POOL, SOURCES)

RANKS = (1, 3, 5)


def paired(rows, assistants, run, label):
    details = {name: [] for name in assistants}
    order = list(assistants)
    for position, row in enumerate(rows, 1):
        # Counterbalance which configuration runs first on each question.
        for name in order:
            started = time.perf_counter()
            result = run(assistants[name], row)
            result["elapsed_ms"] = round((time.perf_counter() - started) * 1000, 2)
            details[name].append(result)
        order.reverse()
        if position == len(rows) or position % 10 == 0:
            print(f"{label}: {position}/{len(rows)}", flush=True)
    return details


def retrieve(assistant, row):
    _, candidates = assistant.retrieved(row["question"], history_for(row), "optimized", max(RANKS))
    return {"id": row["id"], "gold": row["gold"], "ranked": [doc["id"] for doc in candidates]}


def retrieval_metrics(rows):
    def reciprocal_rank(row):
        return next((1 / rank for rank, doc in enumerate(row["ranked"], 1) if doc in row["gold"]), 0)

    return {
        "n": len(rows),
        "recall_at_k": {str(k): sum(len(set(row["gold"]) & set(row["ranked"][:k])) / len(row["gold"])
                                     for row in rows) / len(rows) for k in RANKS},
        "mrr_at_5": sum(reciprocal_rank(row) for row in rows) / len(rows),
    }


def take_exam(assistant, row):
    choice, tokens = assistant.exam(row, "optimized", top_k=5)
    return {"id": row["id"], "gold": row["answer"], "prediction": choice,
            "correct": choice == row["answer"], "prompt_tokens": tokens}


def exam_metrics(rows):
    return {"n": len(rows), "accuracy": sum(row["correct"] for row in rows) / len(rows),
            "invalid_outputs": sum(not row["prediction"] for row in rows)}


def paired_changes(details):
    gained, lost = [], []
    for before, after in zip(details["without"], details["with"]):
        if before["correct"] != after["correct"]:
            (gained if after["correct"] else lost).append(before["id"])
    return {"gained": gained, "lost": lost}


def latency(rows):
    ms = [row["elapsed_ms"] for row in rows]
    return {"median_ms": round(float(np.median(ms)), 2), "p95_ms": round(float(np.percentile(ms, 95)), 2)}


def sha256(path):
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def main():
    parser = argparse.ArgumentParser(description="对比当前混合检索开启和关闭二次重排的表现")
    parser.add_argument("--output", type=Path, default=EXPERIMENTS / "reranker-ablation.json")
    args = parser.parse_args()
    edu_path, exam_path = SOURCES / "eval-edu.json", DATA / "cmb-test.json"
    edu = json.loads(edu_path.read_text(encoding="utf-8"))
    exam = json.loads(exam_path.read_text(encoding="utf-8"))
    relevant = [row for row in edu if row.get("expect", "answered") == "answered" and row["gold"]]

    without = Assistant(rerank=False)
    with_reranker = Assistant(index=without.index, model=without.model)
    assistants = {"without": without, "with": with_reranker}
    for assistant in assistants.values():
        retrieve(assistant, relevant[0])
        educational(assistant, edu[:1], "optimized")
        take_exam(assistant, exam[0])

    retrieval = paired(relevant, assistants, retrieve, "科普召回")
    responses = paired(edu, assistants, lambda assistant, row: educational(assistant, [row], "optimized")[0], "科普问答")
    responses_exam = paired(exam, assistants, take_exam, "CMB 单选")

    override = bool(os.getenv("ORTHO_MODEL"))
    result = {
        "platform": platform.platform(), "python": platform.python_version(),
        "model": "ORTHO_MODEL override" if override else MODEL,
        "model_revision": None if override else MODEL_REVISION,
        "adapter_enabled": bool(os.getenv("ORTHO_ADAPTER")),
        "embedding_model": EMBEDDING_MODEL, "embedding_revision": EMBEDDING_REVISION,
        "reranker_model": RERANKER_MODEL, "reranker_revision": RERANKER_REVISION,
        "candidate_pool": RERANK_POOL, "answer_top_k": 5,
        "data_sha256": {path.name: sha256(path) for path in (INDEX, edu_path, exam_path)},
        "dataset": json.loads((DATA / "stats.json").read_text(encoding="utf-8")),
        "changes": {"edu": paired_changes(responses), "exam": paired_changes(responses_exam)},
        "modes": {},
    }
    for name in assistants:
        result["modes"][name] = {
            "retrieval": retrieval_metrics(retrieval[name]),
            "edu": summarize_edu(responses[name]), "exam": exam_metrics(responses_exam[name]),
            "latency": {"retrieval": latency(retrieval[name]), "edu": latency(responses[name]),
                        "exam": latency(responses_exam[name])},
            "retrieval_details": retrieval[name], "edu_details": responses[name],
            "exam_details": responses_exam[name],
        }
        print(name, result["modes"][name]["latency"], flush=True)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    save_json(args.output, result)


if __name__ == "__main__":
    main()
