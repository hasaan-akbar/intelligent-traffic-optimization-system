"""Statistical aggregation, paired controller comparison, and performance interpretation."""

from __future__ import annotations

import csv
import math
import statistics
from collections import defaultdict
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

from scipy import stats as scipy_stats

from traffic_ml.utils.file_utils import ensure_parent_dir


@dataclass(frozen=True)
class MetricSpec:
    """Definition of one evaluated traffic performance metric."""

    key: str
    label: str
    unit: str
    lower_is_better: bool


METRIC_SPECS: tuple[MetricSpec, ...] = (
    MetricSpec("avg_waiting_time", "Average Waiting Time", "s", True),
    MetricSpec("avg_queue_length", "Average Queue Length", "veh", True),
    MetricSpec("total_delay", "Total Delay", "s", True),
    MetricSpec("max_waiting_time", "Maximum Waiting Time", "s", True),
    MetricSpec("avg_travel_time", "Average Travel Time", "s", True),
    MetricSpec("avg_speed", "Average Speed", "m/s", False),
    MetricSpec("throughput", "Throughput", "veh", False),
    MetricSpec("completion_rate", "Completion Rate", "ratio", False),
    MetricSpec("vehicles_pending", "Pending Vehicles", "veh", True),
)
METRIC_SPEC_MAP: dict[str, MetricSpec] = {m.key: m for m in METRIC_SPECS}

CONTROLLER_ORDER: tuple[str, ...] = ("fixed_time", "ga", "rl")
CONTROLLER_LABELS: dict[str, str] = {
    "fixed_time": "Fixed-Time",
    "ga": "Genetic Algorithm",
    "rl": "Reinforcement Learning",
}


@dataclass(frozen=True)
class GroupStats:
    """Summary statistics for one (scenario, controller, metric) group."""

    scenario: str
    controller: str
    metric: str
    unit: str
    direction: str
    n_success: int
    n_failed: int
    mean: float | None
    std: float | None
    min_val: float | None
    max_val: float | None

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass(frozen=True)
class PairwiseComparison:
    """Paired statistical comparison of one controller against a reference baseline."""

    scenario: str
    controller: str
    baseline: str
    metric: str
    direction: str
    n_paired: int
    baseline_mean: float | None
    controller_mean: float | None
    delta: float | None
    improvement_pct: float | None
    ci95_low: float | None
    ci95_high: float | None
    p_value: float | None
    cohens_d: float | None
    significant_at_05: bool | None

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def _to_float_or_none(value: Any) -> float | None:
    if value is None or value == "" or str(value).strip().lower() in ("none", "nan", "null"):
        return None
    try:
        numeric = float(value)
    except (TypeError, ValueError):
        return None
    return numeric if math.isfinite(numeric) else None


def is_row_successful(row: Mapping[str, Any]) -> bool:
    """Return True if a raw result row represents a completed run."""
    status = str(row.get("status", "OK")).strip().upper()
    return status in ("", "OK", "SUCCESS", "COMPLETED")


def load_results_csv(path: str | Path) -> list[dict[str, Any]]:
    """Load raw benchmark rows from a CSV file."""
    target = Path(path)
    if not target.is_file():
        raise FileNotFoundError(f"Results CSV not found: {target}")
    with target.open(newline="", encoding="utf-8") as fh:
        return list(csv.DictReader(fh))


def compute_improvement_pct(
    baseline_value: float,
    controller_value: float,
    *,
    lower_is_better: bool,
) -> float | None:
    """Compute signed percentage improvement vs. baseline (None if baseline is zero)."""
    if baseline_value == 0.0:
        return None
    if lower_is_better:
        return ((baseline_value - controller_value) / abs(baseline_value)) * 100.0
    return ((controller_value - baseline_value) / abs(baseline_value)) * 100.0


