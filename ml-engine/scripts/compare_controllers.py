"""Run the full 3-controller benchmark, statistical comparison, charts, and PDF report.

Example (from the project root)::

    python ml-engine/scripts/compare_controllers.py --resume
"""

from __future__ import annotations

import argparse
import csv
import logging
import sys
import time
from datetime import datetime
from pathlib import Path
from typing import Any

from traffic_ml.config import (
    ARTIFACTS_DIR,
    DEFAULT_END_TIME_S,
    DEFAULT_GREEN_S,
    EVAL_SCENARIO_FILES,
    EVAL_SEEDS,
    RESULTS_DIR,
    RL_POLICIES_DIR,
    scenario_run_config,
)
from traffic_ml.controllers.ga_controller import load_ga_plan
from traffic_ml.evaluation.benchmark import make_factory, results_to_rows, run_episode
from traffic_ml.evaluation.comparison import (
    aggregate_results,
    compare_to_baseline,
    generate_interpretation,
    is_row_successful,
    load_results_csv,
    save_comparison_csv,
    save_summary_csv,
)
from traffic_ml.evaluation.report_generator import generate_charts, generate_pdf_report
from traffic_ml.reinforcement_learning.policy_manager import load_policy
from traffic_ml.utils.file_utils import ensure_parent_dir, write_json
from traffic_ml.utils.logging_config import configure_logging

DEFAULT_PHASE5_DIR: Path = RESULTS_DIR / "phase5"
DEFAULT_GA_BALANCED: Path = ARTIFACTS_DIR / "ga_best_plans" / "ga_balanced_val.json"
DEFAULT_GA_RUSH: Path = ARTIFACTS_DIR / "ga_best_plans" / "ga_rush_hour_val.json"
DEFAULT_RL_BALANCED: Path = RL_POLICIES_DIR / "rl_balanced.json"
DEFAULT_RL_RUSH: Path = RL_POLICIES_DIR / "rl_rush_hour.json"

RAW_FIELDNAMES: tuple[str, ...] = (
    "status",
    "error",
    "controller",
    "scenario",
    "seed",
    "route_set",
    "scale",
    "approach_multipliers",
    "end_time",
    "params",
    "duration_s",
    "vehicles_departed",
    "vehicles_completed",
    "avg_waiting_time",
    "avg_queue_length",
    "total_delay",
    "max_waiting_time",
    "avg_travel_time",
    "avg_speed",
    "throughput",
    "completion_rate",
    "vehicles_pending",
    "uturns_rerouted",
    "clones_added",
    "rejected_switches",
    "wall_time_s",
    "traci_version",
)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "--scenarios",
        nargs="+",
        default=["balanced", "rush_hour"],
        choices=list(EVAL_SCENARIO_FILES),
    )
    parser.add_argument(
        "--controllers",
        nargs="+",
        default=["fixed_time", "ga", "rl"],
        choices=["fixed_time", "ga", "rl"],
    )
    parser.add_argument("--seeds", nargs="+", type=int, default=list(EVAL_SEEDS))
    parser.add_argument("--end", type=float, default=DEFAULT_END_TIME_S)
    parser.add_argument("--ga-balanced", type=Path, default=DEFAULT_GA_BALANCED)
    parser.add_argument("--ga-rush-hour", type=Path, default=DEFAULT_GA_RUSH)
    parser.add_argument("--rl-balanced", type=Path, default=DEFAULT_RL_BALANCED)
    parser.add_argument("--rl-rush-hour", type=Path, default=DEFAULT_RL_RUSH)
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_PHASE5_DIR)
    parser.add_argument(
        "--resume",
        action="store_true",
        help="reuse already-completed OK rows in phase5_raw_results.csv",
    )
    return parser


