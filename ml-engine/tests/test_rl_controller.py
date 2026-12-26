"""Unit and SUMO integration tests for Phase 4 RLController integration."""

from __future__ import annotations

import importlib.util
from dataclasses import dataclass
from pathlib import Path

import pytest
from conftest import requires_sumo

from traffic_ml.config import (
    MAX_GREEN_S,
    MIN_GREEN_S,
    PHASE_EW_GREEN,
    PHASE_NS_GREEN,
    PHASE_NS_YELLOW,
    SumoRunConfig,
)
from traffic_ml.controllers.base_controller import (
    ACTION_KEEP,
    ACTION_SWITCH,
    SumoSession,
    has_conflicting_green,
)
from traffic_ml.controllers.rl_controller import DEFAULT_RL_POLICY_PATH, RLController
from traffic_ml.evaluation.benchmark import make_factory, run_episode
from traffic_ml.evaluation.metrics import (
    ApproachObservation,
    SignalObservation,
    TrafficMonitor,
    TrafficSnapshot,
)
from traffic_ml.reinforcement_learning.policy_manager import save_policy
from traffic_ml.reinforcement_learning.q_learning_agent import QLearningAgent, QLearningConfig
from traffic_ml.reinforcement_learning.state_encoder import StateEncoder


@dataclass
class _FakePhase:
    duration: float
    state: str


@dataclass
class _FakeLogic:
    phases: list[_FakePhase]


class _FakeTrafficLightAPI:
    def __init__(self) -> None:
        self._phases = [
            _FakePhase(42.0, "GGGggrrrrrGGGggrrrrr"),
            _FakePhase(3.0, "yyyyyrrrrryyyyyrrrrr"),
            _FakePhase(42.0, "rrrrrGGGggrrrrrGGGgg"),
            _FakePhase(3.0, "rrrrryyyyyrrrrryyyyy"),
        ]
        self.phase = PHASE_NS_GREEN

    def getAllProgramLogics(self, tls_id: str) -> list[_FakeLogic]:
        return [_FakeLogic(self._phases)]

    def getPhase(self, tls_id: str) -> int:
        return self.phase

    def setPhase(self, tls_id: str, phase: int) -> None:
        self.phase = phase


class _FakeConn:
    def __init__(self) -> None:
        self.trafficlight = _FakeTrafficLightAPI()


class _FakeSession:
    def __init__(self) -> None:
        self.conn = _FakeConn()
        self.time = 0.0
        self.is_running = True


def _make_snapshot(
    q_ns: int = 0,
    q_ew: int = 0,
    phase: int = PHASE_NS_GREEN,
    elapsed: float = 15.0,
) -> TrafficSnapshot:
    def _app(name: str, edge: str, q: int) -> ApproachObservation:
        return ApproachObservation(
            name=name,
            edge_id=edge,
            lanes=(),
            vehicle_count=q,
            queue_length=q,
            waiting_time=float(q * 2),
            mean_speed=0.0 if q else None,
            density_veh_per_lane_km=0.0,
        )

    approaches = {
        "north": _app("north", "N_C", q_ns),
        "east": _app("east", "E_C", q_ew),
        "south": _app("south", "S_C", 0),
        "west": _app("west", "W_C", 0),
    }
    sig = SignalObservation(
        tls_id="C",
        phase_index=phase,
        phase_name="NS_GREEN" if phase == PHASE_NS_GREEN else "OTHER",
        state="GGGggrrrrrGGGggrrrrr",
        is_green=phase in (PHASE_NS_GREEN, PHASE_EW_GREEN),
        serving_approaches=("north", "south"),
        time_to_next_switch=10.0,
        phase_elapsed=elapsed,
    )
    return TrafficSnapshot(
        sim_time=elapsed,
        step=int(elapsed),
        active_vehicles=q_ns + q_ew,
        departed_step=0,
        arrived_step=0,
        total_departed=0,
        total_arrived=0,
        approaches=approaches,
        signal=sig,
    )


