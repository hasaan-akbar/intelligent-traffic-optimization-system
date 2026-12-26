"""Tests for Phase 3 tabular Q-Learning Reinforcement Learning engine."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from conftest import requires_sumo

from traffic_ml.config import (
    MAX_GREEN_S,
    MIN_GREEN_S,
    PHASE_EW_GREEN,
    PHASE_NS_GREEN,
    PHASE_NS_YELLOW,
)
from traffic_ml.evaluation.metrics import (
    ApproachObservation,
    EpisodeMetrics,
    SignalObservation,
    TrafficSnapshot,
)
from traffic_ml.reinforcement_learning.action_space import (
    ACTION_KEEP,
    ACTION_SWITCH,
    ACTIONS,
    legal_actions,
    validate_action,
)
from traffic_ml.reinforcement_learning.evaluation import (
    evaluate_policy,
    summarize_rl_evaluation,
)
from traffic_ml.reinforcement_learning.policy_manager import (
    decode_state_key,
    encode_state_key,
    load_agent_and_encoder,
    load_policy,
    save_policy,
)
from traffic_ml.reinforcement_learning.q_learning_agent import QLearningAgent, QLearningConfig
from traffic_ml.reinforcement_learning.reward_function import RewardFunction
from traffic_ml.reinforcement_learning.state_encoder import StateEncoder
from traffic_ml.reinforcement_learning.training import RLEpisodeOutcome, train_q_learning


def _make_snapshot(
    q_n: int = 0,
    q_e: int = 0,
    q_s: int = 0,
    q_w: int = 0,
    wait_total: float = 0.0,
    phase: int = PHASE_NS_GREEN,
    elapsed: float = 15.0,
) -> TrafficSnapshot:
    def _app(name: str, edge: str, q: int, w: float) -> ApproachObservation:
        return ApproachObservation(
            name=name,
            edge_id=edge,
            lanes=(),
            vehicle_count=q,
            queue_length=q,
            waiting_time=w,
            mean_speed=0.0 if q else None,
            density_veh_per_lane_km=0.0,
        )

    approaches = {
        "north": _app("north", "N_C", q_n, wait_total),
        "east": _app("east", "E_C", q_e, 0.0),
        "south": _app("south", "S_C", q_s, 0.0),
        "west": _app("west", "W_C", q_w, 0.0),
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
        active_vehicles=q_n + q_e + q_s + q_w,
        departed_step=0,
        arrived_step=0,
        total_departed=0,
        total_arrived=0,
        approaches=approaches,
        signal=sig,
    )


# --------------------------------------------------------------------------- #
# State Encoder & Action Space
# --------------------------------------------------------------------------- #
def test_state_encoder_boundaries_determinism_and_config_roundtrip() -> None:
    enc = StateEncoder(queue_bins=(0, 3, 7, 15), elapsed_bins=(10, 25, 45))

    # Queue bin boundaries: 0 | 1..3 | 4..7 | 8..15 | >15
    assert enc.discretize_queue(0) == 0
    assert enc.discretize_queue(1) == 1
    assert enc.discretize_queue(3) == 1
    assert enc.discretize_queue(4) == 2
    assert enc.discretize_queue(7) == 2
    assert enc.discretize_queue(8) == 3
    assert enc.discretize_queue(15) == 3
    assert enc.discretize_queue(16) == 4

    # Elapsed bin boundaries: <10 | 10..24 | 25..44 | >=45
    assert enc.discretize_elapsed(0.0) == 0
    assert enc.discretize_elapsed(9.9) == 0
    assert enc.discretize_elapsed(10.0) == 1
    assert enc.discretize_elapsed(24.9) == 1
    assert enc.discretize_elapsed(25.0) == 2
    assert enc.discretize_elapsed(45.0) == 3

    snap = _make_snapshot(q_n=2, q_s=3, q_e=0, q_w=0, phase=PHASE_NS_GREEN, elapsed=12.0)
    s1 = enc.encode_snapshot(snap)
    s2 = enc.encode_snapshot(snap)
    assert s1 == s2 == (2, 0, PHASE_NS_GREEN, 1)
    assert hash(s1) == hash(s2)

    restored = StateEncoder.from_config(enc.to_config())
    assert restored.encode_snapshot(snap) == s1

    with pytest.raises(ValueError):
        enc.discretize_queue(-1)
    with pytest.raises(ValueError):
        StateEncoder(queue_bins=(5, 3))


def test_action_space_safety_rules() -> None:
    assert validate_action(ACTION_KEEP) == ACTION_KEEP
    assert validate_action(ACTION_SWITCH) == ACTION_SWITCH
    with pytest.raises(ValueError):
        validate_action(2)
    with pytest.raises(ValueError):
        validate_action(True)  # type: ignore[arg-type]

    assert legal_actions(PHASE_NS_YELLOW, 2.0) == (ACTION_KEEP,)
    assert legal_actions(PHASE_NS_GREEN, float(MIN_GREEN_S - 1)) == (ACTION_KEEP,)
    assert legal_actions(PHASE_NS_GREEN, float(MIN_GREEN_S)) == ACTIONS
    assert legal_actions(PHASE_NS_GREEN, float(MAX_GREEN_S)) == (ACTION_SWITCH,)


# --------------------------------------------------------------------------- #
# Reward Function
# --------------------------------------------------------------------------- #
def test_reward_function_penalizes_congestion_and_handles_empty() -> None:
    rf = RewardFunction(alpha=1.0, beta=0.5)
    assert rf.compute(0.0, 0.0) == 0.0
    assert rf.compute(10.0, 4.0) == pytest.approx(-12.0)
    assert rf.compute(20.0, 8.0) < rf.compute(5.0, 2.0)

    assert rf.compute_from_snapshot(None) == 0.0
    assert rf.compute_from_snapshot(_make_snapshot()) == 0.0
    snap = _make_snapshot(q_n=4, q_s=2, wait_total=18.0)  # total_q=6, avg_wait=18/6=3.0
    assert rf.compute_from_snapshot(snap) == pytest.approx(-(1.0 * 6.0 + 0.5 * 3.0))

    with pytest.raises(ValueError):
        RewardFunction(alpha=0.0, beta=0.0)
    with pytest.raises(ValueError):
        rf.compute(-1.0, 0.0)


# --------------------------------------------------------------------------- #
# Q-Learning Agent
# --------------------------------------------------------------------------- #
def test_q_learning_update_terminal_and_unseen_states() -> None:
    cfg = QLearningConfig(alpha=0.5, gamma=0.9, epsilon=0.0, seed=42)
    agent = QLearningAgent(cfg)
    s0 = (1, 0, 0, 1)
    s1 = (0, 1, 0, 2)

    # Unseen state query must not mutate Q-table.
    assert agent.q_values(s0) == (0.0, 0.0)
    assert agent.num_states == 0

    # Non-terminal update: Q(s0, SWITCH) = 0 + 0.5 * (-4 + 0.9 * 0 - 0) = -2.0
    updated = agent.update(s0, ACTION_SWITCH, -4.0, s1, done=False)
    assert updated == pytest.approx(-2.0)
    assert agent.num_states == 1

    # Give s1 a known best value of +10.0, then verify Bellman bootstrap.
    agent.update(s1, ACTION_KEEP, 20.0, None, done=True)  # 0 + 0.5 * 20 = 10.0
    assert agent.q_values(s1)[ACTION_KEEP] == pytest.approx(10.0)

    # Q(s0, KEEP) = 0 + 0.5 * (-2.0 + 0.9 * 10.0 - 0) = 3.5
    q_boot = agent.update(s0, ACTION_KEEP, -2.0, s1, done=False)
    assert q_boot == pytest.approx(3.5)

    # Terminal update must ignore next_state even if provided.
    q_term = agent.update(s0, ACTION_KEEP, -10.0, s1, done=True)
    assert q_term == pytest.approx(3.5 + 0.5 * (-10.0 - 3.5))


def test_q_learning_epsilon_greedy_decay_and_reproducibility() -> None:
    cfg = QLearningConfig(epsilon=0.5, epsilon_decay=0.5, min_epsilon=0.1, seed=99)
    a1 = QLearningAgent(cfg)
    a2 = QLearningAgent(cfg)
    state = (2, 1, 0, 1)

    seq1 = [a1.select_action(state, explore=True) for _ in range(30)]
    seq2 = [a2.select_action(state, explore=True) for _ in range(30)]
    assert seq1 == seq2
    assert set(seq1) == {ACTION_KEEP, ACTION_SWITCH}

    # Exploitation ignores epsilon and picks highest Q-value deterministically.
    a1.update(state, ACTION_SWITCH, 5.0, None, done=True)
    assert a1.select_action(state, explore=False) == ACTION_SWITCH

    # Decay respects min_epsilon floor.
    assert a1.decay_epsilon() == pytest.approx(0.25)
    assert a1.decay_epsilon() == pytest.approx(0.125)
    assert a1.decay_epsilon() == pytest.approx(0.1)
    assert a1.decay_epsilon() == pytest.approx(0.1)

    with pytest.raises(ValueError):
        QLearningConfig(alpha=0.0)


# --------------------------------------------------------------------------- #
# Policy Manager
# --------------------------------------------------------------------------- #
def test_policy_manager_save_load_overwrite_and_validation(tmp_path: Path) -> None:
    assert decode_state_key(encode_state_key((1, 2, 0, 3))) == (1, 2, 0, 3)

    enc = StateEncoder(queue_bins=(0, 4, 10), elapsed_bins=(10, 30))
    agent = QLearningAgent(QLearningConfig(alpha=0.2, gamma=0.9, epsilon=0.3, seed=7))
    agent.update((1, 0, 0, 1), ACTION_KEEP, -3.5, None, done=True)
    agent.update((2, 1, 2, 0), ACTION_SWITCH, -1.2, None, done=True)

    path = tmp_path / "policies" / "rl_test.json"
    save_policy(agent, path, state_encoder=enc, metadata={"scenario": "rush_hour", "episodes": 5})
    assert path.is_file()

    # Refuses silent overwrite by default.
    with pytest.raises(FileExistsError):
        save_policy(agent, path, state_encoder=enc)

    loaded_agent, loaded_enc, meta = load_agent_and_encoder(path)
    assert loaded_enc.to_config() == enc.to_config()
    assert loaded_agent.copy_q_table() == agent.copy_q_table()
    assert meta["scenario"] == "rush_hour"

    # Malformed policy files raise clear ValueError.
    bad_schema = tmp_path / "bad_schema.json"
    bad_schema.write_text(json.dumps({"schema_version": "9.9"}), encoding="utf-8")
    with pytest.raises(ValueError, match="missing required field"):
        load_policy(bad_schema)

    bad_key = tmp_path / "bad_key.json"
    raw = json.loads(path.read_text(encoding="utf-8"))
    raw["q_table"]["bad_key"] = [0.0, 0.0]
    bad_key.write_text(json.dumps(raw), encoding="utf-8")
    with pytest.raises(ValueError, match="Malformed state key"):
        load_policy(bad_key)


# --------------------------------------------------------------------------- #
# Training Bookkeeping & Frozen Evaluation (mocked episode runner)
# --------------------------------------------------------------------------- #
def test_training_bookkeeping_and_frozen_evaluation(tmp_path: Path) -> None:
    rewards_by_ep = [-500.0, -200.0, -350.0]
    ep_counter = {"n": 0}

    def _fake_runner(cfg, agent, encoder, reward_fn, train, interval, scenario_name):
        if train:
            idx = ep_counter["n"]
            ep_counter["n"] += 1
            r = rewards_by_ep[idx]
            agent.update((idx, 0, 0, 1), ACTION_KEEP, r, None, done=True)
        else:
            r = -150.0
            _ = agent.select_action((1, 0, 0, 1), explore=False)
        metrics = EpisodeMetrics(
            duration_s=cfg.end_time,
            vehicles_departed=100,
            vehicles_completed=96,
            avg_waiting_time=12.0,
            avg_queue_length=4.0,
            total_delay=900.0,
            max_waiting_time=45.0,
            avg_travel_time=65.0,
            avg_speed=8.0,
        )
        return RLEpisodeOutcome(
            scenario_name=scenario_name,
            seed=cfg.seed,
            metrics=metrics,
            vehicles_pending=1,
            total_reward=r,
            decisions_made=20,
            wall_time_s=0.05,
            accepted_switches=4,
            rejected_switches=0,
            forced_switches=0,
        )

    policy_path = tmp_path / "rl_rush.json"
    res = train_q_learning(
        "rush_hour",
        episodes=3,
        seeds=(1, 2),
        end_time=600.0,
        agent_config=QLearningConfig(epsilon=1.0, epsilon_decay=0.5, min_epsilon=0.1, seed=42),
        policy_out=policy_path,
        episode_runner=_fake_runner,
    )

    assert len(res.history) == 3
    assert [h.seed for h in res.history] == [1, 2, 1]
    assert res.best_episode == 2
    assert res.best_reward == pytest.approx(-200.0)
    assert res.history[0].epsilon == pytest.approx(1.0)
    assert res.history[1].epsilon == pytest.approx(0.5)
    assert policy_path.is_file()

    # Frozen evaluation must NOT modify the Q-table or epsilon.
    eval_agent, eval_enc, _ = load_agent_and_encoder(policy_path)
    q_before = eval_agent.copy_q_table()
    eps_before = eval_agent.epsilon

    outcomes = evaluate_policy(
        agent=eval_agent,
        state_encoder=eval_enc,
        scenarios=["rush_hour"],
        seeds=[101, 102],
        end_time=600.0,
        episode_runner=_fake_runner,
    )
    assert len(outcomes) == 2
    assert eval_agent.copy_q_table() == q_before
    assert eval_agent.epsilon == eps_before

    summary = summarize_rl_evaluation(outcomes)
    assert summary["rush_hour"]["n"] == 2
    assert summary["rush_hour"]["metrics"]["avg_waiting_time"][0] == pytest.approx(12.0)


# --------------------------------------------------------------------------- #
# SUMO Integration Test (real TraCI)
# --------------------------------------------------------------------------- #
@requires_sumo
def test_sumo_rl_short_train_save_reload_and_frozen_eval(tmp_path: Path) -> None:
    policy_path = tmp_path / "rl_low_test.json"
    train_res = train_q_learning(
        "low",
        episodes=2,
        seeds=(1,),
        end_time=180.0,
        agent_config=QLearningConfig(seed=42),
        policy_out=policy_path,
    )
    assert len(train_res.history) == 2
    assert policy_path.is_file()
    assert train_res.agent.num_states > 0

    reloaded_agent, reloaded_enc, _ = load_agent_and_encoder(policy_path)
    q_before = reloaded_agent.copy_q_table()
    outcomes = evaluate_policy(
        agent=reloaded_agent,
        state_encoder=reloaded_enc,
        scenarios=["low"],
        seeds=[101],
        end_time=180.0,
    )
    assert len(outcomes) == 1
    assert outcomes[0].metrics.vehicles_departed > 0
    assert reloaded_agent.copy_q_table() == q_before
