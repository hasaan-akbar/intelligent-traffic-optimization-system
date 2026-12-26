"""Inference-only Reinforcement Learning traffic signal controller (Phase 4).

Loads a trained tabular Q-Learning policy JSON artifact produced by Phase 3
(``policy_manager.py`` / ``scripts/train_rl.py``) and runs greedy, deterministic
signal control through the standard :class:`BaseController` safety contract.
"""

from __future__ import annotations

from pathlib import Path
from typing import TYPE_CHECKING, Any

from traffic_ml.config import RL_DECISION_INTERVAL_S, RL_POLICIES_DIR
from traffic_ml.controllers.base_controller import (
    ACTION_KEEP,
    BaseController,
    SumoSession,
)
from traffic_ml.reinforcement_learning.action_space import legal_actions
from traffic_ml.reinforcement_learning.policy_manager import load_agent_and_encoder
from traffic_ml.reinforcement_learning.q_learning_agent import QLearningAgent
from traffic_ml.reinforcement_learning.state_encoder import StateEncoder

if TYPE_CHECKING:
    from traffic_ml.evaluation.metrics import TrafficSnapshot

DEFAULT_RL_POLICY_PATH: Path = RL_POLICIES_DIR / "rl_rush_hour.json"


class RLController(BaseController):
    """Adaptive traffic signal controller backed by a frozen tabular Q-table.

    Operates strictly in inference mode (``explore=False``): it never updates
    the Q-table or decays epsilon during evaluation. All phase transitions
    pass through :meth:`BaseController.apply_action`, preserving MIN_GREEN,
    MAX_GREEN, yellow clearance, and conflicting-green protections (ISR-04).
    """

    name = "rl"
    requires_observation = True
    enforce_max_green = True

    def __init__(
        self,
        session: SumoSession,
        policy_path: str | Path = DEFAULT_RL_POLICY_PATH,
        *,
        decision_interval_s: int | None = None,
    ) -> None:
        super().__init__(session)
        self._policy_path = Path(policy_path)
        self._agent, self._state_encoder, self._policy_metadata = load_agent_and_encoder(
            self._policy_path
        )

        resolved_interval = (
            decision_interval_s
            if decision_interval_s is not None
            else int(self._policy_metadata.get("decision_interval_s", RL_DECISION_INTERVAL_S))
        )
        if resolved_interval < 1:
            raise ValueError("decision_interval_s must be >= 1")
        self.decision_interval_s = resolved_interval
        self._steps_since_decision = resolved_interval - 1
        self.decisions_made = 0

    @classmethod
    def from_policy_file(
        cls,
        session: SumoSession,
        path: str | Path,
        *,
        decision_interval_s: int | None = None,
    ) -> RLController:
        """Instantiate an ``RLController`` from a saved RL policy JSON file."""
        return cls(session, policy_path=path, decision_interval_s=decision_interval_s)

    @property
    def policy_path(self) -> Path:
        return self._policy_path

    @property
    def agent(self) -> QLearningAgent:
        return self._agent

    @property
    def state_encoder(self) -> StateEncoder:
        return self._state_encoder

    @property
    def policy_metadata(self) -> dict[str, Any]:
        return dict(self._policy_metadata)

    def describe(self) -> dict[str, Any]:
        return {
            "source": "q_learning",
            "policy_path": str(self._policy_path),
            "num_states": self._agent.num_states,
            "decision_interval_s": self.decision_interval_s,
            "scenario": self._policy_metadata.get("scenario"),
            "episodes": self._policy_metadata.get("episodes"),
            "best_reward": self._policy_metadata.get("best_reward"),
        }

    def select_action(self, snapshot: TrafficSnapshot | None) -> int:
        """Choose a deterministic greedy action from the frozen Q-table."""
        if snapshot is None or not snapshot.signal.is_green:
            self._steps_since_decision += 1
            return ACTION_KEEP

        self._steps_since_decision += 1
        if self._steps_since_decision < self.decision_interval_s:
            return ACTION_KEEP

        state = self._state_encoder.encode_snapshot(snapshot)
        allowed = legal_actions(snapshot.signal.phase_index, snapshot.signal.phase_elapsed)
        action = self._agent.select_action(state, explore=False, allowed_actions=allowed)
        self._steps_since_decision = 0
        self.decisions_made += 1
        return action