def _write_test_policy(path: Path) -> Path:
    encoder = StateEncoder(queue_bins=(0, 5, 12), elapsed_bins=(10, 30))
    agent = QLearningAgent(QLearningConfig(alpha=0.5, gamma=0.9, epsilon=0.8, seed=42))
    # State (0, 2, NS_GREEN=0, elapsed_bin=1 [10..29s]): prefer SWITCH
    agent.update((0, 2, PHASE_NS_GREEN, 1), ACTION_SWITCH, 10.0, None, done=True)
    # State (2, 0, NS_GREEN=0, elapsed_bin=1 [10..29s]): prefer KEEP
    agent.update((2, 0, PHASE_NS_GREEN, 1), ACTION_KEEP, 10.0, None, done=True)
    save_policy(
        agent,
        path,
        state_encoder=encoder,
        metadata={"scenario": "rush_hour", "episodes": 10, "decision_interval_s": 1},
        overwrite=True,
    )
    return path


# --------------------------------------------------------------------------- #
# Unit Tests (no SUMO required)
# --------------------------------------------------------------------------- #
def test_rl_controller_loads_default_and_custom_policy_and_rejects_bad_files(
    tmp_path: Path,
) -> None:
    session = SumoSession(SumoRunConfig())

    if DEFAULT_RL_POLICY_PATH.is_file():
        default_ctrl = RLController(session)
        assert default_ctrl.name == "rl"
        assert default_ctrl.requires_observation is True
        assert default_ctrl.agent.num_states > 0
        assert default_ctrl.describe()["source"] == "q_learning"

    policy_path = _write_test_policy(tmp_path / "policy.json")
    ctrl = RLController.from_policy_file(session, policy_path)
    assert ctrl.state_encoder.queue_bins == (0, 5, 12)
    assert ctrl.state_encoder.elapsed_bins == (10, 30)
    assert ctrl.decision_interval_s == 1

    with pytest.raises(FileNotFoundError):
        RLController(session, policy_path=tmp_path / "missing.json")

    bad_policy = tmp_path / "invalid.json"
    bad_policy.write_text('{"schema_version": "0.0"}', encoding="utf-8")
    with pytest.raises(ValueError, match="missing required field"):
        RLController(session, policy_path=bad_policy)


def test_rl_controller_deterministic_keep_switch_unseen_and_immutability(tmp_path: Path) -> None:
    policy_path = _write_test_policy(tmp_path / "policy.json")
    session = _FakeSession()
    ctrl = RLController(session, policy_path=policy_path)  # type: ignore[arg-type]
    ctrl.setup()

    q_before = ctrl.agent.copy_q_table()
    eps_before = ctrl.agent.epsilon

    # State preferring KEEP (q_ns=8 -> bin 2, q_ew=0 -> bin 0, elapsed=15 -> bin 1)
    snap_keep = _make_snapshot(q_ns=8, q_ew=0, phase=PHASE_NS_GREEN, elapsed=15.0)
    assert ctrl.select_action(snap_keep) == ACTION_KEEP
    assert ctrl.select_action(snap_keep) == ACTION_KEEP  # deterministic

    # State preferring SWITCH (q_ns=0 -> bin 0, q_ew=8 -> bin 2, elapsed=15 -> bin 1)
    snap_switch = _make_snapshot(q_ns=0, q_ew=8, phase=PHASE_NS_GREEN, elapsed=15.0)
    assert ctrl.select_action(snap_switch) == ACTION_SWITCH
    assert ctrl.select_action(snap_switch) == ACTION_SWITCH  # deterministic

    # Unseen state falls back deterministically to ACTION_KEEP without mutating Q-table.
    snap_unseen = _make_snapshot(q_ns=20, q_ew=20, phase=PHASE_NS_GREEN, elapsed=15.0)
    assert ctrl.select_action(snap_unseen) == ACTION_KEEP

    assert ctrl.agent.copy_q_table() == q_before
    assert ctrl.agent.epsilon == eps_before
    assert ctrl.decisions_made == 5


