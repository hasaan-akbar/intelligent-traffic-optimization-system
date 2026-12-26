"""Video path validation, metadata extraction, and safe streaming capture."""

from __future__ import annotations

import logging
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import cv2
import numpy as np

logger = logging.getLogger(__name__)

SUPPORTED_VIDEO_EXTENSIONS: tuple[str, ...] = (".mp4", ".avi", ".mov", ".mkv")


@dataclass(frozen=True)
class VideoMetadata:
    """Immutable metadata extracted from a traffic video file."""

    path: Path
    fps: float
    width: int
    height: int
    frame_count: int

    @property
    def duration_s(self) -> float:
        """Estimated duration in seconds (0.0 if FPS or frame count is unknown)."""
        if self.fps <= 0 or self.frame_count <= 0:
            return 0.0
        return self.frame_count / self.fps

    def to_dict(self) -> dict[str, Any]:
        return {
            "path": str(self.path),
            "fps": round(self.fps, 3),
            "width": self.width,
            "height": self.height,
            "frame_count": self.frame_count,
            "duration_s": round(self.duration_s, 3),
        }


def validate_video_path(video_path: str | Path) -> Path:
    """Validate that ``video_path`` exists, is a file, and has a supported extension."""
    path = Path(video_path)
    if not path.exists():
        raise FileNotFoundError(f"Video file not found: {path}")
    if not path.is_file():
        raise ValueError(f"Video path is not a file: {path}")
    if path.suffix.lower() not in SUPPORTED_VIDEO_EXTENSIONS:
        raise ValueError(
            f"Unsupported video format '{path.suffix}'. "
            f"Supported extensions: {SUPPORTED_VIDEO_EXTENSIONS}"
        )
    return path


class VideoLoader:
    """Context-managed OpenCV video reader that streams frames without full buffering.

    Usage::

        with VideoLoader("clip.mp4") as loader:
            meta = loader.metadata
            ok, frame = loader.read_frame()
    """

    def __init__(self, video_path: str | Path) -> None:
        self._path = validate_video_path(video_path)
        self._capture: cv2.VideoCapture | None = None
        self._metadata: VideoMetadata | None = None

    @property
    def path(self) -> Path:
        return self._path

    @property
    def is_open(self) -> bool:
        return self._capture is not None and self._capture.isOpened()

    @property
    def metadata(self) -> VideoMetadata:
        if self._metadata is None:
            raise RuntimeError("VideoLoader must be opened before accessing metadata.")
        return self._metadata

    def open(self) -> VideoMetadata:
        """Open the video capture and validate its stream metadata."""
        if self.is_open:
            return self.metadata
        cap = cv2.VideoCapture(str(self._path))
        if not cap.isOpened():
            cap.release()
            raise ValueError(f"Could not open video file (corrupted or unsupported): {self._path}")

        fps = float(cap.get(cv2.CAP_PROP_FPS) or 0.0)
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)
        frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)

        if width <= 0 or height <= 0:
            cap.release()
            raise ValueError(
                f"Invalid video dimensions ({width}x{height}) in file: {self._path}"
            )

        self._capture = cap
        self._metadata = VideoMetadata(
            path=self._path,
            fps=fps,
            width=width,
            height=height,
            frame_count=max(0, frame_count),
        )
        logger.info(
            "Opened video %s (%dx%d @ %.2f FPS, %d frames)",
            self._path.name,
            width,
            height,
            fps,
            self._metadata.frame_count,
        )
        return self._metadata

    def read_frame(self) -> tuple[bool, np.ndarray | None]:
        """Read the next frame from the stream."""
        if not self.is_open or self._capture is None:
            raise RuntimeError("VideoLoader is not open.")
        ok, frame = self._capture.read()
        if not ok or frame is None:
            return False, None
        return True, frame

    def close(self) -> None:
        """Release the underlying OpenCV capture resource (idempotent)."""
        if self._capture is not None:
            self._capture.release()
            self._capture = None
            logger.debug("Released video capture for %s", self._path.name)

    def __enter__(self) -> VideoLoader:
        self.open()
        return self

    def __exit__(self, exc_type, exc, tb) -> None:
        self.close()
