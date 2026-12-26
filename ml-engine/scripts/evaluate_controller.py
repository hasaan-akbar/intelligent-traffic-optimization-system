"""Evaluate one controller on the benchmark scenarios x seeds and save a CSV.

Example (from the project root)::

    python ml-engine/scripts/evaluate_controller.py --controller fixed_time

Every episode is one row in ``datasets/processed/results_<controller>.csv``
together with its full configuration; the summary (mean +- std over seeds) is
printed at the end.
"""

from __future__ import annotations

import argparse
import logging
import sys
from pathlib import Path

from traffic_ml.config import (
    DEFAULT_GREEN_S,
    EVAL_SCENARIO_FILES,
    EVAL_SEEDS,
    RESULTS_DIR,
)
from traffic_ml.controllers.ga_controller import load_ga_plan
from traffic_ml.controllers.rl_controller import DEFAULT_RL_POLICY_PATH
from traffic_ml.evaluation.benchmark import (
    EpisodeResult,
    make_factory,
    print_summary,
    results_to_rows,
    run_benchmark,
    save_results_csv,
    summarize,
)
from traffic_ml.reinforcement_learning.policy_manager import load_policy
from traffic_ml.utils.file_utils import write_json
from traffic_ml.utils.logging_config import configure_logging


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "--controller", default="fixed_time", choices=["fixed_time", "ga", "rl"]
    )
    parser.add_argument("--scenario", nargs="+", default=list(EVAL_SCENARIO_FILES),
                        choices=list(EVAL_SCENARIO_FILES))
    parser.add_argument("--seeds", nargs="+", type=int, default=list(EVAL_SEEDS))
    parser.add_argument("--end", type=float, default=None,
                        help="override the scenario duration (seconds)")
    parser.add_argument("--green-ns", type=float, default=DEFAULT_GREEN_S)
    parser.add_argument("--green-ew", type=float, default=DEFAULT_GREEN_S)
    parser.add_argument("--ga-plan", type=Path, default=None,
                        help="path to a saved GA plan JSON (required when --controller ga)")
    parser.add_argument(
        "--policy",
        type=Path,
        default=DEFAULT_RL_POLICY_PATH,
        help="path to a saved RL policy JSON (used when --controller rl)",
    )
    parser.add_argument("--out", type=Path, default=None)
    parser.add_argument(
        "--json-out",
        type=Path,
        default=None,
        help="optional path to save a structured JSON evaluation summary",
    )
    parser.add_argument("--overwrite", action="store_true")
    args = parser.parse_args(argv)
    configure_logging(level=logging.WARNING)

    out = args.out or RESULTS_DIR / f"results_{args.controller}.csv"
    if out.exists() and not args.overwrite:
        print(f"Refusing to overwrite {out} (pass --overwrite or --out).", file=sys.stderr)
        return 2

    if args.controller == "ga":
        if args.ga_plan is None:
            print("--ga-plan is required for --controller ga", file=sys.stderr)
            return 2
        try:
            plan = load_ga_plan(args.ga_plan)
        except (FileNotFoundError, ValueError) as exc:
            print(f"Error: {exc}", file=sys.stderr)
            return 2
        factory = make_factory(
            "ga",
            green_ns=plan["g_ns"],
            green_ew=plan["g_ew"],
            population_size=plan.get("population_size"),
            generations=plan.get("generations"),
            fitness=plan.get("fitness"),
        )
    elif args.controller == "rl":
        try:
            load_policy(args.policy)
        except (FileNotFoundError, ValueError) as exc:
            print(f"Error: {exc}", file=sys.stderr)
            return 2
        factory = make_factory("rl", policy_path=args.policy)
    else:
        factory = make_factory(args.controller, green_ns=args.green_ns, green_ew=args.green_ew)
    def progress(r: EpisodeResult) -> None:
        m = r.metrics
        print(f"{r.controller} {r.scenario_name:<9} seed={r.run_config.seed:<4} "
              f"dep={m.vehicles_departed:<5} done={m.vehicles_completed:<5} "
              f"pend={r.vehicles_pending:<4} wait={m.avg_waiting_time:7.2f}s "
              f"queue={m.avg_queue_length:6.2f} ({r.wall_time_s:.0f}s)")

    results = run_benchmark(factory, args.scenario, args.seeds, args.end, progress)
    path = save_results_csv(results, out, overwrite=args.overwrite)
    summary_data = summarize(results)
    print()
    print_summary(summary_data)
    print(f"\nSaved {len(results)} episodes to {path}")

    if args.json_out is not None:
        formatted_summary = {
            f"{ctrl}:{scen}": {
                "controller": ctrl,
                "scenario": scen,
                "n": item["n"],
                "metrics": {
                    k: {"mean": round(v[0], 6), "std": round(v[1], 6)}
                    for k, v in item["metrics"].items()
                },
            }
            for (ctrl, scen), item in sorted(summary_data.items())
        }
        payload = {
            "controller": args.controller,
            "scenarios": list(args.scenario),
            "seeds": list(args.seeds),
            "end_time": args.end,
            "csv_path": str(path),
            "episodes": results_to_rows(results),
            "summary": formatted_summary,
        }
        json_path = write_json(args.json_out, payload, overwrite=True)
        print(f"Saved JSON summary to {json_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())