def test_rl_controller_safety_min_green_max_green_and_yellow(tmp_path: Path) -> None:
    policy_path = _write_test_policy(tmp_path / "policy.json")
    session = _FakeSession()
    ctrl = RLController(session, policy_path=policy_path)  # type: ignore[arg-type]
    ctrl.setup()

    # Before MIN_GREEN: even if EW queue is high, legal_actions restricts to KEEP.
    session.time = float(MIN_GREEN_S - 1)
    snap_early = _make_snapshot(
        q_ns=0, q_ew=8, phase=PHASE_NS_GREEN, elapsed=float(MIN_GREEN_S - 1)
    )
    assert ctrl.control_step(snap_early) == ACTION_KEEP
    assert session.conn.trafficlight.phase == PHASE_NS_GREEN

    # At MAX_GREEN: even on a KEEP-preferring state, legal_actions & BaseController force yellow.
    session.time = float(MAX_GREEN_S)
    snap_max = _make_snapshot(q_ns=8, q_ew=0, phase=PHASE_NS_GREEN, elapsed=float(MAX_GREEN_S))
    action = ctrl.control_step(snap_max)
    assert action == ACTION_SWITCH
    assert session.conn.trafficlight.phase == PHASE_NS_YELLOW

    # During yellow: controller stays KEEP and never interrupts yellow.
    session.time = float(MAX_GREEN_S + 1)
    snap_yellow = _make_snapshot(q_ns=0, q_ew=8, phase=PHASE_NS_YELLOW, elapsed=1.0)
    assert ctrl.control_step(snap_yellow) == ACTION_KEEP
    assert session.conn.trafficlight.phase == PHASE_NS_YELLOW


def test_benchmark_make_factory_and_cli_rl_validation(tmp_path: Path) -> None:
    policy_path = _write_test_policy(tmp_path / "policy.json")
    factory = make_factory("rl", policy_path=policy_path)

    s1 = SumoSession(SumoRunConfig())
    s2 = SumoSession(SumoRunConfig())
    c1, c2 = factory(s1), factory(s2)
    assert isinstance(c1, RLController)
    assert isinstance(c2, RLController)
    assert c1 is not c2  # fresh controller instance per run

    script_path = Path(__file__).resolve().parents[1] / "scripts" / "evaluate_controller.py"
    spec = importlib.util.spec_from_file_location("evaluate_controller", script_path)
    assert spec is not None and spec.loader is not None
    cli = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(cli)

    out_csv = tmp_path / "rl_out.csv"
    args = ["--controller", "rl", "--policy", str(tmp_path / "missing.json"), "--out", str(out_csv)]
    assert cli.main(args) == 2


# --------------------------------------------------------------------------- #
# Real SUMO Integration Test
# --------------------------------------------------------------------------- #
@requires_sumo
def test_sumo_rl_controller_lifecycle_safety_and_benchmark_run() -> None:
    if not DEFAULT_RL_POLICY_PATH.is_file():
        pytest.skip("rl_rush_hour.json not present")

    cfg = SumoRunConfig(scenario="high", seed=101, scale=1.2, end_time=180.0,
                        approach_multipliers=(2.5, 1.0, 2.5, 1.0))

    # 1. Run through standard benchmark.run_episode
    result = run_episode(
        cfg, make_factory("rl", policy_path=DEFAULT_RL_POLICY_PATH), scenario_name="rush_hour"
    )
    assert result.controller == "rl"
    assert result.metrics.vehicles_departed > 0
    assert result.rejected_switches == 0
    assert result.params["source"] == "q_learning"

    # 2. Verify signal safety invariants & Q-table immutability directly on live SUMO
    with SumoSession(cfg) as session:
        ctrl = RLController(session, policy_path=DEFAULT_RL_POLICY_PATH)
        ctrl.setup()
        q_before = ctrl.agent.copy_q_table()
        monitor = TrafficMonitor(session)
        while not session.is_finished:
            snap = monitor.observe()
            assert not has_conflicting_green(snap.signal.state)
            ctrl.control_step(snap)
            session.step()
        assert ctrl.decisions_made > 0
        assert ctrl.agent.copy_q_table() == q_before
    assert not session.is_running
