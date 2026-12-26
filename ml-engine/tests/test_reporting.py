"""Unit tests for Phase 5 comparison, statistical analysis, charts, and PDF reporting."""

from __future__ import annotations

import statistics
from pathlib import Path

import pytest

from traffic_ml.evaluation.comparison import (
    aggregate_results,
    compare_pair,
    compare_to_baseline,
    compute_improvement_pct,
    generate_interpretation,
    save_comparison_csv,
    save_summary_csv,
)
from traffic_ml.evaluation.report_generator import generate_charts, generate_pdf_report


def _synthetic_rows() -> list[dict]:
    rows: list[dict] = []
    # Two scenarios x 3 controllers x 3 paired seeds
    data = {
        ("balanced", "fixed_time"): [
            (101, 20.0, 15.0, 1000.0, 100.0, 80.0, 7.0, 2900, 0.98, 1),
            (102, 22.0, 17.0, 1100.0, 110.0, 82.0, 7.2, 2910, 0.98, 2),
            (103, 21.0, 16.0, 1050.0, 105.0, 81.0, 7.1, 2905, 0.98, 0),
        ],
        ("balanced", "ga"): [
            (101, 18.0, 13.0, 950.0, 95.0, 78.0, 7.4, 2920, 0.99, 0),
            (102, 19.0, 14.0, 980.0, 98.0, 79.0, 7.5, 2930, 0.99, 0),
            (103, 18.5, 13.5, 965.0, 96.0, 78.5, 7.45, 2925, 0.99, 0),
        ],
        ("balanced", "rl"): [
            (101, 17.0, 12.0, 900.0, 90.0, 76.0, 7.6, 2890, 0.97, 1),
            (102, 17.5, 12.5, 910.0, 92.0, 77.0, 7.7, 2895, 0.97, 0),
            (103, 17.2, 12.2, 905.0, 91.0, 76.5, 7.65, 2892, 0.97, 1),
        ],
        ("rush_hour", "fixed_time"): [
            (101, 50.0, 35.0, 2000.0, 400.0, 120.0, 4.8, 2450, 0.96, 10),
            (102, 52.0, 36.0, 2100.0, 420.0, 122.0, 4.7, 2440, 0.96, 12),
            (103, 48.0, 34.0, 1950.0, 390.0, 118.0, 4.9, 2460, 0.96, 8),
        ],
        ("rush_hour", "ga"): [
            (101, 10.0, 6.0, 600.0, 80.0, 66.0, 9.0, 2520, 0.98, 2),
            (102, 11.0, 6.5, 620.0, 82.0, 67.0, 8.9, 2515, 0.98, 3),
            (103, 9.0, 5.5, 580.0, 78.0, 65.0, 9.1, 2525, 0.98, 1),
        ],
        ("rush_hour", "rl"): [
            (101, 12.0, 7.0, 650.0, 85.0, 68.0, 8.8, 2500, 0.97, 3),
            (102, 13.0, 7.5, 670.0, 88.0, 69.0, 8.7, 2495, 0.97, 4),
            (103, 11.0, 6.5, 630.0, 82.0, 67.0, 8.9, 2505, 0.97, 2),
        ],
    }
    for (scen, ctrl), entries in data.items():
        for seed, wait, q, delay, max_w, tt, spd, thr, compl, pend in entries:
            rows.append(
                {
                    "status": "OK",
                    "scenario": scen,
                    "controller": ctrl,
                    "seed": seed,
                    "avg_waiting_time": wait,
                    "avg_queue_length": q,
                    "total_delay": delay,
                    "max_waiting_time": max_w,
                    "avg_travel_time": tt,
                    "avg_speed": spd,
                    "throughput": thr,
                    "completion_rate": compl,
                    "vehicles_pending": pend,
                }
            )
    return rows


def test_improvement_percentage_directions_and_zero_baseline() -> None:
    # Lower is better: 50 -> 10 is +80% improvement.
    assert compute_improvement_pct(50.0, 10.0, lower_is_better=True) == pytest.approx(80.0)
    # Higher is better: 100 -> 120 is +20% improvement.
    assert compute_improvement_pct(100.0, 120.0, lower_is_better=False) == pytest.approx(20.0)
    # Zero baseline safely returns None instead of ZeroDivisionError.
    assert compute_improvement_pct(0.0, 5.0, lower_is_better=True) is None


