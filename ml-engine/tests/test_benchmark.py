"""Step 3 tests: benchmark scenarios, seeded demand shaping, results and CSV.

Unit tests need no SUMO. Integration tests run real SUMO through TraCI and are
skipped automatically when SUMO / traci are not available.
"""

from __future__ import annotations

import csv
import json
import statistics

import pytest

from traffic_ml.config import (
    APPROACHES,
    EVAL_SCENARIO_FILES,
    EVAL_SEEDS,
    SCENARIO_CONFIGS,
    TRAIN_SEEDS,
    SumoRunConfig,
    load_scenario,
    resolve_sumo_binary,
    scenario_run_config,
)
from traffic_ml.controllers.base_controller import SumoSession, demand_uniform
from traffic_ml.controllers.fixed_time_controller import FixedTimeController
from traffic_ml.evaluation.benchmark import (
    EpisodeResult,
    make_factory,
    run_benchmark,
    run_episode,
    save_results_csv,
    summarize,
)
from traffic_ml.evaluation.metrics import EpisodeMetrics, MetricsCollector, TrafficMonitor


def _sumo_available() -> bool:
    try:
        import traci  # noqa: F401

        resolve_sumo_binary()
        return True
    except Exception:
        return False


requires_sumo = pytest.mark.skipif(not _sumo_available(), reason="SUMO/traci not available")


def _fake_result(scenario="balanced", seed=1, wait=10.0, travel=60.0, pending=0):
    metrics = EpisodeMetrics(
        duration_s=3600.0, vehicles_departed=100, vehicles_completed=95,
        avg_waiting_time=wait, avg_queue_length=2.0, total_delay=500.0,
        max_waiting_time=40.0, avg_travel_time=travel, avg_speed=8.0,
    )
    return EpisodeResult(
        controller="fixed_time", scenario_name=scenario,
        run_config=SumoRunConfig(scenario="high", seed=seed, scale=2.5),
        metrics=metrics, vehicles_pending=pending, wall_time_s=1.5,
        uturns_rerouted=7, clones_added=0, rejected_switches=0,
        params={"green_ns": 42.0, "green_ew": 42.0},
    )


# --------------------------------------------------------------------------- #
# Unit tests (no SUMO)
# --------------------------------------------------------------------------- #
def test_benchmark_scenarios_load_and_are_valid():
    assert set(EVAL_SCENARIO_FILES) == {"balanced", "rush_hour"}
    for name in EVAL_SCENARIO_FILES:
        spec = load_scenario(name)
        assert spec.name == name and spec.route_set in SCENARIO_CONFIGS
        assert spec.scale > 0 and spec.end_time > 0
        assert len(spec.approach_multipliers) == len(APPROACHES)
        assert all(m >= 1.0 for m in spec.approach_multipliers)
    balanced, rush = load_scenario("balanced"), load_scenario("rush_hour")
    assert set(balanced.approach_multipliers) == {1.0}
    ns = [rush.approach_multipliers[APPROACHES.index(a)] for a in ("north", "south")]
    ew = [rush.approach_multipliers[APPROACHES.index(a)] for a in ("east", "west")]
    assert min(ns) > max(ew)  # rush hour really is asymmetric


def test_unknown_scenario_rejected():
    with pytest.raises(ValueError):
        load_scenario("night")


def test_scenario_run_config():
    cfg = scenario_run_config("rush_hour", seed=7, end_time=100)
    assert cfg.seed == 7 and cfg.end_time == 100
    assert cfg.scenario == load_scenario("rush_hour").route_set
    assert cfg.approach_multipliers == load_scenario("rush_hour").approach_multipliers


@pytest.mark.parametrize(
    "multipliers", [(1.0, 1.0, 1.0), (1.0, 1.0, 1.0, 0.5), (1.0, 1.0, 1.0, 1.0, 1.0)]
)
def test_invalid_approach_multipliers_rejected(multipliers):
    with pytest.raises(ValueError):
        SumoRunConfig(approach_multipliers=multipliers)


def test_train_and_eval_seeds_are_disjoint():
    assert not set(TRAIN_SEEDS) & set(EVAL_SEEDS)


def test_demand_uniform_is_deterministic_and_uniform():
    assert demand_uniform(3, "17") == demand_uniform(3, "17")
    assert demand_uniform(3, "17") != demand_uniform(4, "17")
    values = [demand_uniform(1, str(i)) for i in range(5000)]
    assert all(0.0 <= v < 1.0 for v in values)
    assert statistics.fmean(values) == pytest.approx(0.5, abs=0.03)
    assert sum(v < 0.2 for v in values) / len(values) == pytest.approx(0.2, abs=0.03)


def test_make_factory_rejects_unknown_controller():
    with pytest.raises(ValueError):
        make_factory("magic")


def test_summarize_mean_and_std():
    results = [_fake_result(seed=1, wait=10.0), _fake_result(seed=2, wait=20.0, pending=4),
               _fake_result(scenario="rush_hour", seed=1, wait=50.0)]
    summary = summarize(results)
    item = summary[("fixed_time", "balanced")]
    assert item["n"] == 2
    mean, std = item["metrics"]["avg_waiting_time"]
    assert mean == pytest.approx(15.0) and std == pytest.approx(statistics.stdev([10.0, 20.0]))
    assert item["metrics"]["vehicles_pending"][0] == pytest.approx(2.0)
    single = summary[("fixed_time", "rush_hour")]["metrics"]["avg_waiting_time"]
    assert single == (50.0, 0.0)