def aggregate_results(
    rows: Sequence[Mapping[str, Any]],
    metrics: Iterable[MetricSpec] = METRIC_SPECS,
) -> list[GroupStats]:
    """Aggregate per-run rows by (scenario, controller) with sample std (ddof=1)."""
    grouped: dict[tuple[str, str], list[Mapping[str, Any]]] = defaultdict(list)
    for row in rows:
        grouped[(str(row["scenario"]), str(row["controller"]))].append(row)

    metric_list = list(metrics)
    stats_out: list[GroupStats] = []

    def _sort_key(item: tuple[str, str]) -> tuple[str, int, str]:
        scen, ctrl = item
        order = CONTROLLER_ORDER.index(ctrl) if ctrl in CONTROLLER_ORDER else 99
        return (scen, order, ctrl)

    for scenario, controller in sorted(grouped, key=_sort_key):
        group_rows = grouped[(scenario, controller)]
        ok_rows = [r for r in group_rows if is_row_successful(r)]
        n_failed = len(group_rows) - len(ok_rows)

        for spec in metric_list:
            vals = [v for r in ok_rows if (v := _to_float_or_none(r.get(spec.key))) is not None]
            n_ok = len(vals)
            if n_ok == 0:
                mean_v = std_v = min_v = max_v = None
            else:
                mean_v = statistics.fmean(vals)
                std_v = statistics.stdev(vals) if n_ok > 1 else 0.0
                min_v = min(vals)
                max_v = max(vals)

            stats_out.append(
                GroupStats(
                    scenario=scenario,
                    controller=controller,
                    metric=spec.key,
                    unit=spec.unit,
                    direction="lower_is_better" if spec.lower_is_better else "higher_is_better",
                    n_success=n_ok,
                    n_failed=n_failed,
                    mean=mean_v,
                    std=std_v,
                    min_val=min_v,
                    max_val=max_v,
                )
            )
    return stats_out


def compare_pair(
    rows: Sequence[Mapping[str, Any]],
    *,
    controller: str,
    baseline: str = "fixed_time",
    metrics: Iterable[MetricSpec] = METRIC_SPECS,
) -> list[PairwiseComparison]:
    """Run paired seed-aligned statistical comparison of ``controller`` vs. ``baseline``."""
    by_scen_ctrl_seed: dict[tuple[str, str], dict[int, Mapping[str, Any]]] = defaultdict(dict)
    scenarios: set[str] = set()

    for row in rows:
        if not is_row_successful(row):
            continue
        scen = str(row["scenario"])
        ctrl = str(row["controller"])
        seed = int(row["seed"])
        scenarios.add(scen)
        by_scen_ctrl_seed[(scen, ctrl)][seed] = row

    comparisons: list[PairwiseComparison] = []
    metric_list = list(metrics)

    for scen in sorted(scenarios):
        base_map = by_scen_ctrl_seed.get((scen, baseline), {})
        ctrl_map = by_scen_ctrl_seed.get((scen, controller), {})
        common_seeds = sorted(set(base_map) & set(ctrl_map))

        for spec in metric_list:
            paired_base: list[float] = []
            paired_ctrl: list[float] = []
            for s in common_seeds:
                bv = _to_float_or_none(base_map[s].get(spec.key))
                cv = _to_float_or_none(ctrl_map[s].get(spec.key))
                if bv is not None and cv is not None:
                    paired_base.append(bv)
                    paired_ctrl.append(cv)

            n = len(paired_base)
            direction = "lower_is_better" if spec.lower_is_better else "higher_is_better"
            if n == 0:
                comparisons.append(
                    PairwiseComparison(
                        scenario=scen,
                        controller=controller,
                        baseline=baseline,
                        metric=spec.key,
                        direction=direction,
                        n_paired=0,
                        baseline_mean=None,
                        controller_mean=None,
                        delta=None,
                        improvement_pct=None,
                        ci95_low=None,
                        ci95_high=None,
                        p_value=None,
                        cohens_d=None,
                        significant_at_05=None,
                    )
                )
                continue

            base_mean = statistics.fmean(paired_base)
            ctrl_mean = statistics.fmean(paired_ctrl)
            delta = ctrl_mean - base_mean
            impr = compute_improvement_pct(
                base_mean, ctrl_mean, lower_is_better=spec.lower_is_better
            )

            diffs = [c - b for b, c in zip(paired_base, paired_ctrl)]
            ci_low = ci_high = p_val = cohens_d = None
            sig: bool | None = None

            if n >= 2:
                diff_mean = statistics.fmean(diffs)
                diff_std = statistics.stdev(diffs)
                # Guard against exact or floating-point near-zero variance where
                # the paired t-statistic is degenerate (avoids precision-loss warnings
                # and avoids fabricating statistical significance).
                zero_var_tol = 1e-12 * max(1.0, abs(diff_mean))
                if diff_std <= zero_var_tol:
                    ci_low = ci_high = diff_mean
                    p_val = None
                    cohens_d = None
                    sig = None
                else:
                    se = diff_std / math.sqrt(n)
                    t_crit = float(scipy_stats.t.ppf(0.975, df=n - 1))
                    ci_low = diff_mean - t_crit * se
                    ci_high = diff_mean + t_crit * se
                    t_res = scipy_stats.ttest_rel(paired_ctrl, paired_base)
                    p_val = float(t_res.pvalue) if math.isfinite(float(t_res.pvalue)) else None
                    cohens_d = diff_mean / diff_std
                    if p_val is not None:
                        sig = p_val < 0.05

            comparisons.append(
                PairwiseComparison(
                    scenario=scen,
                    controller=controller,
                    baseline=baseline,
                    metric=spec.key,
                    direction=direction,
                    n_paired=n,
                    baseline_mean=base_mean,
                    controller_mean=ctrl_mean,
                    delta=delta,
                    improvement_pct=impr,
                    ci95_low=ci_low,
                    ci95_high=ci_high,
                    p_value=p_val,
                    cohens_d=cohens_d,
                    significant_at_05=sig,
                )
            )
    return comparisons


