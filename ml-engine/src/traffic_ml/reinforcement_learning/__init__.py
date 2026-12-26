"""Tabular Q-Learning reinforcement learning package for ``traffic_ml``."""

from __future__ import annotations

from traffic_ml.reinforcement_learning.action_space import (
    ACTION_KEEP,
    ACTION_NAMES,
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
    ALGORITHM_NAME,
    POLICY_SCHEMA_VERSION,
    SavedPolicy,
    decode_state_key,
    encode_state_key,
    load_agent_and_encoder,
    load_policy,
    save_policy,
)
from traffic_ml.reinforcement_learning.q_learning_agent import QLearningAgent, QLearningConfig
from traffic_ml.reinforcement_learning.reward_function import RewardFunction
from traffic_ml.reinforcement_learning.state_encoder import State, StateEncoder
from traffic_ml.reinforcement_learning.training import (
    EpisodeRecord,
    RLEpisodeOutcome,
    TrainingResult,
    run_rl_episode,
    train_q_learning,
)

__all__ = [
    "ACTIONS",
    "ACTION_KEEP",
    "ACTION_NAMES",
    "ACTION_SWITCH",
    "ALGORITHM_NAME",
    "EpisodeRecord",
    "POLICY_SCHEMA_VERSION",
    "QLearningAgent",
    "QLearningConfig",
    "RLEpisodeOutcome",
    "RewardFunction",
    "SavedPolicy",
    "State",
    "StateEncoder",
    "TrainingResult",
    "decode_state_key",
    "encode_state_key",
    "evaluate_policy",
    "legal_actions",
    "load_agent_and_encoder",
    "load_policy",
    "run_rl_episode",
    "save_policy",
    "summarize_rl_evaluation",
    "train_q_learning",
    "validate_action",
]
