"""Per-frame, unique-tracked, and line-crossing vehicle counting."""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from typing import Any

from traffic_ml.video_analysis.vehicle_detector import Detection


@dataclass(frozen=True)
class CountingLine:
    """A 2D line segment in pixel coordinates used for line-crossing counts."""

    start: tuple[float, float]
    end: tuple[float, float]


def parse_counting_line(spec: str) -> CountingLine:
    """Parse a ``'x1,y1,x2,y2'`` CLI specification into a :class:`CountingLine`."""
    parts = [p.strip() for p in spec.split(",")]
    if len(parts) != 4:
        raise ValueError(f"Counting line must be 'x1,y1,x2,y2', got {spec!r}")
    try:
        x1, y1, x2, y2 = (float(p) for p in parts)
    except ValueError as exc:
        raise ValueError(f"Counting line coordinates must be numeric: {spec!r}") from exc
    if (x1, y1) == (x2, y2):
        raise ValueError("Counting line start and end points must be distinct.")
    return CountingLine(start=(x1, y1), end=(x2, y2))


@dataclass(frozen=True)
class FrameCountSummary:
    """Counting output for a single processed frame."""

    frame_index: int
    per_frame_count: int
    per_class_counts: dict[str, int]
    cumulative_unique_count: int | None  # None when no tracked IDs exist
    line_crossing_count: int


def _ccw(
    a: tuple[float, float], b: tuple[float, float], c: tuple[float, float]
) -> float:
    return (c[1] - a[1]) * (b[0] - a[0]) - (b[1] - a[1]) * (c[0] - a[0])


def _segments_intersect(
    p1: tuple[float, float],
    p2: tuple[float, float],
    q1: tuple[float, float],
    q2: tuple[float, float],
) -> bool:
    """Return True if closed line segments ``p1-p2`` and ``q1-q2`` intersect."""
    d1 = _ccw(p1, p2, q1)
    d2 = _ccw(p1, p2, q2)
    d3 = _ccw(q1, q2, p1)
    d4 = _ccw(q1, q2, p2)
    if ((d1 > 0 and d2 < 0) or (d1 < 0 and d2 > 0)) and (
        (d3 > 0 and d4 < 0) or (d3 < 0 and d4 > 0)
    ):
        return True
    return False


class VehicleCounter:
    """Accumulates per-frame detections, unique tracked IDs, and line crossings.

    Unique vehicle counting is strictly gated on detections carrying a non-None
    ``track_id`` so untracked per-frame detections are never misreported as
    unique vehicles.
    """

    def __init__(self, counting_line: CountingLine | None = None) -> None:
        self.counting_line = counting_line
        self._frames_processed = 0
        self._per_frame_counts: list[int] = []
        self._total_detections_by_class: Counter[str] = Counter()
        self._unique_track_classes: dict[int, str] = {}
        self._last_centroids: dict[int, tuple[float, float]] = {}
        self._crossed_track_ids: set[int] = set()
        self._saw_track_id = False

    def update(self, frame_index: int, detections: list[Detection]) -> FrameCountSummary:
        """Record detections for one frame and return the frame count summary."""
        self._frames_processed += 1
        frame_class_counts: Counter[str] = Counter()

        for det in detections:
            frame_class_counts[det.class_name] += 1
            self._total_detections_by_class[det.class_name] += 1

            if det.track_id is not None:
                self._saw_track_id = True
                if det.track_id not in self._unique_track_classes:
                    self._unique_track_classes[det.track_id] = det.class_name

                centroid = det.center
                prev = self._last_centroids.get(det.track_id)
                if (
                    self.counting_line is not None
                    and prev is not None
                    and det.track_id not in self._crossed_track_ids
                    and _segments_intersect(
                        prev, centroid, self.counting_line.start, self.counting_line.end
                    )
                ):
                    self._crossed_track_ids.add(det.track_id)
                self._last_centroids[det.track_id] = centroid

        per_frame_count = len(detections)
        self._per_frame_counts.append(per_frame_count)

        return FrameCountSummary(
            frame_index=frame_index,
            per_frame_count=per_frame_count,
            per_class_counts=dict(sorted(frame_class_counts.items())),
            cumulative_unique_count=(
                len(self._unique_track_classes) if self._saw_track_id else None
            ),
            line_crossing_count=len(self._crossed_track_ids),
        )

    def summary(self) -> dict[str, Any]:
        """Return aggregate counting statistics across all processed frames."""
        n = self._frames_processed
        avg_per_frame = sum(self._per_frame_counts) / n if n else 0.0
        max_per_frame = max(self._per_frame_counts) if n else 0
        min_per_frame = min(self._per_frame_counts) if n else 0

        unique_by_class: dict[str, int] | None = None
        if self._saw_track_id:
            unique_by_class = dict(sorted(Counter(self._unique_track_classes.values()).items()))

        return {
            "frames_processed": n,
            "avg_vehicles_per_frame": round(avg_per_frame, 3),
            "min_vehicles_per_frame": min_per_frame,
            "max_vehicles_per_frame": max_per_frame,
            "total_frame_detections": sum(self._per_frame_counts),
            "detections_by_class": dict(sorted(self._total_detections_by_class.items())),
            "tracking_available": self._saw_track_id,
            "unique_tracked_vehicles": (
                len(self._unique_track_classes) if self._saw_track_id else None
            ),
            "unique_vehicles_by_class": unique_by_class,
            "line_crossing_enabled": self.counting_line is not None,
            "line_crossing_count": len(self._crossed_track_ids),
        }