def compare_to_baseline(
    rows: Sequence[Mapping[str, Any]],
    *,
    baseline: str = "fixed_time",
    metrics: Iterable[MetricSpec] = METRIC_SPECS,
) -> list[PairwiseComparison]:
    """Compare all non-baseline controllers against ``baseline``, plus ``rl`` vs ``ga``."""
    controllers = sorted(
        {str(r["controller"]) for r in rows if str(r["controller"]) != baseline},
        key=lambda c: CONTROLLER_ORDER.index(c) if c in CONTROLLER_ORDER else 99,
    )
    out: list[PairwiseComparison] = []
    for ctrl in controllers:
        out.extend(compare_pair(rows, controller=ctrl, baseline=baseline, metrics=metrics))
    if "rl" in controllers and "ga" in controllers:
        out.extend(compare_pair(rows, controller="rl", baseline="ga", metrics=metrics))
    return out


def generate_interpretation(
    rows: Sequence[Mapping[str, Any]],
    summary_stats: Sequence[GroupStats] | None = None,
) -> dict[str, Any]:
    """Produce data-driven answers to key evaluation questions from measured results."""
    stats = list(summary_stats) if summary_stats is not None else aggregate_results(rows)
    by_scen_metric: dict[tuple[str, str], list[GroupStats]] = defaultdict(list)
    scenarios: set[str] = set()
    for item in stats:
        if item.mean is not None:
            by_scen_metric[(item.scenario, item.metric)].append(item)
            scenarios.add(item.scenario)

    winners: dict[str, dict[str, Any]] = {}
    consistency: dict[str, str] = {}

    for scen in sorted(scenarios):
        winners[scen] = {}
        for spec in METRIC_SPECS:
            candidates = by_scen_metric.get((scen, spec.key), [])
            if not candidates:
                continue
            best = (
                min(candidates, key=lambda x: x.mean)  # type: ignore[arg-type]
                if spec.lower_is_better
                else max(candidates, key=lambda x: x.mean)  # type: ignore[arg-type]
            )
            winners[scen][spec.key] = {
                "best_controller": best.controller,
                "mean": round(best.mean, 4) if best.mean is not None else None,
                "std": round(best.std, 4) if best.std is not None else None,
            }

        wait_candidates = by_scen_metric.get((scen, "avg_waiting_time"), [])
        if wait_candidates:
            most_consistent = min(
                wait_candidates, key=lambda x: x.std if x.std is not None else float("inf")
            )
            consistency[scen] = most_consistent.controller

    return {
        "best_by_scenario_and_metric": winners,
        "most_consistent_on_waiting_time": consistency,
        "total_rows": len(rows),
        "successful_rows": sum(1 for r in rows if is_row_successful(r)),
        "failed_rows": sum(1 for r in rows if not is_row_successful(r)),
    }


def save_summary_csv(stats: Sequence[GroupStats], path: str | Path) -> Path:
    """Write aggregated summary statistics to CSV."""
    target = ensure_parent_dir(path)
    fieldnames = list(GroupStats.__dataclass_fields__)
    with target.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=fieldnames)
        writer.writeheader()
        for item in stats:
            writer.writerow(item.to_dict())
    return target


def save_comparison_csv(comparisons: Sequence[PairwiseComparison], path: str | Path) -> Path:
    """Write pairwise statistical comparison rows to CSV."""
    target = ensure_parent_dir(path)
    fieldnames = list(PairwiseComparison.__dataclass_fields__)
    with target.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=fieldnames)
        writer.writeheader()
        for item in comparisons:
            writer.writerow(item.to_dict())
    return target
