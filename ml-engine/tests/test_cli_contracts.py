"""CLI contract & package export tests for Phase 6 backend-integration readiness."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

import pytest

import traffic_ml
from traffic_ml.config import SumoRunConfig
from traffic_ml.controllers import FixedTimeController, GAController, RLController
from traffic_ml.evaluation.benchmark import EpisodeResult
from traffic_ml.evaluation.metrics import EpisodeMetrics
from traffic_ml.genetic_algorithm import Chromosome, GAResult, run_ga
from traffic_ml.reinforcement_learning.q_learning_agent import QLearningAgent
from traffic_ml.reinforcement_learning.reward_function import RewardFunction
from traffic_ml.reinforcement_learning.state_encoder import StateEncoder
from traffic_ml.reinforcement_learning.training import EpisodeRecord, TrainingResult

SCRIPTS_DIR = Path(__file__).resolve().parents[1] / "scripts"


def _load_script(name: str):
    path = SCRIPTS_DIR / name
    spec = importlib.util.spec_from_file_location(name.removesuffix(".py"), path)
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_package_exports_and_lazy_rl_controller() -> None:
    assert traffic_ml.__version__ == "0.1.0"
    assert callable(run_ga)
    assert FixedTimeController.name == "fixed_time"
    assert GAController.name == "ga"
    assert RLController.name == "rl"


@pytest.mark.parametrize(
    "script_name",
    [
        "analyze_video.py",
        "optimize_ga.py",
        "train_rl.py",
        "evaluate_controller.py",
        "compare_controllers.py",
    ],
)
def test_all_five_clis_expose_help_cleanly(script_name: str) -> None:
    mod = _load_script(script_name)
    with pytest.raises(SystemExit) as exc:
        mod.main(["--help"])
    assert exc.value.code == 0


def test_evaluate_controller_json_out_and_backward_compat(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    mod = _load_script("evaluate_controller.py")

    def _fake_run_benchmark(factory, scenarios, seeds, end_time, progress):
        out = []
        for scen in scenarios:
            for seed in seeds:
                ep = EpisodeResult(
                    controller="fixed_time",
                    scenario_name=scen,
                    run_config=SumoRunConfig(scenario="high", seed=seed, end_time=end_time or 600),
                    metrics=EpisodeMetrics(
                        duration_s=600.0,
                        vehicles_departed=100,
                        vehicles_completed=95,
                        avg_waiting_time=12.5,
                        avg_queue_length=4.5,
                        total_delay=900.0,
                        max_waiting_time=40.0,
                        avg_travel_time=65.0,
                        avg_speed=8.2,
                    ),
                    vehicles_pending=1,
                    wall_time_s=0.1,
                    uturns_rerouted=5,
                    clones_added=0,
                    rejected_switches=0,
                    params={"green_ns": 42.0, "green_ew": 42.0},
                )
                out.append(ep)
                if progress:
                    progress(ep)
        return out

    monkeypatch.setattr(mod, "run_benchmark", _fake_run_benchmark)

    # 1. With --json-out
    csv_out = tmp_path / "eval.csv"
    json_out = tmp_path / "eval.json"
    code = mod.main(
        [
            "--controller",
            "fixed_time",
            "--scenario",
            "balanced",
            "--seeds",
            "101",
            "102",
            "--end",
            "600",
            "--out",
            str(csv_out),
            "--json-out",
            str(json_out),
            "--overwrite",
        ]
    )
    assert code == 0
    assert csv_out.is_file()
    data = json.loads(json_out.read_text(encoding="utf-8"))
    assert data["controller"] == "fixed_time"
    assert data["scenarios"] == ["balanced"]
    assert data["seeds"] == [101, 102]
    assert len(data["episodes"]) == 2
    assert "fixed_time:balanced" in data["summary"]

    # 2. Backward-compatible invocation without --json-out
    csv_only = tmp_path / "eval_only.csv"
    code2 = mod.main(
        [
            "--controller",
            "fixed_time",
            "--scenario",
            "balanced",
            "--seeds",
            "101",
            "--out",
            str(csv_only),
        ]
    )
    assert code2 == 0
    assert csv_only.is_file()


def test_optimize_ga_history_out_contract(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    mod = _load_script("optimize_ga.py")
    monkeypatch.setattr(mod, "RESULTS_DIR", tmp_path)

    def _fake_run_ga(**kwargs):
        return GAResult(
            best_chromosome=Chromosome(g_ns=24, g_ew=10, fitness=-21.0),
            best_fitness=-21.0,
            fitness_history=[(0, -26.0, -40.0), (1, -21.0, -25.0)],
            scenario_name=kwargs["scenario_name"],
            population_size=kwargs["population_size"],
            generations=kwargs["generations"],
            seeds=kwargs["seeds"],
            end_time=kwargs["end_time"],
            seed=kwargs["seed"],
        )

    monkeypatch.setattr(mod, "run_ga", _fake_run_ga)

    plan_out = tmp_path / "plan.json"
    hist_out = tmp_path / "ga_hist.json"
    code = mod.main(
        [
            "--scenario",
            "rush_hour",
            "--population",
            "4",
            "--generations",
            "1",
            "--seed",
            "42",
            "--out",
            str(plan_out),
            "--history-out",
            str(hist_out),
        ]
    )
    assert code == 0
    assert plan_out.is_file()
    hist = json.loads(hist_out.read_text(encoding="utf-8"))
    assert hist["scenario"] == "rush_hour"
    assert hist["best_plan"]["g_ns"] == 24
    assert len(hist["history"]) == 2


def test_train_rl_history_out_contract(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    mod = _load_script("train_rl.py")
    monkeypatch.setattr(mod, "RESULTS_DIR", tmp_path)

    def _fake_train(**kwargs):
        return TrainingResult(
            scenario_name=kwargs["scenario_name"],
            episodes=kwargs["episodes"],
            seeds=kwargs["seeds"],
            end_time=kwargs["end_time"],
            agent=QLearningAgent(),
            best_q_table={},
            state_encoder=StateEncoder(),
            reward_function=RewardFunction(),
            history=[
                EpisodeRecord(1, 1, 1.0, -100.0, 12.0, 5.0, 200, 10, 0.2),
                EpisodeRecord(2, 2, 0.95, -80.0, 10.0, 4.0, 210, 15, 0.2),
            ],
            best_episode=2,
            best_reward=-80.0,
        )

    monkeypatch.setattr(mod, "train_q_learning", _fake_train)

    policy_out = tmp_path / "rl_policy.json"
    hist_out = tmp_path / "rl_hist.json"
    code = mod.main(
        [
            "--scenario",
            "rush_hour",
            "--episodes",
            "2",
            "--seeds",
            "1",
            "2",
            "--policy-out",
            str(policy_out),
            "--history-out",
            str(hist_out),
            "--overwrite",
        ]
    )
    assert code == 0
    hist = json.loads(hist_out.read_text(encoding="utf-8"))
    assert hist["scenario"] == "rush_hour"
    assert hist["best_episode"] == 2
    assert len(hist["history"]) == 2


def test_compare_controllers_missing_policy_returns_exit_code_2(tmp_path: Path) -> None:
    mod = _load_script("compare_controllers.py")
    code = mod.main(
        [
            "--scenarios",
            "rush_hour",
            "--controllers",
            "rl",
            "--rl-rush-hour",
            str(tmp_path / "missing_policy.json"),
            "--out-dir",
            str(tmp_path / "out"),
        ]
    )
    assert code == 2
