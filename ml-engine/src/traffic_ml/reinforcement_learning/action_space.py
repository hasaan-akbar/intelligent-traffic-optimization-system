"""Action space definitions and safety-aware legal-action filtering for RL."""

from __future__ import annotations

from traffic_ml.config import GREEN_PHASES, MAX_GREEN_S, MIN_GREEN_S
from traffic_ml.controllers.base_controller import ACTION_KEEP, ACTION_SWITCH

ACTIONS: tuple[int, ...] = (ACTION_KEEP, ACTION_SWITCH)
ACTION_NAMES: dict[int, str] = {
    ACTION_KEEP: "KEEP",
    ACTION_SWITCH: "SWITCH",
}


def validate_action(action: int) -> int:
    """Validate that ``action`` is a legal discrete RL action."""
    if isinstance(action, bool) or action not in ACTIONS:
        raise ValueError(f"Invalid RL action {action!r}; valid actions: {ACTIONS}")
    return int(action)


def legal_actions(phase_index: int, phase_elapsed: float) -> tuple[int, ...]:
    """Return actions permitted by signal safety rules (MIN_GREEN, MAX_GREEN, yellow).

    * During yellow clearance (non-green phase): only ``ACTION_KEEP`` is meaningful.
    * Before ``MIN_GREEN_S``: only ``ACTION_KEEP`` is legal (early switch is blocked).
    * At or above ``MAX_GREEN_S``: only ``ACTION_SWITCH`` is legal (must release green).
    * Otherwise: both ``ACTION_KEEP`` and ``ACTION_SWITCH`` are legal.
    """
    if phase_index not in GREEN_PHASES:
        return (ACTION_KEEP,)
    if phase_elapsed < MIN_GREEN_S - 1e-9:
        return (ACTION_KEEP,)
    if phase_elapsed >= MAX_GREEN_S - 1e-9:
        return (ACTION_SWITCH,)
    return ACTIONS
