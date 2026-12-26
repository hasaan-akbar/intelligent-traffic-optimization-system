"""JSON persistence and validation for trained tabular Q-Learning policies."""

from __future__ import annotations

import math
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from traffic_ml.reinforcement_learning.action_space import ACTIONS
from traffic_ml.reinforcement_learning.q_learning_agent import QLearningAgent, QLearningConfig
from traffic_ml.reinforcement_learning.state_encoder import State, StateEncoder
from traffic_ml.utils.file_utils import read_json, write_json

POLICY_SCHEMA_VERSION = "1.0"
ALGORITHM_NAME = "tabular_q_learning"


@dataclass(frozen=True)
class SavedPolicy:
    """Validated in-memory representation of a persisted RL policy JSON artifact."""

    schema_version: str
    algorithm: str
    q_table: dict[State, list[float]]
    state_encoder_config: dict[str, list[int]]
    agent_config: dict[str, Any]
    metadata: dict[str, Any]


def encode_state_key(state: State) -> str:
    """Serialize a 4-int state tuple into a deterministic JSON object key."""
    if len(state) != 4:
        raise ValueError(f"Expected 4-element state tuple, got {state!r}")
    return ",".join(str(int(v)) for v in state)


def decode_state_key(key: str) -> State:
    """Parse a serialized ``'ns,ew,phase,elapsed'`` key back into a 4-int state tuple."""
    parts = key.split(",")
    if len(parts) != 4:
        raise ValueError(f"Malformed state key {key!r}; expected 4 comma-separated integers")
    try:
        vals = tuple(int(p) for p in parts)
    except ValueError as exc:
        raise ValueError(f"Malformed state key {key!r}; all components must be integers") from exc
    return vals  # type: ignore[return-value]


def save_policy(
    agent: QLearningAgent,
    path: str | Path,
    *,
    state_encoder: StateEncoder,
    metadata: dict[str, Any] | None = None,
    overwrite: bool = False,
) -> Path:
    """Save a trained Q-table and metadata to JSON without silently overwriting."""
    q_serialized = {
        encode_state_key(state): [float(v) for v in vals]
        for state, vals in sorted(agent.copy_q_table().items())
    }
    agent_cfg = agent.config.to_dict()
    agent_cfg["final_epsilon"] = agent.epsilon

    payload: dict[str, Any] = {
        "schema_version": POLICY_SCHEMA_VERSION,
        "algorithm": ALGORITHM_NAME,
        "state_encoder": state_encoder.to_config(),
        "agent_config": agent_cfg,
        "metadata": dict(metadata or {}),
        "q_table": q_serialized,
    }
    return write_json(path, payload, overwrite=overwrite)


def load_policy(path: str | Path) -> SavedPolicy:
    """Load and validate a saved RL policy JSON file."""
    raw = read_json(path)
    if not isinstance(raw, dict):
        raise ValueError(f"Policy file {path} must contain a JSON object.")

    required = ("schema_version", "algorithm", "state_encoder", "agent_config", "q_table")
    for field_name in required:
        if field_name not in raw:
            raise ValueError(f"Policy file {path} is missing required field '{field_name}'.")

    if raw["schema_version"] != POLICY_SCHEMA_VERSION:
        raise ValueError(
            f"Unsupported policy schema_version {raw['schema_version']!r} "
            f"(expected {POLICY_SCHEMA_VERSION!r})."
        )
    if raw["algorithm"] != ALGORITHM_NAME:
        raise ValueError(
            f"Unsupported policy algorithm {raw['algorithm']!r} (expected {ALGORITHM_NAME!r})."
        )

    # Validate state_encoder config by attempting construction.
    StateEncoder.from_config(raw["state_encoder"])

    agent_cfg = raw["agent_config"]
    if not isinstance(agent_cfg, dict):
        raise ValueError("Policy field 'agent_config' must be a JSON object.")

    raw_q = raw["q_table"]
    if not isinstance(raw_q, dict):
        raise ValueError("Policy field 'q_table' must be a JSON object.")

    parsed_q: dict[State, list[float]] = {}
    for key, values in raw_q.items():
        if not isinstance(key, str):
            raise ValueError(f"Q-table key must be a string, got {key!r}")
        state = decode_state_key(key)
        if not isinstance(values, list) or len(values) != len(ACTIONS):
            raise ValueError(
                f"Q-table entry for {key!r} must be a list of {len(ACTIONS)} numbers."
            )
        parsed_vals: list[float] = []
        for v in values:
            if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v):
                raise ValueError(f"Invalid Q-value {v!r} for state {key!r}")
            parsed_vals.append(float(v))
        parsed_q[state] = parsed_vals

    metadata = raw.get("metadata", {})
    if not isinstance(metadata, dict):
        raise ValueError("Policy field 'metadata' must be a JSON object.")

    return SavedPolicy(
        schema_version=raw["schema_version"],
        algorithm=raw["algorithm"],
        q_table=parsed_q,
        state_encoder_config=raw["state_encoder"],
        agent_config=agent_cfg,
        metadata=metadata,
    )


def load_agent_and_encoder(
    path: str | Path,
) -> tuple[QLearningAgent, StateEncoder, dict[str, Any]]:
    """Load a saved policy and reconstruct its :class:`QLearningAgent` and :class:`StateEncoder`."""
    saved = load_policy(path)
    encoder = StateEncoder.from_config(saved.state_encoder_config)
    cfg_raw = saved.agent_config
    cfg = QLearningConfig(
        alpha=float(cfg_raw.get("alpha", 0.1)),
        gamma=float(cfg_raw.get("gamma", 0.95)),
        epsilon=float(cfg_raw.get("final_epsilon", cfg_raw.get("epsilon", 0.05))),
        epsilon_decay=float(cfg_raw.get("epsilon_decay", 0.95)),
        min_epsilon=float(cfg_raw.get("min_epsilon", 0.05)),
        seed=cfg_raw.get("seed"),
    )
    agent = QLearningAgent(cfg, q_table=saved.q_table)
    return agent, encoder, saved.metadata
