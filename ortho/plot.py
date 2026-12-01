import argparse
import json
from hashlib import sha256
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.ticker import PercentFormatter

from .settings import EVALUATION_MODES, EVALUATION_RUNS, EXPERIMENTS

ARCHIVED_RESULTS = EXPERIMENTS / "results.json"
ARCHIVED_AUDIT = EXPERIMENTS / "audit.json"


def load_plot_data(results_path, audit_path):
    raw_results = results_path.read_bytes()
    results = json.loads(raw_results)
    modes = results.get("modes") if isinstance(results, dict) else None
    required_fields = {"recall_at_k", "edu_details", "edu", "exam"}
    if not isinstance(modes, dict) or any(
        not isinstance(modes.get(mode), dict) or not required_fields <= modes[mode].keys()
        for mode in EVALUATION_MODES
    ):
        raise ValueError("作图需要包含科普和医考指标的完整评估结果（--section all）。")

    audit = None
    if audit_path is not None:
        audit = json.loads(audit_path.read_text(encoding="utf-8"))
        if not isinstance(audit, dict) or audit.get("results_sha256") != sha256(raw_results).hexdigest():
            raise ValueError("人工复核与评估结果的 SHA-256 不匹配。")
        for mode in EVALUATION_MODES:
            answered = {row["id"] for row in modes[mode]["edu_details"] if row["status"] == "answered"}
            if not isinstance(audit.get(mode), dict) or not audit[mode].keys() <= answered:
                raise ValueError(f"人工复核记录的 {mode} 分组缺失或包含未回答的题目。")
    return modes, audit


def main():
    parser = argparse.ArgumentParser(description="绘制骨科评估结果，可附上对应的人工复核")
    parser.add_argument("--results", type=Path, default=ARCHIVED_RESULTS)
    parser.add_argument("--audit", type=Path)
    parser.add_argument("--output", type=Path, default=EVALUATION_RUNS / "evaluation.png")
    args = parser.parse_args()
    audit_path = args.audit
    if audit_path is None and args.results.resolve() == ARCHIVED_RESULTS.resolve():
        audit_path = ARCHIVED_AUDIT
    try:
        modes, audit = load_plot_data(args.results, audit_path)
    except (OSError, ValueError) as error:
        parser.error(str(error))
    colors = {"baseline": "#77898e", "optimized": "#14634f"}
    labels = {"baseline": "Baseline", "optimized": "Optimized"}
    metrics = ["CMB accuracy", "QA rubric match", "Citation F1"]
    if audit is not None:
        metrics.append("Hallucination")
    fig, (curve, bars) = plt.subplots(1, 2, figsize=(12.2, 4.4), layout="constrained",
                                      gridspec_kw={"width_ratios": [0.86, 1.14]})
    for i, mode in enumerate(EVALUATION_MODES):
        stats = modes[mode]
        points = stats["recall_at_k"]
        k = [int(rank) for rank in points]
        curve.plot(k, list(points.values()), marker="o", linewidth=2,
                   color=colors[mode], label=labels[mode])
        values = [stats["exam"]["accuracy"], stats["edu"]["accuracy"], stats["edu"]["citation_f1"]]
        if audit is not None:
            answered = sum(row["status"] == "answered" for row in stats["edu_details"])
            values.append(len(audit[mode]) / max(answered, 1))
        columns = [j + (i - 0.5) * 0.34 for j in range(len(values))]
        plotted = bars.bar(columns, values, width=0.34, color=colors[mode])
        bars.bar_label(plotted, labels=[f"{x:.0%}" for x in values], padding=3, fontsize=9)
    curve.set(title="Evidence retrieval recall", xlabel="Number of retrieved passages (K)",
              ylabel="Recall", ylim=(0.52, 1.07), xticks=k)
    curve.legend(loc="lower right", frameon=False)
    bars.set(title="End-to-end evaluation", ylim=(0, 1.12),
             xticks=range(len(metrics)), xticklabels=metrics)
    for ax in (curve, bars):
        ax.yaxis.set_major_formatter(PercentFormatter(1))
        ax.grid(axis="y", alpha=0.2)
        ax.set_axisbelow(True)
        ax.spines[["top", "right"]].set_visible(False)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(args.output, dpi=180, facecolor="white")


if __name__ == "__main__":
    main()
