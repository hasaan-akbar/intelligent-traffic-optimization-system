"""Explainable rule-based traffic density estimation (LOW / MEDIUM / HIGH).

This module is intentionally decoupled from YOLO inference and OpenCV so it
can be configured, audited, and unit-tested purely on numeric vehicle counts.
"""

from __future__ import annotations

import statistics
from collections.abc import Sequence
from dataclasses import dataclass
from enum import StrEnum
from typing import Any

from traffic_ml.config import DENSITY_LOW_MAX, DENSITY_MEDIUM_MAX


class DensityLevel(StrEnum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"


@dataclass(frozen=True)
class DensityEstimate:
    """Result of estimating traffic density from observed vehicle counts."""

    level: DensityLevel
    vehicle_count: float
    low_max: int
    medium_max: int
    method: str = "frame_vehicle_count_thresholds"

    def to_dict(self) -> dict[str, Any]:
        return {
            "level": self.level.value,
            "vehicle_count": round(self.vehicle_count, 3),
            "thresholds": {"low_max": self.low_max, "medium_max": self.medium_max},
            "method": self.method,
        }


class TrafficDensityEstimator:
    """Classify traffic density into LOW / MEDIUM / HIGH from vehicle counts.

    Classification rule (configurable thresholds):
    * ``count <= low_max`` -> ``LOW``
    * ``low_max < count <= medium_max`` -> ``MEDIUM``
    * ``count > medium_max`` -> ``HIGH``

    Note: This is a visual count-based proxy for relative congestion within the
    camera field of view and should not be interpreted as calibrated highway
    traffic flow (veh/hr/lane) without camera-specific ROI calibration.
    """

    def __init__(
        self,
        *,
        low_max: int = DENSITY_LOW_MAX,
        medium_max: int = DENSITY_MEDIUM_MAX,
    ) -> None:
        if low_max < 0:
            raise ValueError("low_max must be >= 0")
        if medium_max <= low_max:
            raise ValueError("medium_max must be > low_max")
        self.low_max = int(low_max)
        self.medium_max = int(medium_max)

    def estimate_frame(self, vehicle_count: float) -> DensityEstimate:
        """Estimate density for a single frame count."""
        if vehicle_count < 0:
            raise ValueError("vehicle_count must be >= 0")
        level = self._classify(vehicle_count)
        return DensityEstimate(
            level=level,
            vehicle_count=float(vehicle_count),
            low_max=self.low_max,
            medium_max=self.medium_max,
        )

    def estimate_series(self, counts: Sequence[float]) -> DensityEstimate:
        """Estimate overall video density using the mean per-frame vehicle count."""
        if any(c < 0 for c in counts):
            raise ValueError("All vehicle counts must be >= 0")
        mean_count = statistics.fmean(counts) if counts else 0.0
        return DensityEstimate(
            level=self._classify(mean_count),
            vehicle_count=mean_count,
            low_max=self.low_max,
            medium_max=self.medium_max,
            method="mean_frame_vehicle_count_thresholds",
        )

    def _classify(self, count: float) -> DensityLevel:
        if count <= self.low_max:
            return DensityLevel.LOW
        if count <= self.medium_max:
            return DensityLevel.MEDIUM
        return DensityLevel.HIGH