def test_aggregation_handles_failed_runs_and_missing_metrics() -> None:
    rows = _synthetic_rows()
    rows.append(
        {
            "status": "FAILED",
            "scenario": "balanced",
            "controller": "ga",
            "seed": 104,
            "avg_waiting_time": 999.0,  # must NOT be averaged into OK runs
        }
    )
    rows.append(
        {
            "status": "OK",
            "scenario": "balanced",
            "controller": "ga",
            "seed": 105,
            "avg_waiting_time": "",  # missing metric value
        }
    )

    stats = aggregate_results(rows)
    ga_bal_wait = next(
        s
        for s in stats
        if s.scenario == "balanced" and s.controller == "ga" and s.metric == "avg_waiting_time"
    )
    assert ga_bal_wait.n_success == 3
    assert ga_bal_wait.n_failed == 1
    assert ga_bal_wait.mean == pytest.approx(18.5)
    assert ga_bal_wait.std == pytest.approx(statistics.stdev([18.0, 19.0, 18.5]))
    assert ga_bal_wait.min_val == pytest.approx(18.0)
    assert ga_bal_wait.max_val == pytest.approx(19.0)


def test_paired_seed_alignment_and_statistics() -> None:
    rows = _synthetic_rows()
    # Add an unpaired seed 999 for GA only — must not be included in paired stats.
    rows.append(
        {
            "status": "OK",
            "scenario": "rush_hour",
            "controller": "ga",
            "seed": 999,
            "avg_waiting_time": 1.0,
        }
    )
    comps = compare_pair(rows, controller="ga", baseline="fixed_time")
    rush_wait = next(
        c for c in comps if c.scenario == "rush_hour" and c.metric == "avg_waiting_time"
    )
    assert rush_wait.n_paired == 3
    assert rush_wait.baseline_mean == pytest.approx(50.0)
    assert rush_wait.controller_mean == pytest.approx(10.0)
    assert rush_wait.improvement_pct == pytest.approx(80.0)
    assert rush_wait.p_value is not None and rush_wait.p_value < 0.05
    assert rush_wait.significant_at_05 is True
    assert rush_wait.ci95_low is not None and rush_wait.ci95_high is not None


def test_charts_csvs_and_pdf_report_generation(tmp_path: Path) -> None:
    rows = _synthetic_rows()
    stats = aggregate_results(rows)
    comps = compare_to_baseline(rows)
    interp = generate_interpretation(rows, stats)

    assert interp["best_by_scenario_and_metric"]["rush_hour"]["avg_waiting_time"][
        "best_controller"
    ] == "ga"
    assert interp["best_by_scenario_and_metric"]["balanced"]["avg_waiting_time"][
        "best_controller"
    ] == "rl"

    sum_csv = save_summary_csv(stats, tmp_path / "summary.csv")
    cmp_csv = save_comparison_csv(comps, tmp_path / "comparison.csv")
    assert sum_csv.is_file() and sum_csv.stat().st_size > 0
    assert cmp_csv.is_file() and cmp_csv.stat().st_size > 0

    chart_paths = generate_charts(
        rows, tmp_path, summary_stats=stats, comparisons=comps, dpi=100
    )
    assert len(chart_paths) == 9
    for path in chart_paths.values():
        assert path.is_file() and path.stat().st_size > 0

    pdf_path = generate_pdf_report(
        summary_stats=stats,
        comparisons=comps,
        interpretation=interp,
        chart_paths=chart_paths,
        metadata={
            "scenarios": ["balanced", "rush_hour"],
            "controllers": ["fixed_time", "ga", "rl"],
            "seeds": [101, 102, 103],
            "end_time": 3600.0,
            "output_dir": str(tmp_path),
            "policies": {},
        },
        output_path=tmp_path / "report.pdf",
    )
    assert pdf_path.is_file()
    header = pdf_path.read_bytes()[:5]
    assert header == b"%PDF-"
