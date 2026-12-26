"""Multi-object vehicle tracking across video frames via IoU + Hungarian assignment."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from scipy.optimize import linear_sum_assignment

from traffic_ml.video_analysis.vehicle_detector import Detection


def compute_iou(
    box_a: tuple[float, float, float, float],
    box_b: tuple[float, float, float, float],
) -> float:
    """Compute Intersection-over-Union (IoU) for two ``(x1, y1, x2, y2)`` boxes."""
    ax1, ay1, ax2, ay2 = box_a
    bx1, by1, bx2, by2 = box_b

    ix1 = max(ax1, bx1)
    iy1 = max(ay1, by1)
    ix2 = min(ax2, bx2)
    iy2 = min(ay2, by2)

    inter_w = max(0.0, ix2 - ix1)
    inter_h = max(0.0, iy2 - iy1)
    inter_area = inter_w * inter_h
    if inter_area <= 0.0:
        return 0.0

    area_a = max(0.0, ax2 - ax1) * max(0.0, ay2 - ay1)
    area_b = max(0.0, bx2 - bx1) * max(0.0, by2 - by1)
    union = area_a + area_b - inter_area
    if union <= 0.0:
        return 0.0
    return inter_area / union


@dataclass
class _TrackState:
    track_id: int
    bbox: tuple[float, float, float, float]
    missed_frames: int = 0


class IoUTracker:
    """Lightweight, deterministic multi-object tracker using IoU + Hungarian matching.

    Maintains stable vehicle IDs across consecutive frames, tolerates up to
    ``max_missed_frames`` consecutive occlusions/misses without creating
    duplicate IDs, and requires no external ``lap`` binary dependency.
    """

    def __init__(
        self,
        *,
        iou_threshold: float = 0.3,
        max_missed_frames: int = 10,
    ) -> None:
        if not 0.0 < iou_threshold <= 1.0:
            raise ValueError("iou_threshold must be in (0.0, 1.0]")
        if max_missed_frames < 0:
            raise ValueError("max_missed_frames must be >= 0")

        self.iou_threshold = float(iou_threshold)
        self.max_missed_frames = int(max_missed_frames)
        self._next_id = 1
        self._tracks: dict[int, _TrackState] = {}

    @property
    def active_track_count(self) -> int:
        return len(self._tracks)

    def reset(self) -> None:
        """Clear all active tracks and reset ID numbering."""
        self._next_id = 1
        self._tracks.clear()

    def update(self, detections: list[Detection]) -> list[Detection]:
        """Associate ``detections`` with existing tracks and return tracked detections."""
        if not detections:
            self._age_all_tracks()
            return []

        if not self._tracks:
            return [self._create_track(det) for det in detections]

        track_ids = list(self._tracks)
        iou_matrix = np.zeros((len(track_ids), len(detections)), dtype=np.float64)
        for t_idx, tid in enumerate(track_ids):
            t_bbox = self._tracks[tid].bbox
            for d_idx, det in enumerate(detections):
                iou_matrix[t_idx, d_idx] = compute_iou(t_bbox, det.bbox)

        row_ind, col_ind = linear_sum_assignment(-iou_matrix)

        matched_tracks: set[int] = set()
        matched_dets: set[int] = set()
        tracked: list[Detection | None] = [None] * len(detections)

        for r, c in zip(row_ind, col_ind):
            if iou_matrix[r, c] >= self.iou_threshold:
                tid = track_ids[r]
                det = detections[c]
                self._tracks[tid].bbox = det.bbox
                self._tracks[tid].missed_frames = 0
                matched_tracks.add(tid)
                matched_dets.add(c)
                tracked[c] = det.with_track_id(tid)

        # Age unmatched tracks and prune expired ones.
        expired: list[int] = []
        for tid in track_ids:
            if tid not in matched_tracks:
                self._tracks[tid].missed_frames += 1
                if self._tracks[tid].missed_frames > self.max_missed_frames:
                    expired.append(tid)
        for tid in expired:
            del self._tracks[tid]

        # Spawn new tracks for unmatched detections.
        for d_idx, det in enumerate(detections):
            if d_idx not in matched_dets:
                tracked[d_idx] = self._create_track(det)

        return [d for d in tracked if d is not None]

    def _create_track(self, detection: Detection) -> Detection:
        tid = self._next_id
        self._next_id += 1
        self._tracks[tid] = _TrackState(track_id=tid, bbox=detection.bbox, missed_frames=0)
        return detection.with_track_id(tid)

    def _age_all_tracks(self) -> None:
        expired = []
        for tid, state in self._tracks.items():
            state.missed_frames += 1
            if state.missed_frames > self.max_missed_frames:
                expired.append(tid)
        for tid in expired:
            del self._tracks[tid]
