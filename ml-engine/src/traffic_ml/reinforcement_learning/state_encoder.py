"""Deterministic discrete state encoding for tabular Q-Learning."""

from __future__ import annotations

from collections.abc import Sequence
from typing import TYPE_CHECKING, Any

from traffic_ml.config import RL_ELAPSED_BINS, RL_QUEUE_BINS

if TYPE_CHECKING:
    from traffic_ml.evaluation.metrics import TrafficSnapshot

State = tuple[int, int, int, int]  # (ns_queue_bin, ew_queue_bin, phase_index, elapsed_bin)


def _validate_thresholds(
    name: str, values: Sequence[int], *, allow_zero: bool = True
) -> tuple[int, ...]:
    if not values:
        raise ValueError(f"{name} must not be empty")
    result: list[int] = []
    for v in values:
        if isinstance(v, bool) or not isinstance(v, int):
            raise ValueError(f"{name} entries must be integers, got {v!r}")
        if v < 0 or (not allow_zero and v <= 0):
            raise ValueError(f"{name} contains invalid threshold {v}")
        result.append(v)
    if any(b <= a for a, b in zip(result, result[1:])):
        raise ValueError(f"{name} must be strictly increasing, got {result}")
    return tuple(result)


class StateEncoder:
    """Encode traffic observations into a compact, hashable 4-tuple state.

    State format: ``(ns_queue_bin, ew_queue_bin, phase_index, elapsed_bin)``.

    * ``ns_queue_bin``: discretized sum of ``north`` + ``south`` halting queues.
    * ``ew_queue_bin``: discretized sum of ``east`` + ``west`` halting queues.
    * ``phase_index``: active SUMO traffic-light phase index (``0..3``).
    * ``elapsed_bin``: discretized elapsed duration (s) in the current phase.
    """

    def __init__(
        self,
        *,
        queue_bins: Sequence[int] = RL_QUEUE_BINS,
        elapsed_bins: Sequence[int] = RL_ELAPSED_BINS,
    ) -> None:
        self.queue_bins: tuple[int, ...] = _validate_thresholds("queue_bins", queue_bins)
        self.elapsed_bins: tuple[int, ...] = _validate_thresholds(
            "elapsed_bins", elapsed_bins, allow_zero=False
        )

    def discretize_queue(self, queue_length: int | float) -> int:
        """Map a non-negative queue length into ``0 .. len(queue_bins)``."""
        if queue_length < 0:
            raise ValueError(f"queue_length must be >= 0, got {queue_length}")
        for idx, upper in enumerate(self.queue_bins):
            if queue_length <= upper:
                return idx
        return len(self.queue_bins)

    def discretize_elapsed(self, elapsed_s: float) -> int:
        """Map a non-negative elapsed phase time (s) into ``0 .. len(elapsed_bins)``."""
        if elapsed_s < 0:
            raise ValueError(f"elapsed_s must be >= 0, got {elapsed_s}")
        for idx, bound in enumerate(self.elapsed_bins):
            if elapsed_s < bound:
                return idx
        return len(self.elapsed_bins)

    def encode(
        self,
        ns_queue: int | float,
        ew_queue: int | float,
        phase_index: int,
        phase_elapsed: float,
    ) -> State:
        """Encode explicit traffic quantities into a deterministic hashable state."""
        return (
            self.discretize_queue(ns_queue),
            self.discretize_queue(ew_queue),
            int(phase_index),
            self.discretize_elapsed(phase_elapsed),
        )

    def encode_snapshot(self, snapshot: TrafficSnapshot) -> State:
        """Encode a :class:`TrafficSnapshot` from SUMO into a discrete state."""
        ns_queue = (
            snapshot.approaches["north"].queue_length + snapshot.approaches["south"].queue_length
        )
        ew_queue = (
            snapshot.approaches["east"].queue_length + snapshot.approaches["west"].queue_length
        )
        return self.encode(
            ns_queue=ns_queue,
            ew_queue=ew_queue,
            phase_index=snapshot.signal.phase_index,
            phase_elapsed=snapshot.signal.phase_elapsed,
        )

    def to_config(self) -> dict[str, list[int]]:
        return {
            "queue_bins": list(self.queue_bins),
            "elapsed_bins": list(self.elapsed_bins),
        }

    @classmethod
    def from_config(cls, data: dict[str, Any]) -> StateEncoder:
        if not isinstance(data, dict):
            raise ValueError("state_encoder config must be a dict")
        if "queue_bins" not in data or "elapsed_bins" not in data:
            raise ValueError("state_encoder config requires 'queue_bins' and 'elapsed_bins'")
        return cls(queue_bins=data["queue_bins"], elapsed_bins=data["elapsed_bins"])
