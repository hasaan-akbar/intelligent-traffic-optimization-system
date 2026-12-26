"""Configurable traffic-efficiency reward function for RL."""

from __future__ import annotations

from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

from traffic_ml.config import RL_ALPHA_QUEUE, RL_BETA_WAIT

if TYPE_CHECKING:
    from traffic_ml.evaluation.metrics import TrafficSnapshot


@dataclass(frozen=True)
class RewardFunction:
    """Step reward penalizing total approach queue and average approach waiting time.

    Formula::

        reward = -(alpha * total_queue + beta * avg_waiting_time)

    Where:
    * ``total_queue`` is the total number of halting vehicles across all 4 approaches.
    * ``avg_waiting_time`` is the mean waiting time (seconds) per vehicle currently
      on the incoming approaches (``0.0`` when approaches are empty).

    Both ``alpha`` and ``beta`` must be non-negative (with at least one ``> 0``)
    so higher congestion always yields a lower (more negative) reward.
    """

    alpha: float = RL_ALPHA_QUEUE
    beta: float = RL_BETA_WAIT

    def __post_init__(self) -> None:
        if self.alpha < 0.0:
            raise ValueError("alpha must be >= 0.0")
        if self.beta < 0.0:
            raise ValueError("beta must be >= 0.0")
        if self.alpha == 0.0 and self.beta == 0.0:
            raise ValueError("At least one of alpha or beta must be > 0.0")

    def compute(self, total_queue: float, avg_waiting_time: float) -> float:
        """Compute scalar reward from non-negative queue and waiting-time metrics."""
        if total_queue < 0.0 or avg_waiting_time < 0.0:
            raise ValueError("total_queue and avg_waiting_time must be >= 0.0")
        return -(self.alpha * float(total_queue) + self.beta * float(avg_waiting_time))

    def compute_from_snapshot(self, snapshot: TrafficSnapshot | None) -> float:
        """Compute step reward from a :class:`TrafficSnapshot` (0.0 if unavailable)."""
        if snapshot is None:
            return 0.0
        total_queue = float(snapshot.total_queue_length)
        n_vehicles = snapshot.vehicles_on_approaches
        avg_wait = float(snapshot.total_waiting_time) / n_vehicles if n_vehicles > 0 else 0.0
        return self.compute(total_queue=total_queue, avg_waiting_time=avg_wait)

    def to_config(self) -> dict[str, Any]:
        return {"alpha": self.alpha, "beta": self.beta}
