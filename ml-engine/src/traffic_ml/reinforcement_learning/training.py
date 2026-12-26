"""Sequential, deterministic SUMO training loop for tabular Q-Learning."""

from __future__ import annotations

import logging
import time
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from traffic_ml.config import (
    RL_DECISION_INTERVAL_S,
    RL_TRAINING_END_TIME_S,
    TRAIN_SEEDS,
    SumoRunConfig,
    resolve_run_config,
)
from traffic_ml.controllers.base_controller import (
    ACTION_KEEP,
    BaseController,
    SumoSession,
)
from traffic_ml.evaluation.metrics import (
    EpisodeMetrics,
    MetricsCollector,
    TrafficMonitor,
    TrafficSnapshot,
)
from traffic_ml.reinforcement_learning.action_space import legal_actions
from traffic_ml.reinforcement_learning.policy_manager import (
    load_agent_and_encoder,
    save_policy,
)
from traffic_ml.reinforcement_learning.q_learning_agent import QLearningAgent, QLearningConfig
from traffic_ml.reinforcement_learning.reward_function import RewardFunction
from traffic_ml.reinforcement_learning.state_encoder import State, StateEncoder

logger = logging.getLogger(__name__)


class _ActionBridgeController(BaseController):
    """Internal BaseController adapter that applies RL-chosen actions safely.

    Reuses ``BaseController`` for signal-program validation, MIN_GREEN,
    MAX_GREEN, yellow clearance, and legal phase transitions without
    duplicating any TraCI control logic.
    """

    name = "rl_bridge"
    requires_observation = True
    enforce_max_green = True

    def __init__(self, session: SumoSession) -> None:
        super().__init__(session)
        self.pending_action: int = ACTION_KEEP

    def select_action(self, snapshot: TrafficSnapshot | None) -> int:
        return self.pending_action


@dataclass(frozen=True)
class RLEpisodeOutcome:
    """Complete result of running one RL training or evaluation episode in SUMO."""

    scenario_name: str
    seed: int
    metrics: EpisodeMetrics
    vehicles_pending: int
    total_reward: float
    decisions_made: int
    wall_time_s: float
    accepted_switches: int
    rejected_switches: int
    forced_switches: int


@dataclass(frozen=True)
class EpisodeRecord:
    """One row of the RL training history."""

    episode: int
    seed: int
    epsilon: float
    total_reward: float
    avg_waiting_time: float
    avg_queue_length: float
    throughput: int
    num_states: int
    wall_time_s: float


@dataclass(frozen=True)
class TrainingResult:
    """Aggregate result returned by :func:`train_q_learning`."""

    scenario_name: str
    episodes: int
    seeds: tuple[int, ...]
    end_time: float
    agent: QLearningAgent
    best_q_table: dict[State, list[float]]
    state_encoder: StateEncoder
    reward_function: RewardFunction
    history: list[EpisodeRecord]
    best_episode: int
    best_reward: float


EpisodeRunner = Callable[
    [SumoRunConfig, QLearningAgent, StateEncoder, RewardFunction, bool, int, str],
    RLEpisodeOutcome,
]
ProgressCallback = Callable[[EpisodeRecord], None]


def run_rl_episode(
    run_config: SumoRunConfig,
    agent: QLearningAgent,
    state_encoder: StateEncoder,
    reward_function: RewardFunction,
    train: bool = True,
    decision_interval_s: int = RL_DECISION_INTERVAL_S,
    scenario_name: str | None = None,
) -> RLEpisodeOutcome:
    """Run one SUMO episode under ``agent``, updating the Q-table only when ``train=True``."""
    if decision_interval_s < 1:
        raise ValueError("decision_interval_s must be >= 1")

    started = time.perf_counter()
    total_reward = 0.0
    interval_reward = 0.0
    decisions_made = 0
    steps_since_decision = decision_interval_s
    prev_state: State | None = None
    prev_action: int | None = None

    with SumoSession(run_config) as session:
        controller = _ActionBridgeController(session)
        controller.setup()
        collector = MetricsCollector(session)
        monitor = TrafficMonitor(session)

        while not session.is_finished:
            snapshot = monitor.observe()
            step_reward = reward_function.compute_from_snapshot(snapshot)
            total_reward += step_reward
            interval_reward += step_reward

            if snapshot.signal.is_green and steps_since_decision >= decision_interval_s:
                state = state_encoder.encode_snapshot(snapshot)
                allowed = legal_actions(
                    snapshot.signal.phase_index, snapshot.signal.phase_elapsed
                )
                if train and prev_state is not None and prev_action is not None:
                    agent.update(
                        prev_state,
                        prev_action,
                        interval_reward,
                        state,
                        done=False,
                        next_allowed_actions=allowed,
                    )
                action = agent.select_action(state, explore=train, allowed_actions=allowed)
                prev_state = state
                prev_action = action
                interval_reward = 0.0
                steps_since_decision = 0
                decisions_made += 1
                controller.pending_action = action
            else:
                controller.pending_action = ACTION_KEEP
                steps_since_decision += 1

            controller.control_step(snapshot)
            session.step()
            collector.update()

        if train and prev_state is not None and prev_action is not None:
            agent.update(prev_state, prev_action, interval_reward, None, done=True)

        metrics = collector.result()
        pending = len(session.conn.simulation.getPendingVehicles())
        outcome = RLEpisodeOutcome(
            scenario_name=scenario_name or run_config.scenario,
            seed=run_config.seed,
            metrics=metrics,
            vehicles_pending=pending,
            total_reward=total_reward,
            decisions_made=decisions_made,
            wall_time_s=time.perf_counter() - started,
            accepted_switches=controller.accepted_switches,
            rejected_switches=controller.rejected_switches,
            forced_switches=controller.forced_switches,
        )

    return outcome


