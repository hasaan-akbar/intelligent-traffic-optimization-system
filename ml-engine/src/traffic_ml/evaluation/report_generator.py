"""Comparative chart generation and academic PDF reporting for Phase 5."""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from datetime import datetime
from pathlib import Path
from typing import Any

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from matplotlib.backends.backend_pdf import PdfPages

from traffic_ml.evaluation.comparison import (
    CONTROLLER_LABELS,
    CONTROLLER_ORDER,
    GroupStats,
    MetricSpec,
    PairwiseComparison,
    aggregate_results,
    compare_to_baseline,
)
from traffic_ml.utils.file_utils import ensure_parent_dir

_CONTROLLER_COLORS: dict[str, str] = {
    "fixed_time": "#64748B",
    "ga": "#2563EB",
    "rl": "#059669",
}

CHART_METRICS: tuple[tuple[str, str], ...] = (
    ("avg_waiting_time", "waiting_time_comparison.png"),
    ("avg_queue_length", "queue_length_comparison.png"),
    ("total_delay", "total_delay_comparison.png"),
    ("max_waiting_time", "max_waiting_time_comparison.png"),
    ("avg_travel_time", "travel_time_comparison.png"),
    ("avg_speed", "average_speed_comparison.png"),
    ("throughput", "throughput_comparison.png"),
    ("completion_rate", "completion_rate_comparison.png"),
)


def _lookup_stats(
    stats: Sequence[GroupStats],
) -> dict[tuple[str, str, str], GroupStats]:
    return {(s.scenario, s.controller, s.metric): s for s in stats}


