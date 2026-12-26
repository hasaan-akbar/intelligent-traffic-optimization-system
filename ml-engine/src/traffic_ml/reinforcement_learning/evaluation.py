"""Frozen-policy evaluation for trained tabular Q-Learning agents."""

from __future__ import annotations

import statistics
from collections import defaultdict
from collections.abc import Iterable, Sequence
from pathlib import Path
from typing import Any

from traffic_ml.config import (
    DEFAULT_END_TIME_S,
    EVAL_SEEDS,
    RL_DECISION_INTERVAL_S,
    resolve_run_config,
)
from traffic_ml.reinforcement_learning.policy_manager import load_agent_and_encoder
from traffic_ml.reinforcement_learning.q_learning_agent import QLearningAgent
from traffic_ml.reinforcement_learning.reward_function import RewardFunction
from traffic_ml.reinforcement_learning.state_encoder import StateEncoder
from traffic_ml.reinforcement_learning.training import (
    EpisodeRunner,
    RLEpisodeOutcome,
    run_rl_episode,
)

EVAL_METRIC_KEYS: tuple[str, ...] = (
    "avg_waiting_time",
    "avg_queue_length",
    "total_delay",
    "max_waiting_time",
    "avg_travel_time",
    "avg_speed",
    "throughput",
    "completion_rate",
    "vehicles_pending",
    "total_reward",
)


def evaluate_policy(
    policy_path: str | Path | None = None,
    *,
    agent: QLearningAgent | None = None,
    state_encoder: StateEncoder | None = None,
    scenarios: Iterable[str] = ("balanced", "rush_hour"),
    seeds: Iterable[int] = EVAL_SEEDS,
    end_time: float | None = DEFAULT_END_TIME_S,
    reward_function: RewardFunction | None = None,
    decision_interval_s: int = RL_DECISION_INTERVAL_S,
    episode_runner: EpisodeRunner | None = None,
) -> list[RLEpisodeOutcome]:
    """Evaluate a trained RL policy greedily without modifying its Q-table."""
    if policy_path is not None and agent is not None:
        raise ValueError("Pass either 'policy_path' or 'agent', not both.")
    if policy_path is None and agent is None:
        raise ValueError("Either 'policy_path' or 'agent' must be provided.")

    if policy_path is not None:
        eval_agent, eval_encoder, metadata = load_agent_and_encoder(policy_path)
        if reward_function is None and "reward_function" in metadata:
            rf = metadata["reward_function"]
            reward_function = RewardFunction(alpha=float(rf["alpha"]), beta=float(rf["beta"]))
    else:
        assert agent is not None
        eval_agent = agent
        eval_encoder = state_encoder or StateEncoder()

    reward_fn = reward_function or RewardFunction()
    runner = episode_runner or run_rl_episode
    seed_list = list(seeds)
    if not seed_list:
        raise ValueError("seeds must not be empty")

    results: list[RLEpisodeOutcome] = []
    for scenario in scenarios:
        for seed in seed_list:
            cfg = resolve_run_config(scenario, seed=seed, end_time=end_time)
            outcome = runner(
                cfg,
                eval_agent,
                eval_encoder,
                reward_fn,
                False,  # train=False -> greedy exploitation, Q-table immutable
                decision_interval_s,
                scenario,
            )
            results.append(outcome)
    return results


def summarize_rl_evaluation(
    outcomes: Sequence[RLEpisodeOutcome],
) -> dict[str, dict[str, Any]]:
    """Compute mean and sample standard deviation over seeds per scenario."""
    by_scenario: dict[str, list[RLEpisodeOutcome]] = defaultdict(list)
    for item in outcomes:
        by_scenario[item.scenario_name].append(item)

    summary: dict[str, dict[str, Any]] = {}
    for scenario, items in sorted(by_scenario.items()):
        rows = []
        for o in items:
            d = o.metrics.to_dict()
            d["vehicles_pending"] = float(o.vehicles_pending)
            d["total_reward"] = float(o.total_reward)
            rows.append(d)

        stats: dict[str, tuple[float, float]] = {}
        for key in EVAL_METRIC_KEYS:
            vals = [float(r[key]) for r in rows if r.get(key) is not None]
            if vals:
                std = statistics.stdev(vals) if len(vals) > 1 else 0.0
                stats[key] = (statistics.fmean(vals), std)
        summary[scenario] = {"n": len(items), "metrics": stats}
    return summary
