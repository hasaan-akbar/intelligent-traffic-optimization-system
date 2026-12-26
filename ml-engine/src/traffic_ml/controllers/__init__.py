"""Traffic signal controllers for ``traffic_ml``."""

from __future__ import annotations

from typing import Any

from traffic_ml.controllers.base_controller import (
    ACTION_KEEP,
    ACTION_SWITCH,
    BaseController,
    SumoSession,
    SumoSessionError,
)
from traffic_ml.controllers.fixed_time_controller import FixedTimeController
from traffic_ml.controllers.ga_controller import GAController, load_ga_plan

__all__ = [
    "ACTION_KEEP",
    "ACTION_SWITCH",
    "BaseController",
    "DEFAULT_RL_POLICY_PATH",
    "FixedTimeController",
    "GAController",
    "RLController",
    "SumoSession",
    "SumoSessionError",
    "load_ga_plan",
]


def __getattr__(name: str) -> Any:
    # Lazy import avoids a circular dependency when reinforcement_learning
    # imports ACTION_KEEP/ACTION_SWITCH from controllers.base_controller.
    if name in ("RLController", "DEFAULT_RL_POLICY_PATH"):
        from traffic_ml.controllers import rl_controller

        return getattr(rl_controller, name)
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")
