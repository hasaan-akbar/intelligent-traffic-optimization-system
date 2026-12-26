"""Bounding-box overlays, HUD telemetry, and safe annotated video writing."""

from __future__ import annotations

import logging
from pathlib import Path

import cv2
import numpy as np

from traffic_ml.utils.file_utils import ensure_parent_dir
from traffic_ml.video_analysis.density_estimator import DensityLevel
from traffic_ml.video_analysis.vehicle_counter import CountingLine
from traffic_ml.video_analysis.vehicle_detector import Detection

logger = logging.getLogger(__name__)

# BGR colors for OpenCV drawing.
_CLASS_COLORS: dict[str, tuple[int, int, int]] = {
    "car": (60, 210, 80),
    "motorcycle": (240, 180, 40),
    "bus": (40, 150, 255),
    "truck": (70, 90, 240),
}
_DEFAULT_BOX_COLOR: tuple[int, int, int] = (200, 200, 200)

_DENSITY_COLORS: dict[DensityLevel, tuple[int, int, int]] = {
    DensityLevel.LOW: (80, 210, 80),
    DensityLevel.MEDIUM: (0, 200, 255),
    DensityLevel.HIGH: (60, 60, 245),
}


def annotate_frame(
    frame: np.ndarray,
    detections: list[Detection],
    *,
    frame_count: int,
    density_level: DensityLevel,
    frame_index: int,
    timestamp_s: float | None = None,
    unique_count: int | None = None,
    line_crossings: int | None = None,
    counting_line: CountingLine | None = None,
    copy: bool = False,
) -> np.ndarray:
    """Draw detections, tracking IDs, counts, density label, and timestamp on ``frame``."""
    canvas = frame.copy() if copy else frame

    if counting_line is not None:
        p1 = (int(round(counting_line.start[0])), int(round(counting_line.start[1])))
        p2 = (int(round(counting_line.end[0])), int(round(counting_line.end[1])))
        cv2.line(canvas, p1, p2, (255, 255, 0), 2, cv2.LINE_AA)

    for det in detections:
        x1, y1, x2, y2 = (int(round(v)) for v in det.bbox)
        color = _CLASS_COLORS.get(det.class_name, _DEFAULT_BOX_COLOR)
        cv2.rectangle(canvas, (x1, y1), (x2, y2), color, 2)

        id_part = f"#{det.track_id} " if det.track_id is not None else ""
        label = f"{id_part}{det.class_name} {det.confidence:.2f}"
        (tw, th), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 1)
        label_y = max(y1 - 6, th + 4)
        cv2.rectangle(canvas, (x1, label_y - th - 4), (x1 + tw + 4, label_y + 2), color, -1)
        cv2.putText(
            canvas,
            label,
            (x1 + 2, label_y - 2),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.5,
            (15, 15, 15),
            1,
            cv2.LINE_AA,
        )

    # HUD panel in top-left corner.
    ts_str = f" | {timestamp_s:.1f}s" if timestamp_s is not None else ""
    hud_lines = [
        f"Frame: {frame_index}{ts_str}",
        f"Vehicles (frame): {frame_count}",
    ]
    if unique_count is not None:
        hud_lines.append(f"Unique tracked: {unique_count}")
    if line_crossings is not None and counting_line is not None:
        hud_lines.append(f"Line crossings: {line_crossings}")
    hud_lines.append(f"Density: {density_level.value}")

    panel_h = 16 + 24 * len(hud_lines)
    panel_w = 270
    cv2.rectangle(canvas, (10, 10), (10 + panel_w, 10 + panel_h), (20, 20, 20), -1)
    cv2.rectangle(canvas, (10, 10), (10 + panel_w, 10 + panel_h), (90, 90, 90), 1)

    for idx, line in enumerate(hud_lines):
        y = 32 + idx * 24
        text_color = (
            _DENSITY_COLORS.get(density_level, (255, 255, 255))
            if line.startswith("Density:")
            else (240, 240, 240)
        )
        cv2.putText(
            canvas,
            line,
            (20, y),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.6,
            text_color,
            2 if line.startswith("Density:") else 1,
            cv2.LINE_AA,
        )

    return canvas


class AnnotatedVideoWriter:
    """Context-managed OpenCV video writer that protects original source videos."""

    def __init__(
        self,
        output_path: str | Path,
        *,
        fps: float,
        width: int,
        height: int,
        source_path: str | Path | None = None,
        fourcc: str = "mp4v",
    ) -> None:
        target = Path(output_path)
        if source_path is not None and target.resolve() == Path(source_path).resolve():
            raise ValueError("Output video path must not overwrite the original input video.")
        if fps <= 0:
            raise ValueError("fps must be > 0")
        if width <= 0 or height <= 0:
            raise ValueError("width and height must be > 0")

        self._path = target
        self._fps = float(fps)
        self._width = int(width)
        self._height = int(height)
        self._fourcc = fourcc
        self._writer: cv2.VideoWriter | None = None
        self._frames_written = 0

    @property
    def path(self) -> Path:
        return self._path

    @property
    def frames_written(self) -> int:
        return self._frames_written

    def open(self) -> None:
        if self._writer is not None:
            return
        ensure_parent_dir(self._path)
        code = cv2.VideoWriter_fourcc(*self._fourcc)
        writer = cv2.VideoWriter(
            str(self._path), code, self._fps, (self._width, self._height)
        )
        if not writer.isOpened():
            writer.release()
            raise RuntimeError(f"Could not open VideoWriter for {self._path}")
        self._writer = writer
        logger.info("Writing annotated video to %s", self._path)

    def write(self, frame: np.ndarray) -> None:
        if self._writer is None:
            raise RuntimeError("AnnotatedVideoWriter must be opened before writing frames.")
        self._writer.write(frame)
        self._frames_written += 1

    def close(self) -> None:
        if self._writer is not None:
            self._writer.release()
            self._writer = None
            logger.info("Closed annotated video writer (%d frames written)", self._frames_written)

    def __enter__(self) -> AnnotatedVideoWriter:
        self.open()
        return self

    def __exit__(self, exc_type, exc, tb) -> None:
        self.close()