def train_q_learning(
    scenario_name: str,
    *,
    episodes: int = 20,
    seeds: tuple[int, ...] = TRAIN_SEEDS,
    end_time: float = RL_TRAINING_END_TIME_S,
    agent_config: QLearningConfig | None = None,
    state_encoder: StateEncoder | None = None,
    reward_function: RewardFunction | None = None,
    decision_interval_s: int = RL_DECISION_INTERVAL_S,
    resume_from: str | Path | None = None,
    policy_out: str | Path | None = None,
    overwrite: bool = False,
    progress: ProgressCallback | None = None,
    episode_runner: EpisodeRunner | None = None,
) -> TrainingResult:
    """Train a tabular Q-Learning agent sequentially across SUMO episodes."""
    if episodes < 1:
        raise ValueError("episodes must be >= 1")
    if not seeds:
        raise ValueError("seeds must not be empty")
    if end_time <= 0:
        raise ValueError("end_time must be > 0")
    if decision_interval_s < 1:
        raise ValueError("decision_interval_s must be >= 1")

    # Validate scenario name up front before launching any simulation.
    resolve_run_config(scenario_name, seed=seeds[0], end_time=end_time)

    if resume_from is not None:
        agent, loaded_encoder, _ = load_agent_and_encoder(resume_from)
        encoder = state_encoder or loaded_encoder
        if agent_config is not None:
            agent.config = agent_config
            agent.epsilon = agent_config.epsilon
    else:
        encoder = state_encoder or StateEncoder()
        agent = QLearningAgent(agent_config or QLearningConfig())

    reward_fn = reward_function or RewardFunction()
    runner = episode_runner or run_rl_episode

    history: list[EpisodeRecord] = []
    best_reward = float("-inf")
    best_episode = 0
    best_q_table: dict[State, list[float]] = agent.copy_q_table()

    for ep in range(1, episodes + 1):
        sim_seed = seeds[(ep - 1) % len(seeds)]
        run_cfg = resolve_run_config(scenario_name, seed=sim_seed, end_time=end_time)
        eps_used = agent.epsilon

        outcome = runner(
            run_cfg,
            agent,
            encoder,
            reward_fn,
            True,
            decision_interval_s,
            scenario_name,
        )

        if outcome.total_reward > best_reward:
            best_reward = outcome.total_reward
            best_episode = ep
            best_q_table = agent.copy_q_table()

        record = EpisodeRecord(
            episode=ep,
            seed=sim_seed,
            epsilon=eps_used,
            total_reward=outcome.total_reward,
            avg_waiting_time=outcome.metrics.avg_waiting_time,
            avg_queue_length=outcome.metrics.avg_queue_length,
            throughput=outcome.metrics.throughput,
            num_states=agent.num_states,
            wall_time_s=outcome.wall_time_s,
        )
        history.append(record)
        logger.info(
            "Episode %d/%d (seed=%d, eps=%.3f): reward=%.1f wait=%.2fs queue=%.2f states=%d",
            ep,
            episodes,
            sim_seed,
            eps_used,
            outcome.total_reward,
            outcome.metrics.avg_waiting_time,
            outcome.metrics.avg_queue_length,
            agent.num_states,
        )
        if progress is not None:
            progress(record)

        agent.decay_epsilon()

    # Load best Q-table into a clean policy snapshot for persistence.
    if policy_out is not None:
        best_agent = QLearningAgent(agent.config, q_table=best_q_table)
        best_agent.epsilon = agent.epsilon
        metadata: dict[str, Any] = {
            "scenario": scenario_name,
            "episodes": episodes,
            "training_seeds": list(seeds),
            "end_time": end_time,
            "decision_interval_s": decision_interval_s,
            "reward_function": reward_fn.to_config(),
            "best_episode": best_episode,
            "best_reward": best_reward,
            "num_states": best_agent.num_states,
        }
        save_policy(
            best_agent,
            policy_out,
            state_encoder=encoder,
            metadata=metadata,
            overwrite=overwrite,
        )

    return TrainingResult(
        scenario_name=scenario_name,
        episodes=episodes,
        seeds=tuple(seeds),
        end_time=end_time,
        agent=agent,
        best_q_table=best_q_table,
        state_encoder=encoder,
        reward_function=reward_fn,
        history=history,
        best_episode=best_episode,
        best_reward=best_reward,
    )