def generate_charts(
    rows: Sequence[Mapping[str, Any]],
    output_dir: str | Path,
    *,
    summary_stats: Sequence[GroupStats] | None = None,
    comparisons: Sequence[PairwiseComparison] | None = None,
    dpi: int = 200,
) -> dict[str, Path]:
    """Generate 8 per-metric PNG charts and 1 overall multi-metric improvement chart."""
    out_dir = Path(output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    stats = list(summary_stats) if summary_stats is not None else aggregate_results(rows)
    comps = list(comparisons) if comparisons is not None else compare_to_baseline(rows)
    lookup = _lookup_stats(stats)

    scenarios = sorted({s.scenario for s in stats})
    controllers = [c for c in CONTROLLER_ORDER if any(s.controller == c for s in stats)]
    chart_paths: dict[str, Path] = {}

    for metric_key, filename in CHART_METRICS:
        sample = next((s for s in stats if s.metric == metric_key), None)
        if sample is None:
            continue

        fig, ax = plt.subplots(figsize=(8.0, 4.6))
        x = np.arange(len(scenarios))
        width = 0.25 if len(controllers) >= 3 else 0.35

        for idx, ctrl in enumerate(controllers):
            means: list[float] = []
            stds: list[float] = []
            for scen in scenarios:
                item = lookup.get((scen, ctrl, metric_key))
                means.append(item.mean if item and item.mean is not None else 0.0)
                stds.append(item.std if item and item.std is not None else 0.0)

            offset = (idx - (len(controllers) - 1) / 2.0) * width
            bars = ax.bar(
                x + offset,
                means,
                width,
                yerr=stds,
                capsize=4,
                label=CONTROLLER_LABELS.get(ctrl, ctrl),
                color=_CONTROLLER_COLORS.get(ctrl, "#334155"),
                edgecolor="#0F172A",
                linewidth=0.6,
            )
            for bar, val in zip(bars, means):
                ax.text(
                    bar.get_x() + bar.get_width() / 2.0,
                    bar.get_height(),
                    f"{val:.2f}" if val < 100 else f"{val:.0f}",
                    ha="center",
                    va="bottom",
                    fontsize=8,
                )

        direction_note = (
            "lower is better" if sample.direction == "lower_is_better" else "higher is better"
        )
        title_label = metric_key.replace("_", " ").title()
        ax.set_title(
            f"{title_label} by Scenario ({direction_note})", fontsize=12, fontweight="bold"
        )
        ax.set_ylabel(f"{title_label} ({sample.unit})", fontsize=10)
        ax.set_xticks(x)
        ax.set_xticklabels([s.replace("_", " ").title() for s in scenarios], fontsize=10)
        ax.grid(axis="y", linestyle="--", alpha=0.4)
        ax.set_axisbelow(True)
        ax.legend(frameon=True, fontsize=9)
        fig.tight_layout()

        dest = out_dir / filename
        fig.savefig(dest, dpi=dpi)
        plt.close(fig)
        chart_paths[metric_key] = dest

    # Overall multi-metric percentage improvement vs Fixed-Time (individual metrics only).
    overall_path = out_dir / "overall_performance_comparison.png"
    _generate_overall_improvement_chart(comps, scenarios, overall_path, dpi=dpi)
    chart_paths["overall_comparison"] = overall_path
    return chart_paths


def _generate_overall_improvement_chart(
    comparisons: Sequence[PairwiseComparison],
    scenarios: Sequence[str],
    output_path: Path,
    *,
    dpi: int = 200,
) -> None:
    key_metrics = [
        "avg_waiting_time",
        "avg_queue_length",
        "total_delay",
        "max_waiting_time",
        "avg_travel_time",
        "avg_speed",
        "throughput",
        "completion_rate",
    ]
    n_scen = max(1, len(scenarios))
    fig, axes = plt.subplots(1, n_scen, figsize=(6.5 * n_scen, 5.2), sharey=True)
    if n_scen == 1:
        axes = [axes]

    comp_map = {
        (c.scenario, c.controller, c.metric): c
        for c in comparisons
        if c.baseline == "fixed_time"
    }
    ctrls = [c for c in ("ga", "rl") if any(k[1] == c for k in comp_map)]
    y = np.arange(len(key_metrics))
    height = 0.35

    for ax, scen in zip(axes, scenarios):
        for idx, ctrl in enumerate(ctrls):
            vals = []
            for m in key_metrics:
                item = comp_map.get((scen, ctrl, m))
                val = item.improvement_pct if item and item.improvement_pct is not None else 0.0
                vals.append(val)
            offset = (idx - (len(ctrls) - 1) / 2.0) * height
            ax.barh(
                y + offset,
                vals,
                height,
                label=f"{CONTROLLER_LABELS.get(ctrl, ctrl)} vs Fixed-Time",
                color=_CONTROLLER_COLORS.get(ctrl, "#334155"),
                edgecolor="#0F172A",
                linewidth=0.5,
            )
        ax.axvline(0.0, color="#0F172A", linewidth=0.9)
        ax.set_title(f"{scen.replace('_', ' ').title()} Scenario", fontsize=11, fontweight="bold")
        ax.set_xlabel("Improvement vs. Fixed-Time (%)\n(+ = better, - = worse)", fontsize=9)
        ax.set_yticks(y)
        ax.set_yticklabels([m.replace("_", " ").title() for m in key_metrics], fontsize=9)
        ax.grid(axis="x", linestyle="--", alpha=0.4)
        ax.set_axisbelow(True)
        if ctrls:
            ax.legend(fontsize=8, loc="best")

    fig.suptitle(
        "Per-Metric Percentage Improvement over Fixed-Time Baseline",
        fontsize=12,
        fontweight="bold",
    )
    fig.tight_layout()
    fig.savefig(output_path, dpi=dpi)
    plt.close(fig)


def generate_pdf_report(
    *,
    summary_stats: Sequence[GroupStats],
    comparisons: Sequence[PairwiseComparison],
    interpretation: Mapping[str, Any],
    chart_paths: Mapping[str, Path],
    metadata: Mapping[str, Any],
    output_path: str | Path,
) -> Path:
    """Create a multi-page academic PDF evaluation report with tables and charts."""
    target = ensure_parent_dir(output_path)
    generated_at = datetime.now().strftime("%Y-%m-%d %H:%M")

    with PdfPages(target) as pdf:
        _add_cover_and_executive_summary(pdf, metadata, interpretation, generated_at)
        _add_methodology_page(pdf, metadata)

        scenarios = sorted({s.scenario for s in summary_stats})
        for scen in scenarios:
            _add_scenario_results_page(pdf, scen, summary_stats, comparisons)

        _add_chart_grid_pages(pdf, chart_paths)
        _add_interpretation_and_limitations_page(pdf, interpretation, metadata, chart_paths)

    return target


def _add_cover_and_executive_summary(
    pdf: PdfPages,
    metadata: Mapping[str, Any],
    interpretation: Mapping[str, Any],
    generated_at: str,
) -> None:
    fig = plt.figure(figsize=(8.5, 11.0))
    fig.patch.set_facecolor("white")
    ax = fig.add_axes([0.08, 0.06, 0.84, 0.88])
    ax.axis("off")

    ax.text(
        0.5,
        0.92,
        "Intelligent Traffic Signal Optimization System (ITSOS)",
        ha="center",
        va="top",
        fontsize=17,
        fontweight="bold",
        color="#0F172A",
    )
    ax.text(
        0.5,
        0.87,
        "Phase 5 — Comprehensive Controller Evaluation & Benchmark Report",
        ha="center",
        va="top",
        fontsize=13,
        color="#1E40AF",
    )
    ax.text(
        0.5,
        0.82,
        f"Generated: {generated_at}  |  Simulator: Eclipse SUMO + TraCI",
        ha="center",
        va="top",
        fontsize=10,
        color="#475569",
    )

    lines = [
        "1. EXECUTIVE SUMMARY",
        f"Total simulation runs executed: {interpretation.get('total_rows', 0)} "
        f"(Successful: {interpretation.get('successful_rows', 0)}, "
        f"Failed: {interpretation.get('failed_rows', 0)}).",
        f"Scenarios evaluated: {', '.join(metadata.get('scenarios', []))}.",
        f"Controllers evaluated: {', '.join(metadata.get('controllers', []))}.",
        f"Evaluation seeds: {metadata.get('seeds', [])}  |  "
        f"Duration per episode: {metadata.get('end_time', 3600)} s.",
        "",
        "2. PROJECT OVERVIEW & OBJECTIVES",
        "ITSOS evaluates adaptive and evolutionary traffic signal control strategies on a",
        "four-way signalized urban intersection (junction C, 2 lanes/approach, 4-phase",
        "NS/EW signal program with 3 s yellow clearance and ISR-04 safety bounds).",
        "Phase 5 benchmarks Fixed-Time (42 s / 42 s baseline), Genetic Algorithm (GA),",
        "and Tabular Q-Learning Reinforcement Learning (RL) under identical unseen seeds.",
        "",
        "3. KEY WINNERS BY SCENARIO & METRIC (ACTUAL MEASURED RESULTS)",
    ]

    best_map = interpretation.get("best_by_scenario_and_metric", {})
    for scen, metrics in best_map.items():
        lines.append(f"  Scenario: {scen}")
        for mkey in ("avg_waiting_time", "avg_queue_length", "total_delay", "throughput"):
            info = metrics.get(mkey)
            if info:
                cname = CONTROLLER_LABELS.get(info["best_controller"], info["best_controller"])
                lines.append(
                    f"    - {mkey}: {cname} (mean={info['mean']}, std={info['std']})"
                )

    ax.text(0.02, 0.74, "\n".join(lines), va="top", ha="left", fontsize=9.5, family="monospace")
    pdf.savefig(fig)
    plt.close(fig)


def _add_methodology_page(pdf: PdfPages, metadata: Mapping[str, Any]) -> None:
    fig = plt.figure(figsize=(8.5, 11.0))
    ax = fig.add_axes([0.08, 0.06, 0.84, 0.88])
    ax.axis("off")

    policies = metadata.get("policies", {})
    lines = [
        "4. EXPERIMENTAL METHODOLOGY & SUMO CONFIGURATION",
        "  - Network: simulation/networks/four_way_intersection/intersection.net.xml",
        "  - Signal Program: 4 phases (NS_GREEN, NS_YELLOW 3s, EW_GREEN, EW_YELLOW 3s).",
        "  - Safety Bounds (ISR-04): MIN_GREEN = 10 s, MAX_GREEN = 60 s, no conflicting greens.",
        "  - Demand Shaping: Deterministic U-turn rerouting + seeded approach cloning.",
        "",
        "5. SCENARIO DEFINITIONS",
        "  - balanced:  route_set=high, scale=2.5, multipliers N=1.0, E=1.0, S=1.0, W=1.0",
        "  - rush_hour: route_set=high, scale=1.2, multipliers N=2.5, E=1.0, S=2.5, W=1.0",
        "",
        "6. CONTROLLER CONFIGURATIONS & POLICIES",
        "  - Fixed-Time: Constant 42 s NS green / 42 s EW green baseline.",
        f"  - GA (balanced):  {policies.get('ga_balanced', 'N/A')}",
        f"  - GA (rush_hour): {policies.get('ga_rush_hour', 'N/A')}",
        f"  - RL (balanced):  {policies.get('rl_balanced', 'N/A')} (frozen inference)",
        f"  - RL (rush_hour): {policies.get('rl_rush_hour', 'N/A')} (frozen inference)",
        "",
        "7. EVALUATION METRICS & STATISTICAL METHODOLOGY",
        "  - Lower is better: avg_waiting_time (s), avg_queue_length (veh), total_delay (s),",
        "    max_waiting_time (s), avg_travel_time (s), vehicles_pending (veh).",
        "  - Higher is better: avg_speed (m/s), throughput (veh), completion_rate (ratio).",
        "  - Summary statistics: sample mean and sample standard deviation (ddof=1).",
        "  - Paired comparison: matching-seed two-sided paired t-test, 95% confidence",
        "    interval on paired differences, and paired Cohen's d effect size.",
        "  - Statistical caution: With n=5 seeds (df=4), p-values have limited power;",
        "    practical magnitude and consistency across seeds are reported alongside p.",
    ]
    ax.text(0.02, 0.96, "\n".join(lines), va="top", ha="left", fontsize=9.2, family="monospace")
    pdf.savefig(fig)
    plt.close(fig)


def _add_scenario_results_page(
    pdf: PdfPages,
    scenario: str,
    summary_stats: Sequence[GroupStats],
    comparisons: Sequence[PairwiseComparison],
) -> None:
    fig = plt.figure(figsize=(8.5, 11.0))
    ax = fig.add_axes([0.06, 0.06, 0.88, 0.88])
    ax.axis("off")

    lookup = _lookup_stats(summary_stats)
    comp_lookup = {
        (c.controller, c.metric): c
        for c in comparisons
        if c.scenario == scenario and c.baseline == "fixed_time"
    }

    ax.text(
        0.0,
        0.98,
        f"SCENARIO RESULTS: {scenario.upper()} (Mean ± Std over Seeds)",
        fontsize=12,
        fontweight="bold",
        color="#0F172A",
    )

    header = (
        f"{'Metric':<19} {'Fixed-Time':>16} {'GA':>16} {'RL':>16} "
        f"{'GA vs FT':>10} {'RL vs FT':>10}"
    )
    rows_txt = [header, "-" * len(header)]
    for spec in _all_metric_specs_from_stats(summary_stats):
        ft = lookup.get((scenario, "fixed_time", spec.key))
        ga = lookup.get((scenario, "ga", spec.key))
        rl = lookup.get((scenario, "rl", spec.key))

        def _fmt(item: GroupStats | None) -> str:
            if item is None or item.mean is None:
                return "N/A"
            std = item.std or 0.0
            if abs(item.mean) >= 1000:
                return f"{item.mean:.0f}±{std:.0f}"
            return f"{item.mean:.2f}±{std:.2f}"

        def _fmt_pct(ctrl: str) -> str:
            c = comp_lookup.get((ctrl, spec.key))
            if c is None or c.improvement_pct is None:
                return "N/A"
            sig = "*" if c.significant_at_05 else ""
            return f"{c.improvement_pct:+.1f}%{sig}"

        rows_txt.append(
            f"{spec.key:<19} {_fmt(ft):>16} {_fmt(ga):>16} {_fmt(rl):>16} "
            f"{_fmt_pct('ga'):>10} {_fmt_pct('rl'):>10}"
        )

    rows_txt.append("")
    rows_txt.append("(* paired t-test p < 0.05 vs Fixed-Time; positive % = better)")
    rows_txt.append("")
    rows_txt.append("PAIRED STATISTICAL DETAILS (p-value / Cohen's d vs Fixed-Time)")
    rows_txt.append("-" * 78)
    for ctrl in ("ga", "rl"):
        rows_txt.append(f"Controller: {CONTROLLER_LABELS.get(ctrl, ctrl)}")
        for mkey in ("avg_waiting_time", "avg_queue_length", "total_delay", "throughput"):
            c = comp_lookup.get((ctrl, mkey))
            if c is None or c.p_value is None:
                continue
            d_str = f"{c.cohens_d:.2f}" if c.cohens_d is not None else "N/A"
            rows_txt.append(
                f"  {mkey:<18} n={c.n_paired}  delta={c.delta:+.2f}  "
                f"95%CI=[{c.ci95_low:.2f}, {c.ci95_high:.2f}]  p={c.p_value:.4f}  d={d_str}"
            )

    ax.text(0.0, 0.93, "\n".join(rows_txt), va="top", ha="left", fontsize=8.3, family="monospace")
    pdf.savefig(fig)
    plt.close(fig)


def _all_metric_specs_from_stats(stats: Sequence[GroupStats]) -> list[MetricSpec]:
    seen: dict[str, MetricSpec] = {}
    for s in stats:
        if s.metric not in seen:
            seen[s.metric] = MetricSpec(
                key=s.metric,
                label=s.metric,
                unit=s.unit,
                lower_is_better=(s.direction == "lower_is_better"),
            )
    return list(seen.values())


def _add_chart_grid_pages(pdf: PdfPages, chart_paths: Mapping[str, Path]) -> None:
    ordered = [Path(p) for _, p in chart_paths.items() if Path(p).is_file()]
    # Place 2 charts per portrait page for crisp readability.
    for i in range(0, len(ordered), 2):
        batch = ordered[i : i + 2]
        fig, axes = plt.subplots(len(batch), 1, figsize=(8.5, 11.0))
        if len(batch) == 1:
            axes = [axes]
        for ax, img_path in zip(axes, batch):
            img = plt.imread(img_path)
            ax.imshow(img)
            ax.axis("off")
        fig.tight_layout()
        pdf.savefig(fig)
        plt.close(fig)


def _add_interpretation_and_limitations_page(
    pdf: PdfPages,
    interpretation: Mapping[str, Any],
    metadata: Mapping[str, Any],
    chart_paths: Mapping[str, Path],
) -> None:
    fig = plt.figure(figsize=(8.5, 11.0))
    ax = fig.add_axes([0.08, 0.06, 0.84, 0.88])
    ax.axis("off")

    consistency = interpretation.get("most_consistent_on_waiting_time", {})
    lines = [
        "8. PERFORMANCE INTERPRETATION & TRADE-OFFS",
        f"  - Most consistent waiting time across seeds: {consistency}",
        "  - Congestion vs. Throughput: Shorter/adaptive green splits often reduce",
        "    waiting time and queue length, while slightly altering cycle-boundary",
        "    completion counts depending on phase clearance overhead.",
        "  - Scenario Sensitivity: Asymmetric demand (rush_hour) magnifies the",
        "    weakness of static symmetric 42s/42s Fixed-Time control compared to",
        "    balanced symmetric demand.",
        "",
        "9. STATISTICAL LIMITATIONS & THREATS TO VALIDITY",
        "  - RL Training Budget: Both rl_balanced.json and rl_rush_hour.json were",
        "    trained for 6 episodes (end=600s, seeds 1-3) — a compact academic budget",
        "    that leaves epsilon > 0.70 and many tabular states unvisited.",
        "  - GA Search Budget: GA plans were evolved over 6 generations (pop=8,",
        "    end=900s, seeds 1-2); deeper search could further refine green splits.",
        "  - Sample Size: 5 unseen seeds (101-105) yield df=4 for paired t-tests.",
        "  - Single Intersection: Findings apply to this 4-way SUMO topology only.",
        "",
        "10. FUTURE IMPROVEMENTS & RECOMMENDATIONS",
        "  - Train tabular Q-Learning for 30-50 episodes at full 1200s horizon.",
        "  - Extend to multi-intersection corridors and live CV density coupling.",
        "  - Connect Phase 5 evaluation outputs to Express.js backend & React UI.",
        "",
        "11. REFERENCED ARTIFACTS",
        f"  - Output Directory: {metadata.get('output_dir', 'datasets/processed/phase5')}",
        f"  - Charts Generated: {len(chart_paths)} PNG figures",
    ]
    ax.text(0.02, 0.96, "\n".join(lines), va="top", ha="left", fontsize=9.2, family="monospace")
    pdf.savefig(fig)
    plt.close(fig)