def test_csv_contains_full_configuration_and_refuses_overwrite(tmp_path):
    path = tmp_path / "out" / "results.csv"
    save_results_csv([_fake_result(seed=1), _fake_result(seed=2, wait=20.0)], path)
    with path.open(newline="", encoding="utf-8") as fh:
        rows = list(csv.DictReader(fh))
    assert [r["seed"] for r in rows] == ["1", "2"]
    first = rows[0]
    assert first["controller"] == "fixed_time" and first["scenario"] == "balanced"
    assert float(first["scale"]) == 2.5 and float(first["avg_waiting_time"]) == 10.0
    assert json.loads(first["params"]) == {"green_ns": 42.0, "green_ew": 42.0}
    assert len(json.loads(first["approach_multipliers"])) == 4
    for column in ("throughput", "completion_rate", "vehicles_pending", "traci_version"):
        assert column in first
    with pytest.raises(FileExistsError):
        save_results_csv([_fake_result()], path)
    save_results_csv([_fake_result()], path, overwrite=True)


# --------------------------------------------------------------------------- #
# Integration tests (real SUMO through TraCI)
# --------------------------------------------------------------------------- #
@requires_sumo
def test_multipliers_create_asymmetric_demand_without_breaking_metrics():
    cfg = SumoRunConfig(
        scenario="high", scale=1.2, end_time=900,
        approach_multipliers=(2.5, 1.0, 2.5, 1.0),  # N, E, S, W
    )
    origin = {}  # vehicle id -> incoming edge it entered on
    with SumoSession(cfg) as session:
        collector = MetricsCollector(session)
        monitor = TrafficMonitor(session, include_vehicles=True, include_routes=True)
        while not session.is_finished:
            for v in monitor.observe().vehicles:
                origin.setdefault(v.vehicle_id, v.route[0])
            session.step()
            collector.update()
        final = monitor.observe()
        clones, failures = session.clones_added, session.clone_failures
        records = len(collector.records)

    ns = sum(1 for e in origin.values() if e in ("N_C", "S_C"))
    ew = sum(1 for e in origin.values() if e in ("E_C", "W_C"))
    assert clones > 0 and failures == 0
    assert 1.8 <= ns / ew <= 3.4, f"NS={ns} EW={ew}"          # target 2.5
    assert final.total_departed == records                     # clones are counted like any vehicle
    assert any("_c" in vid for vid in collector.records)


@requires_sumo
def test_seed_changes_outcome_and_demand_is_not_controller_dependent():
    def episode(seed):
        cfg = SumoRunConfig(scenario="high", scale=2.5, seed=seed, end_time=600)
        return run_episode(cfg, lambda s: FixedTimeController(s))

    a1, a2, b = episode(1), episode(1), episode(2)
    assert a1.metrics == a2.metrics            # same seed -> identical
    assert a1.metrics != b.metrics             # different seed -> different realisation

    def departed(green):
        cfg = SumoRunConfig(scenario="high", scale=2.5, seed=1, end_time=300)
        ep = run_episode(cfg, lambda s: FixedTimeController(s, green, green))
        return ep.metrics.vehicles_departed

    # light load: insertion is not blocked, so the demand is the same for any signal plan
    # (+-3 vehicles: a vehicle can enter one step earlier/later around the cut-off time)
    assert abs(departed(20) - departed(60)) <= 3


@requires_sumo
def test_run_benchmark_and_csv_roundtrip(tmp_path):
    results = run_benchmark(
        make_factory("fixed_time"), ["balanced", "rush_hour"], [1, 2], end_time=300
    )
    assert [(r.scenario_name, r.run_config.seed) for r in results] == [
        ("balanced", 1), ("balanced", 2), ("rush_hour", 1), ("rush_hour", 2)
    ]
    assert all(r.metrics.vehicles_departed > 0 for r in results)
    assert all(r.run_config.end_time == 300 for r in results)
    assert all(r.clones_added > 0 for r in results if r.scenario_name == "rush_hour")
    assert all(r.clones_added == 0 for r in results if r.scenario_name == "balanced")

    path = save_results_csv(results, tmp_path / "bench.csv")
    with path.open(newline="", encoding="utf-8") as fh:
        rows = list(csv.DictReader(fh))
    assert len(rows) == 4
    assert float(rows[0]["avg_waiting_time"]) == pytest.approx(results[0].metrics.avg_waiting_time)
    assert set(summarize(results)) == {("fixed_time", "balanced"), ("fixed_time", "rush_hour")}


@requires_sumo
def test_pending_vehicles_reveal_overload():
    def pending(scale):
        cfg = SumoRunConfig(scenario="high", scale=scale, end_time=900)
        return run_episode(cfg, lambda s: FixedTimeController(s)).vehicles_pending

    assert pending(1.0) <= 3
    assert pending(8.0) > 20