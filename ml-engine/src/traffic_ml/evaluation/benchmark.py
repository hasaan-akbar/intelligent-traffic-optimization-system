"""Run controllers on SUMO scenarios, collect metrics and save/summarise results.

* ``run_episode``      - one controller, one scenario, one seed.
* ``run_benchmark``    - scenarios x seeds for one controller.
* ``summarize``        - mean and standard deviation over seeds.
* ``save_results_csv`` - one row per episode, including the full configuration
  (scenario, seed, scale, multipliers, controller parameters, traci version),
  so every number can be reproduced and traced (NFR-05, NFR-06).

Steps 5 and 7 register the GA and RL controllers in ``make_factory``.
"""

from __future__ import annotations

import argparse
import csv
import importlib.metadata
import json
import logging
import statistics
import time
from collections import defaultdict
from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from traffic_ml.config import DEFAULT_GREEN_S, SumoRunConfig, scenario_run_config
from traffic_ml.controllers.base_controller import BaseController, SumoSession
from traffic_ml.controllers.fixed_time_controller import FixedTimeController
from traffic_ml.controllers.ga_controller import GAController
from traffic_ml.evaluation.metrics import EpisodeMetrics, MetricsCollector, TrafficMonitor

logger = logging.getLogger(__name__)

ControllerFactory = Callable[[SumoSession], BaseController]

#: Metrics summarised over seeds (name of the EpisodeMetrics.to_dict() key).
SUMMARY_METRICS: tuple[str, ...] = (
    "avg_waiting_time",
    "avg_queue_length",
    "total_delay",
    "max_waiting_time",
    "avg_travel_time",
    "avg_speed",
    "throughput",
    "completion_rate",
)


@dataclass(frozen=True)
class EpisodeResult:
    controller: str
    scenario_name: str
    run_config: SumoRunConfig
    metrics: EpisodeMetrics
    #: Vehicles still waiting to enter the network at the end (overload indicator).
    vehicles_pending: int
    wall_time_s: float
    uturns_rerouted: int
    clones_added: int
    rejected_switches: int
    params: dict[str, Any] = field(default_factory=dict)


def run_episode(
    run_config: SumoRunConfig,
    controller_factory: ControllerFactory,
    scenario_name: str | None = None,
) -> EpisodeResult:
    """Simulate ``run_config`` under the controller built by ``controller_factory``."""
    started = time.perf_counter()
    with SumoSession(run_config) as session:
        controller = controller_factory(session)
        controller.setup()
        collector = MetricsCollector(session)
        monitor = TrafficMonitor(session) if controller.requires_observation else None
        while not session.is_finished:
            snapshot = monitor.observe() if monitor is not None else None
            controller.control_step(snapshot)
            session.step()
            collector.update()
        metrics = collector.result()
        # vehicles that are due to depart but are still blocked from entering the network
        pending = len(session.conn.simulation.getPendingVehicles())
        result = EpisodeResult(
            controller=controller.name,
            scenario_name=scenario_name or run_config.scenario,
            run_config=run_config,
            metrics=metrics,
            vehicles_pending=pending,
            wall_time_s=time.perf_counter() - started,
            uturns_rerouted=session.uturns_rerouted,
            clones_added=session.clones_added,
            rejected_switches=controller.rejected_switches,
            params=controller.describe(),
        )
    return result


def make_factory(name: str, **params: Any) -> ControllerFactory:
    """Return a controller factory by name (``fixed_time``, ``ga``, or ``rl``)."""
    if name == "fixed_time":
        return lambda session: FixedTimeController(session, **params)
    if name == "ga":
        return lambda session: GAController(session, **params)
    if name == "rl":
        from traffic_ml.controllers.rl_controller import RLController

        return lambda session: RLController(session, **params)
    raise ValueError(f"Unknown controller '{name}'.")


def run_benchmark(
    controller_factory: ControllerFactory,
    scenarios: Iterable[str],
    seeds: Iterable[int],
    end_time: float | None = None,
    progress: Callable[[EpisodeResult], None] | None = None,
) -> list[EpisodeResult]:
    """Run every (scenario, seed) combination with one controller."""
    seeds = list(seeds)
    results: list[EpisodeResult] = []
    for scenario in scenarios:
        for seed in seeds:
            cfg = scenario_run_config(scenario, seed, end_time)
            result = run_episode(cfg, controller_factory, scenario_name=scenario)
            results.append(result)
            if progress is not None:
                progress(result)
    return results


# --------------------------------------------------------------------------- #
# Summaries and CSV
# --------------------------------------------------------------------------- #
def summarize(results: Sequence[EpisodeResult]) -> dict[tuple[str, str], dict[str, Any]]:
    """Mean and sample standard deviation over seeds, per (controller, scenario)."""
    groups: dict[tuple[str, str], list[EpisodeResult]] = defaultdict(list)
    for r in results:
        groups[(r.controller, r.scenario_name)].append(r)
    summary: dict[tuple[str, str], dict[str, Any]] = {}
    for key, rs in groups.items():
        dicts = [r.metrics.to_dict() for r in rs]
        stats: dict[str, tuple[float, float]] = {}
        for metric in SUMMARY_METRICS:
            values = [d[metric] for d in dicts if d[metric] is not None]
            if values:
                std = statistics.stdev(values) if len(values) > 1 else 0.0
                stats[metric] = (statistics.fmean(values), std)
        pending = [float(r.vehicles_pending) for r in rs]
        stats["vehicles_pending"] = (
            statistics.fmean(pending),
            statistics.stdev(pending) if len(pending) > 1 else 0.0,
        )
        summary[key] = {"n": len(rs), "metrics": stats}
    return summary


