"""Unit tests for Phase 1 GA stabilization: scenarios, seeding, hyperparameters,
GAController plan loading, and utility modules.
"""

from __future__ import annotations

import json
import logging
import random
from pathlib import Path

import pytest

from traffic_ml.config import (
    ARTIFACTS_DIR,
    MAX_GREEN_S,
    MIN_GREEN_S,
    SumoRunConfig,
    resolve_run_config,
)
from traffic_ml.controllers.base_controller import SumoSession
from traffic_ml.controllers.ga_controller import GAController, load_ga_plan
from traffic_ml.evaluation.metrics import EpisodeMetrics
from traffic_ml.genetic_algorithm import evaluation as ga_eval
from traffic_ml.genetic_algorithm.chromosome import Chromosome
from traffic_ml.genetic_algorithm.optimizer import run_ga
from traffic_ml.genetic_algorithm.population import Population
from traffic_ml.utils.file_utils import ensure_parent_dir, read_json, write_json
from traffic_ml.utils.logging_config import configure_logging
from traffic_ml.utils.random_seed import make_rng, seed_global_rng


# --------------------------------------------------------------------------- #
# Scenario configuration resolution
# --------------------------------------------------------------------------- #
@pytest.mark.parametrize("scenario", ["low", "medium", "high"])
def test_resolve_run_config_supports_raw_scenarios(scenario: str) -> None:
    cfg = resolve_run_config(scenario, seed=7, end_time=600.0)
    assert cfg.scenario == scenario
    assert cfg.seed == 7
    assert cfg.end_time == 600.0
    assert cfg.scale == 1.0
    assert cfg.approach_multipliers == (1.0, 1.0, 1.0, 1.0)


def test_resolve_run_config_supports_benchmark_scenarios() -> None:
    bal = resolve_run_config("balanced", seed=11, end_time=1200.0)
    assert bal.scenario == "high"
    assert bal.scale == pytest.approx(2.5)
    assert bal.approach_multipliers == (1.0, 1.0, 1.0, 1.0)
    assert bal.end_time == 1200.0

    rush = resolve_run_config("rush_hour", seed=12, end_time=900.0)
    assert rush.scenario == "high"
    assert rush.scale == pytest.approx(1.2)
    assert rush.approach_multipliers == (2.5, 1.0, 2.5, 1.0)
    assert rush.end_time == 900.0


def test_resolve_run_config_rejects_invalid_scenario() -> None:
    with pytest.raises(ValueError, match="Unknown scenario"):
        resolve_run_config("unknown_scenario", seed=1)


