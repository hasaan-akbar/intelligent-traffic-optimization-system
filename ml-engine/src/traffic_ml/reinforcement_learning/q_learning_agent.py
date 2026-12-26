"""Tabular Q-Learning agent with isolated seeded RNG and epsilon-greedy exploration."""

from __future__ import annotations

import math
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any

from traffic_ml.config import (
    DEFAULT_SEED,
    RL_DISCOUNT_FACTOR,
    RL_EPSILON_DECAY,
    RL_EPSILON_MIN,
    RL_EPSILON_START,
    RL_LEARNING_RATE,
)
from traffic_ml.reinforcement_learning.action_space import ACTIONS, validate_action
from traffic_ml.reinforcement_learning.state_encoder import State
from traffic_ml.utils.random_seed import make_rng


@dataclass(frozen=True)
class QLearningConfig:
    """Hyperparameters for :class:`QLearningAgent`."""

    alpha: float = RL_LEARNING_RATE
    gamma: float = RL_DISCOUNT_FACTOR
    epsilon: float = RL_EPSILON_START
    epsilon_decay: float = RL_EPSILON_DECAY
    min_epsilon: float = RL_EPSILON_MIN
    seed: int | None = DEFAULT_SEED

    def __post_init__(self) -> None:
        if not 0.0 < self.alpha <= 1.0:
            raise ValueError("alpha must be in (0.0, 1.0]")
        if not 0.0 <= self.gamma <= 1.0:
            raise ValueError("gamma must be in [0.0, 1.0]")
        if not 0.0 <= self.epsilon <= 1.0:
            raise ValueError("epsilon must be in [0.0, 1.0]")
        if not 0.0 < self.epsilon_decay <= 1.0:
            raise ValueError("epsilon_decay must be in (0.0, 1.0]")
        if not 0.0 <= self.min_epsilon <= 1.0:
            raise ValueError("min_epsilon must be in [0.0, 1.0]")

    def to_dict(self) -> dict[str, Any]:
        return {
            "alpha": self.alpha,
            "gamma": self.gamma,
            "epsilon": self.epsilon,
            "epsilon_decay": self.epsilon_decay,
            "min_epsilon": self.min_epsilon,
            "seed": self.seed,
        }


class QLearningAgent:
    """Tabular Q-Learning agent over discrete traffic states and binary actions."""

    def __init__(
        self,
        config: QLearningConfig | None = None,
        *,
        q_table: Mapping[State, Iterable[float]] | None = None,
    ) -> None:
        self.config = config or QLearningConfig()
        self.epsilon = float(self.config.epsilon)
        self._rng = make_rng(self.config.seed)
        self._q_table: dict[State, list[float]] = {}
        if q_table is not None:
            self.load_q_table(q_table)

    @property
    def num_states(self) -> int:
        return len(self._q_table)

    def q_values(self, state: State) -> tuple[float, ...]:
        """Return Q-values for ``state`` without mutating the Q-table on unseen states."""
        values = self._q_table.get(state)
        if values is None:
            return tuple(0.0 for _ in ACTIONS)
        return tuple(values)

    def select_action(
        self,
        state: State,
        *,
        explore: bool = True,
        allowed_actions: tuple[int, ...] = ACTIONS,
    ) -> int:
        """Select an action using epsilon-greedy (if ``explore``) or greedy policy."""
        if not allowed_actions:
            raise ValueError("allowed_actions must not be empty")
        for a in allowed_actions:
            validate_action(a)

        if len(allowed_actions) == 1:
            return allowed_actions[0]

        if explore and self._rng.random() < self.epsilon:
            return self._rng.choice(allowed_actions)

        q_vals = self.q_values(state)
        # Deterministic tie-breaking: max over ordered allowed_actions keeps first best.
        return max(allowed_actions, key=lambda a: q_vals[a])

    def update(
        self,
        state: State,
        action: int,
        reward: float,
        next_state: State | None,
        *,
        done: bool = False,
        next_allowed_actions: tuple[int, ...] = ACTIONS,
    ) -> float:
        """Apply the tabular Q-Learning update and return the updated Q(s, a)."""
        action = validate_action(action)
        if not math.isfinite(reward):
            raise ValueError(f"reward must be finite, got {reward!r}")

        row = self._q_table.setdefault(state, [0.0 for _ in ACTIONS])
        current_q = row[action]

        if done or next_state is None:
            target = float(reward)
        else:
            next_q = self.q_values(next_state)
            best_next = max(next_q[a] for a in next_allowed_actions)
            target = float(reward) + self.config.gamma * best_next

        updated = current_q + self.config.alpha * (target - current_q)
        row[action] = updated
        return updated

    def decay_epsilon(self) -> float:
        """Decay exploration rate multiplicatively down to ``min_epsilon``."""
        self.epsilon = max(self.config.min_epsilon, self.epsilon * self.config.epsilon_decay)
        return self.epsilon

    def copy_q_table(self) -> dict[State, list[float]]:
        """Return an independent deep copy of the Q-table."""
        return {state: list(vals) for state, vals in self._q_table.items()}

    def load_q_table(self, q_table: Mapping[State, Iterable[float]]) -> None:
        """Replace internal Q-table with a validated copy of ``q_table``."""
        validated: dict[State, list[float]] = {}
        for state, raw_vals in q_table.items():
            vals = [float(v) for v in raw_vals]
            if len(vals) != len(ACTIONS):
                raise ValueError(
                    f"Q-values for state {state!r} must have length {len(ACTIONS)}, got {len(vals)}"
                )
            if not all(math.isfinite(v) for v in vals):
                raise ValueError(f"Non-finite Q-value found for state {state!r}: {vals}")
            validated[state] = vals
        self._q_table = validated