def print_summary(summary: dict[tuple[str, str], dict[str, Any]], out=print) -> None:
    cols = [
        ("avg_waiting_time", "avgWait(s)"), ("avg_queue_length", "avgQ"),
        ("total_delay", "delay(s)"), ("max_waiting_time", "maxWait(s)"),
        ("avg_travel_time", "travel(s)"), ("avg_speed", "speed"),
        ("throughput", "thr"), ("completion_rate", "compl"),
        ("vehicles_pending", "pend"),
    ]
    out("mean +- std over seeds")
    out(f"{'controller':<11} {'scenario':<10} {'n':>2} " + " ".join(f"{c[1]:>16}" for c in cols))
    for (controller, scenario), item in sorted(summary.items()):
        cells = []
        for metric, _ in cols:
            if metric in item["metrics"]:
                mean, std = item["metrics"][metric]
                cells.append(f"{mean:9.2f}+-{std:5.2f}")
            else:
                cells.append(f"{'-':>16}")
        row = f"{controller:<11} {scenario:<10} {item['n']:>2} "
        out(row + " ".join(f"{c:>16}" for c in cells))


def _traci_version() -> str:
    try:
        return importlib.metadata.version("traci")
    except Exception:
        return "unknown"


def results_to_rows(results: Sequence[EpisodeResult]) -> list[dict[str, Any]]:
    """Flatten results into CSV-ready dictionaries (one per episode)."""
    version = _traci_version()
    rows = []
    for r in results:
        cfg = r.run_config
        row: dict[str, Any] = {
            "controller": r.controller,
            "scenario": r.scenario_name,
            "seed": cfg.seed,
            "route_set": cfg.scenario,
            "scale": cfg.scale,
            "approach_multipliers": json.dumps(list(cfg.approach_multipliers)),
            "end_time": cfg.end_time,
            "params": json.dumps(r.params, sort_keys=True),
        }
        row.update(r.metrics.to_dict())
        row.update(
            vehicles_pending=r.vehicles_pending,
            uturns_rerouted=r.uturns_rerouted,
            clones_added=r.clones_added,
            rejected_switches=r.rejected_switches,
            wall_time_s=round(r.wall_time_s, 2),
            traci_version=version,
        )
        rows.append(row)
    return rows


def save_results_csv(
    results: Sequence[EpisodeResult], path: str | Path, overwrite: bool = False
) -> Path:
    """Write one CSV row per episode. Refuses to overwrite unless asked to."""
    path = Path(path)
    if path.exists() and not overwrite:
        raise FileExistsError(f"{path} already exists (use overwrite=True).")
    rows = results_to_rows(results)
    if not rows:
        raise ValueError("No results to save.")
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    return path


# --------------------------------------------------------------------------- #
# Demand ladder:  python -m traffic_ml.evaluation.benchmark --scenario high --scale 1 2 4
# --------------------------------------------------------------------------- #
def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Fixed-time demand ladder on raw route sets.")
    parser.add_argument("--scenario", nargs="+", default=["low", "medium", "high"],
                        choices=["low", "medium", "high"])
    parser.add_argument("--scale", nargs="+", type=float, default=[1.0])
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--end", type=float, default=3600.0)
    parser.add_argument("--green-ns", type=float, default=DEFAULT_GREEN_S)
    parser.add_argument("--green-ew", type=float, default=DEFAULT_GREEN_S)
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.WARNING)
    factory = make_factory("fixed_time", green_ns=args.green_ns, green_ew=args.green_ew)

    print(f"controller=fixed_time seed={args.seed} end={args.end:.0f}s "
          f"greens=({args.green_ns:.0f},{args.green_ew:.0f})")
    print(f"{'scenario':<8} {'scale':>5} {'dep':>5} {'done':>5} {'pend':>5} {'compl%':>7} "
          f"{'avgWait':>8} {'avgQ':>6} {'delay(s)':>9} {'maxWait':>8} "
          f"{'avgTT':>7} {'avgSpd':>7} {'run(s)':>6}")
    for scenario in args.scenario:
        for scale in args.scale:
            cfg = SumoRunConfig(scenario=scenario, seed=args.seed, scale=scale,
                                end_time=args.end)
            r = run_episode(cfg, factory)
            m = r.metrics
            tt = "-" if m.avg_travel_time is None else f"{m.avg_travel_time:.1f}"
            sp = "-" if m.avg_speed is None else f"{m.avg_speed:.2f}"
            print(f"{scenario:<8} {scale:5.1f} {m.vehicles_departed:5d} "
                  f"{m.vehicles_completed:5d} {r.vehicles_pending:5d} "
                  f"{100 * m.completion_rate:7.1f} {m.avg_waiting_time:8.2f} "
                  f"{m.avg_queue_length:6.2f} {m.total_delay:9.0f} {m.max_waiting_time:8.0f} "
                  f"{tt:>7} {sp:>7} {r.wall_time_s:6.1f}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())