def test_evaluate_chromosome_uses_benchmark_scenario_config(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seen_configs: list[SumoRunConfig] = []

    class _DummyResult:
        metrics = EpisodeMetrics(
            duration_s=300.0,
            vehicles_departed=50,
            vehicles_completed=45,
            avg_waiting_time=20.0,
            avg_queue_length=8.0,
            total_delay=500.0,
            max_waiting_time=60.0,
            avg_travel_time=70.0,
            avg_speed=6.0,
        )

    def _fake_run_episode(cfg: SumoRunConfig, factory, scenario_name: str | None = None):
        seen_configs.append(cfg)
        return _DummyResult()

    ga_eval.clear_cache()
    monkeypatch.setattr(ga_eval, "run_episode", _fake_run_episode)

    chrom = Chromosome(g_ns=40, g_ew=20)
    res = ga_eval.evaluate_chromosome(chrom, "rush_hour", seeds=(1, 2), end_time=600.0)

    assert len(seen_configs) == 2
    assert all(c.scenario == "high" for c in seen_configs)
    assert all(c.scale == pytest.approx(1.2) for c in seen_configs)
    assert all(c.approach_multipliers == (2.5, 1.0, 2.5, 1.0) for c in seen_configs)
    assert res.fitness == pytest.approx(-(20.0 + 2.5 * 8.0))
    ga_eval.clear_cache()


# --------------------------------------------------------------------------- #
# GA reproducibility and configurable hyperparameters (fast, monkeypatched)
# --------------------------------------------------------------------------- #
def _mock_eval(chromosome: Chromosome, scenario_name: str, seeds=(1,), end_time=300.0):
    # Convex synthetic fitness peaking at (g_ns=45, g_ew=20).
    f = -float((chromosome.g_ns - 45) ** 2 + (chromosome.g_ew - 20) ** 2)
    chromosome.fitness = f
    return ga_eval.EvaluationResult(
        fitness=f, avg_waiting_time=-f, avg_queue_length=0.0, seeds=seeds
    )


def test_run_ga_is_deterministic_for_identical_seed(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("traffic_ml.genetic_algorithm.population.evaluate_chromosome", _mock_eval)

    r1 = run_ga("rush_hour", population_size=8, generations=5, seeds=(1,), end_time=300.0, seed=42)
    r2 = run_ga("rush_hour", population_size=8, generations=5, seeds=(1,), end_time=300.0, seed=42)

    assert r1.best_chromosome.genes() == r2.best_chromosome.genes()
    assert r1.best_fitness == pytest.approx(r2.best_fitness)
    assert r1.fitness_history == r2.fitness_history
    assert r1.seed == 42


def test_run_ga_independent_runs_do_not_share_rng_state(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("traffic_ml.genetic_algorithm.population.evaluate_chromosome", _mock_eval)

    r_seed1_a = run_ga("balanced", population_size=6, generations=3, seeds=(1,), seed=10)
    _ = run_ga("balanced", population_size=6, generations=3, seeds=(1,), seed=99)
    r_seed1_b = run_ga("balanced", population_size=6, generations=3, seeds=(1,), seed=10)

    assert r_seed1_a.fitness_history == r_seed1_b.fitness_history


def test_run_ga_forwards_and_records_hyperparameters(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("traffic_ml.genetic_algorithm.population.evaluate_chromosome", _mock_eval)

    res = run_ga(
        "rush_hour",
        population_size=6,
        generations=4,
        seeds=(1, 2),
        end_time=600.0,
        seed=7,
        crossover_rate=0.65,
        mutation_rate=0.25,
        mutation_sigma=3.5,
        elitism_count=1,
        tournament_k=2,
    )
    assert res.crossover_rate == pytest.approx(0.65)
    assert res.mutation_rate == pytest.approx(0.25)
    assert res.mutation_sigma == pytest.approx(3.5)
    assert res.elitism_count == 1
    assert res.tournament_k == 2
    assert res.seed == 7
    assert len(res.fitness_history) == 5


@pytest.mark.parametrize(
    "kwargs",
    [
        {"population_size": 0},
        {"generations": -1},
        {"seeds": ()},
        {"end_time": 0.0},
        {"elitism_count": -1},
        {"population_size": 4, "elitism_count": 5},
        {"tournament_k": 0},
        {"crossover_rate": -0.1},
        {"crossover_rate": 1.1},
        {"mutation_rate": -0.05},
        {"mutation_rate": 1.5},
        {"mutation_sigma": -1.0},
        {"rng": random.Random(1), "seed": 1},
    ],
)
def test_run_ga_rejects_invalid_hyperparameters(kwargs: dict) -> None:
    with pytest.raises(ValueError):
        run_ga("balanced", **kwargs)


def test_population_rejects_invalid_hyperparameters() -> None:
    with pytest.raises(ValueError):
        Population.initialize(size=4, scenario_name="low", rng=make_rng(1), mutation_rate=2.0)


# --------------------------------------------------------------------------- #
# GAController.from_plan_file
# --------------------------------------------------------------------------- #
def test_ga_controller_loads_existing_artifact() -> None:
    existing_plan = ARTIFACTS_DIR / "ga_best_plans" / "ga_high.json"
    if not existing_plan.is_file():
        pytest.skip("ga_high.json not present")
    session = SumoSession(SumoRunConfig())
    ctrl = GAController.from_plan_file(session, existing_plan)
    assert MIN_GREEN_S <= ctrl.green_ns <= MAX_GREEN_S
    assert MIN_GREEN_S <= ctrl.green_ew <= MAX_GREEN_S
    assert ctrl.describe()["source"] == "ga_optimizer"


def test_ga_controller_from_plan_file_valid_and_invalid(tmp_path: Path) -> None:
    session = SumoSession(SumoRunConfig())
    valid_path = write_json(
        tmp_path / "plan.json",
        {
            "scenario": "rush_hour",
            "g_ns": 38,
            "g_ew": 18,
            "fitness": -25.5,
            "population_size": 12,
            "generations": 10,
        },
    )
    ctrl = GAController.from_plan_file(session, valid_path)
    assert ctrl.green_ns == 38.0
    assert ctrl.green_ew == 18.0
    assert ctrl.population_size == 12
    assert ctrl.generations == 10
    assert ctrl.fitness == pytest.approx(-25.5)

    with pytest.raises(FileNotFoundError):
        GAController.from_plan_file(session, tmp_path / "missing.json")

    bad_json = tmp_path / "bad.json"
    bad_json.write_text("{not valid json", encoding="utf-8")
    with pytest.raises(ValueError, match="Invalid JSON"):
        load_ga_plan(bad_json)

    missing_field = write_json(tmp_path / "missing_field.json", {"g_ns": 20})
    with pytest.raises(ValueError, match="missing required field"):
        load_ga_plan(missing_field)

    oob_plan = write_json(tmp_path / "oob.json", {"g_ns": MIN_GREEN_S - 1, "g_ew": 20})
    with pytest.raises(ValueError, match="outside"):
        load_ga_plan(oob_plan)

    bool_plan = write_json(tmp_path / "bool.json", {"g_ns": True, "g_ew": 20})
    with pytest.raises(ValueError, match="must be a number"):
        load_ga_plan(bool_plan)


# --------------------------------------------------------------------------- #
# Utility modules
# --------------------------------------------------------------------------- #
def test_file_utils_roundtrip_and_errors(tmp_path: Path) -> None:
    nested = tmp_path / "a" / "b" / "data.json"
    ensure_parent_dir(nested)
    assert nested.parent.is_dir()

    write_json(nested, {"k": [1, 2, 3]}, overwrite=False)
    assert read_json(nested) == {"k": [1, 2, 3]}

    with pytest.raises(FileExistsError):
        write_json(nested, {"k": 4}, overwrite=False)

    write_json(nested, {"k": 4}, overwrite=True)
    assert json.loads(nested.read_text(encoding="utf-8")) == {"k": 4}


def test_configure_logging_avoids_duplicate_handlers() -> None:
    name = "traffic_ml.test_logging_dedup"
    log = configure_logging(level=logging.INFO, logger_name=name)
    count_after_first = len(log.handlers)
    configure_logging(level="DEBUG", logger_name=name)
    assert len(log.handlers) == count_after_first
    assert log.level == logging.DEBUG

    with pytest.raises(ValueError, match="Unknown logging level"):
        configure_logging(level="NOT_A_LEVEL", logger_name=name)


def test_random_seed_isolation() -> None:
    r1 = make_rng(123)
    r2 = make_rng(123)
    seed_global_rng(999)
    assert [r1.randint(1, 1000) for _ in range(5)] == [r2.randint(1, 1000) for _ in range(5)]

    with pytest.raises(TypeError):
        make_rng(True)  # type: ignore[arg-type]