def _write_raw_rows(path: Path, rows: list[dict[str, Any]]) -> None:
    ensure_parent_dir(path)
    with path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=list(RAW_FIELDNAMES), extrasaction="ignore")
        writer.writeheader()
        for r in rows:
            writer.writerow(r)


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    configure_logging(level=logging.WARNING)

    ga_plans: dict[str, Path] = {"balanced": args.ga_balanced, "rush_hour": args.ga_rush_hour}
    rl_policies: dict[str, Path] = {"balanced": args.rl_balanced, "rush_hour": args.rl_rush_hour}

    # Fail-fast policy validation before launching SUMO.
    loaded_ga: dict[str, dict[str, Any]] = {}
    try:
        for scen in args.scenarios:
            if "ga" in args.controllers:
                loaded_ga[scen] = load_ga_plan(ga_plans[scen])
            if "rl" in args.controllers:
                load_policy(rl_policies[scen])
    except (FileNotFoundError, ValueError) as exc:
        print(f"Policy validation failed: {exc}", file=sys.stderr)
        return 2

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    raw_csv = out_dir / "phase5_raw_results.csv"

    existing_rows: list[dict[str, Any]] = []
    completed_keys: set[tuple[str, str, int]] = set()
    if args.resume and raw_csv.is_file():
        for row in load_results_csv(raw_csv):
            if is_row_successful(row):
                key = (str(row["scenario"]), str(row["controller"]), int(row["seed"]))
                completed_keys.add(key)
                existing_rows.append(row)
        print(f"Resuming: found {len(completed_keys)} completed runs in {raw_csv}")

    all_rows: list[dict[str, Any]] = list(existing_rows)
    started_all = time.perf_counter()

    for scen in args.scenarios:
        for ctrl in args.controllers:
            if ctrl == "fixed_time":
                factory = make_factory(
                    "fixed_time", green_ns=DEFAULT_GREEN_S, green_ew=DEFAULT_GREEN_S
                )
            elif ctrl == "ga":
                p = loaded_ga[scen]
                factory = make_factory(
                    "ga",
                    green_ns=p["g_ns"],
                    green_ew=p["g_ew"],
                    population_size=p.get("population_size"),
                    generations=p.get("generations"),
                    fitness=p.get("fitness"),
                )
            else:
                factory = make_factory("rl", policy_path=rl_policies[scen])

            for seed in args.seeds:
                key = (scen, ctrl, int(seed))
                if key in completed_keys:
                    print(f"[SKIP] {scen:<9} {ctrl:<10} seed={seed} (already completed)")
                    continue

                cfg = scenario_run_config(scen, seed=seed, end_time=args.end)
                t0 = time.perf_counter()
                try:
                    ep_res = run_episode(cfg, factory, scenario_name=scen)
                    row = results_to_rows([ep_res])[0]
                    row["status"] = "OK"
                    row["error"] = ""
                    all_rows.append(row)
                    print(
                        f"[OK]   {scen:<9} {ctrl:<10} seed={seed} "
                        f"wait={ep_res.metrics.avg_waiting_time:6.2f}s "
                        f"queue={ep_res.metrics.avg_queue_length:5.2f} "
                        f"thr={ep_res.metrics.throughput:<4} ({ep_res.wall_time_s:.1f}s)"
                    )
                except Exception as exc:
                    all_rows.append(
                        {
                            "status": "FAILED",
                            "error": str(exc),
                            "controller": ctrl,
                            "scenario": scen,
                            "seed": seed,
                            "end_time": args.end,
                            "wall_time_s": round(time.perf_counter() - t0, 2),
                        }
                    )
                    print(f"[FAIL] {scen:<9} {ctrl:<10} seed={seed}: {exc}", file=sys.stderr)

                # Incremental persistence after every single episode for safe resume.
                _write_raw_rows(raw_csv, all_rows)

    total_wall_s = round(time.perf_counter() - started_all, 2)
    _write_raw_rows(raw_csv, all_rows)

    summary_stats = aggregate_results(all_rows)
    comparisons = compare_to_baseline(all_rows)
    interpretation = generate_interpretation(all_rows, summary_stats)

    summary_csv = save_summary_csv(summary_stats, out_dir / "phase5_summary.csv")
    comparison_csv = save_comparison_csv(comparisons, out_dir / "phase5_comparison.csv")
    chart_paths = generate_charts(
        all_rows, out_dir, summary_stats=summary_stats, comparisons=comparisons
    )

    metadata: dict[str, Any] = {
        "generated_at": datetime.now().isoformat(timespec="seconds"),
        "scenarios": list(args.scenarios),
        "controllers": list(args.controllers),
        "seeds": list(args.seeds),
        "end_time": args.end,
        "total_wall_time_s": total_wall_s,
        "output_dir": str(out_dir),
        "policies": {
            "ga_balanced": str(args.ga_balanced),
            "ga_rush_hour": str(args.ga_rush_hour),
            "rl_balanced": str(args.rl_balanced),
            "rl_rush_hour": str(args.rl_rush_hour),
        },
    }
    meta_json = write_json(out_dir / "phase5_experiment_metadata.json", metadata, overwrite=True)
    eval_json = write_json(
        out_dir / "phase5_evaluation_summary.json",
        {
            "metadata": metadata,
            "interpretation": interpretation,
            "summary": [s.to_dict() for s in summary_stats],
            "comparisons": [c.to_dict() for c in comparisons],
        },
        overwrite=True,
    )
    pdf_path = generate_pdf_report(
        summary_stats=summary_stats,
        comparisons=comparisons,
        interpretation=interpretation,
        chart_paths=chart_paths,
        metadata=metadata,
        output_path=out_dir / "phase5_final_evaluation_report.pdf",
    )

    print(f"\nPhase 5 complete in {total_wall_s:.1f}s")
    print(f"  Raw CSV:        {raw_csv}")
    print(f"  Summary CSV:    {summary_csv}")
    print(f"  Comparison CSV: {comparison_csv}")
    print(f"  Metadata JSON:  {meta_json}")
    print(f"  Summary JSON:   {eval_json}")
    print(f"  Charts:         {len(chart_paths)} PNG files in {out_dir}")
    print(f"  PDF Report:     {pdf_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
