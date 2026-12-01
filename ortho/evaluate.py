import argparse
import json
import os
import platform
import time
from pathlib import Path

from .data import save_json
from .rag import Assistant, message
from .settings import (CONTEXT_TOKENS, DATA, EMBEDDING_MODEL, EMBEDDING_REVISION, EVALUATION_MODES,
                       EVALUATION_RUNS, MODEL, MODEL_REVISION, SOURCES)
from .text import key

RANKS = (1, 2, 3, 4, 5, 6, 8, 10)


def history_for(row):
    history = []
    for question in row.get("history", []):
        history += [message("user", question), message("assistant", "可以继续询问这个主题的具体知识点。")]
    return history


def educational(assistant, rows, mode):
    results = []
    for row in rows:
        history = history_for(row)
        expected = row.get("expect", "answered")
        response = assistant.answer(row["question"], history=history, mode=mode)
        predicted = {cite["id"] for cite in response.citations}
        gold = set(row["gold"])
        text = key(response.answer)
        correct = response.status == expected and all(
            any(key(term) in text for term in group) for group in row.get("terms", [])
        )
        results.append({
            "id": row["id"], "correct": correct, "expected": expected,
            "gold": row["gold"], "predicted": sorted(predicted), "status": response.status,
            "text": response.answer, "prompt_tokens": response.prompt_tokens,
        })
    return results


def summarize_edu(rows):
    tp = sum(len(set(row["gold"]) & set(row["predicted"])) for row in rows)
    gold_count = sum(len(row["gold"]) for row in rows)
    predicted_count = sum(len(row["predicted"]) for row in rows)
    unsupported = [row for row in rows if row["expected"] == "refused"]
    answered = [row for row in rows if row["status"] == "answered"]
    cited_wrong = sum(not row["gold"] or not set(row["predicted"]) & set(row["gold"]) for row in answered)
    return {
        "n": len(rows), "accuracy": sum(row["correct"] for row in rows) / len(rows),
        "citation_precision": tp / max(predicted_count, 1),
        "citation_recall": tp / max(gold_count, 1),
        "citation_f1": 2 * tp / max(predicted_count + gold_count, 1),
        "unsupported_answer_rate": cited_wrong / max(len(answered), 1),
        "answered": len(answered), "refusal_recall": sum(row["status"] == "refused" for row in unsupported)
        / len(unsupported),
    }


def recall_curve(assistant, rows, mode):
    sums = dict.fromkeys(RANKS, 0.0)
    relevant = [row for row in rows if row.get("expect", "answered") == "answered"]
    for row in relevant:
        _, docs = assistant.retrieved(row["question"], history_for(row), mode, max(RANKS))
        for k in RANKS:
            ids = {doc["id"] for doc in docs[:k]}
            sums[k] += len(ids & set(row["gold"])) / len(row["gold"])
    return {k: count / len(relevant) for k, count in sums.items()}


def long_context(assistant):
    first_question = "我想了解轻微跌倒为什么可能造成骨折。这个测试关注的是骨质疏松。"
    history = [message("user", first_question), message("assistant", "可以继续询问骨质疏松的检查。")]
    question = "那做哪项检查测量骨量？"
    unit = "课堂笔记：本次实验记录包含检索、模型推理、来源定位与空白对照。以下注释用于测量长文输入。\n"
    notes = unit * 790
    # Enforce the intended token range using the active tokenizer before the real invocation.
    planned = len(assistant.model.tokenize([message("user", notes)]))
    if planned:
        notes = unit * max(1, int(790 * 34500 / planned))
    started = time.perf_counter()
    answer = assistant.answer(question, history=history, notes=notes)
    citations = [cite["id"] for cite in answer.citations]
    rag_passed = (32768 < answer.primary_prompt_tokens < CONTEXT_TOKENS
                  and answer.status == "answered" and "OST-1" in citations)

    # This synthetic label is supplied only in the note, so general knowledge cannot recover it.
    label = "K7M4Q2"
    probe = assistant.model.generate([
        message("system", "根据课堂笔记回答。只输出问题所问的登记编号，不要添加其他文字。"),
        message("user", f"{notes}\n最后一条记录：股骨教学模型的登记编号是 {label}。\n"
                        "问题：课堂笔记里股骨教学模型的登记编号是什么？"),
    ], limit=32)
    note_probe_passed = 32768 < probe.prompt_tokens < CONTEXT_TOKENS and probe.text.strip() == label
    return {
        "primary_prompt_tokens": answer.primary_prompt_tokens, "total_prompt_tokens": answer.prompt_tokens,
        "context_budget": CONTEXT_TOKENS, "status": answer.status, "citations": citations,
        "peak_memory_gb": max(answer.peak_memory_gb or 0, probe.peak_memory_gb),
        "seconds": round(time.perf_counter() - started, 2),
        "rag_passed": rag_passed,
        "note_probe": {"prompt_tokens": probe.prompt_tokens, "expected": label,
                       "output": probe.text, "passed": note_probe_passed},
        "passed": rag_passed and note_probe_passed,
    }


def main():
    parser = argparse.ArgumentParser(description="复现骨科基准、引用与长上下文对照实验")
    parser.add_argument("--section", choices=["all", "edu", "exam", "long"], default="all")
    parser.add_argument("--output", type=Path, help="默认写入 .runtime/evaluation/results[-分项].json")
    args = parser.parse_args()
    output = args.output or EVALUATION_RUNS / ("results.json" if args.section == "all" else f"results-{args.section}.json")
    assistant = Assistant(rerank=False)
    rows = json.loads((SOURCES / "eval-edu.json").read_text(encoding="utf-8"))
    override = bool(os.getenv("ORTHO_MODEL"))
    result = {"model": "ORTHO_MODEL override" if override else MODEL,
              "model_revision": None if override else MODEL_REVISION,
              "adapter_enabled": bool(os.getenv("ORTHO_ADAPTER")),
              "embedding_model": EMBEDDING_MODEL, "embedding_revision": EMBEDDING_REVISION,
              "platform": platform.platform(),
              "dataset": json.loads((DATA / "stats.json").read_text(encoding="utf-8")), "modes": {}}
    started = time.perf_counter()
    if args.section in ("all", "long"):
        result["long_context"] = long_context(assistant)
        print("long", result["long_context"], flush=True)
    for mode in EVALUATION_MODES:
        scores = result["modes"][mode] = {}
        if args.section in ("all", "edu"):
            replies = educational(assistant, rows, mode)
            scores["edu"] = summarize_edu(replies)
            scores["edu_details"] = replies
            scores["recall_at_k"] = recall_curve(assistant, rows, mode)
            print(mode, scores["edu"], flush=True)
        if args.section in ("all", "exam"):
            exam = json.loads((DATA / "cmb-test.json").read_text(encoding="utf-8"))
            predictions = []
            for row in exam:
                choice, tokens = assistant.exam(row, mode, top_k=3 if mode == "baseline" else 5)
                predictions.append({"id": row["id"], "subject": row["subject"], "gold": row["answer"],
                                    "prediction": choice, "prompt_tokens": tokens})
            scores["exam"] = {"n": len(exam), "accuracy": sum(
                row["prediction"] == row["gold"] for row in predictions) / len(exam),
                "invalid_outputs": sum(not row["prediction"] for row in predictions)}
            scores["exam_details"] = predictions
            print(mode, scores["exam"], flush=True)
    result["seconds"] = round(time.perf_counter() - started, 2)
    output.parent.mkdir(parents=True, exist_ok=True)
    save_json(output, result)


if __name__ == "__main__":
    main()
