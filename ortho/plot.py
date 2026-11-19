import json

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.ticker import PercentFormatter

from .settings import DOCS, EXPERIMENTS


def main():
    results = json.loads((EXPERIMENTS / "results.json").read_text(encoding="utf-8"))
    audit = json.loads((EXPERIMENTS / "audit.json").read_text(encoding="utf-8"))
    colors = {"baseline": "#77898e", "optimized": "#14634f"}
    labels = {"baseline": "Baseline", "optimized": "Optimized"}
    fig, (curve, bars) = plt.subplots(1, 2, figsize=(12.2, 4.4), layout="constrained",
                                      gridspec_kw={"width_ratios": [0.86, 1.14]})
    for i, (mode, stats) in enumerate(results["modes"].items()):
        points = stats["recall_at_k"]
        k = [int(rank) for rank in points]
        curve.plot(k, list(points.values()), marker="o", linewidth=2,
                   color=colors[mode], label=labels[mode])
        answered = {row["id"] for row in stats["edu_details"] if row["status"] == "answered"}
        if not set(audit[mode]) <= answered:
            raise ValueError("人工复核记录包含未回答的题目")
        values = [stats["exam"]["accuracy"], stats["edu"]["accuracy"], stats["edu"]["citation_f1"],
                  len(audit[mode]) / max(len(answered), 1)]
        columns = [j + (i - 0.5) * 0.34 for j in range(len(values))]
        plotted = bars.bar(columns, values, width=0.34, color=colors[mode])
        bars.bar_label(plotted, labels=[f"{x:.0%}" for x in values], padding=3, fontsize=9)
    curve.set(title="Evidence retrieval recall", xlabel="Number of retrieved passages (K)",
              ylabel="Recall", ylim=(0.52, 1.07), xticks=k)
    curve.legend(loc="lower right", frameon=False)
    bars.set(title="End-to-end evaluation", ylim=(0, 1.12),
             xticks=range(4), xticklabels=["CMB accuracy", "QA rubric match", "Citation F1", "Hallucination"])
    for ax in (curve, bars):
        ax.yaxis.set_major_formatter(PercentFormatter(1))
        ax.grid(axis="y", alpha=0.2)
        ax.set_axisbelow(True)
        ax.spines[["top", "right"]].set_visible(False)
    fig.savefig(DOCS / "evaluation.png", dpi=180, facecolor="white")


if __name__ == "__main__":
    main()
