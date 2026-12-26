"""Streaming frame sampling from an open :class:`VideoLoader`."""

from __future__ import annotations

from collections.abc import Iterator
from dataclasses import dataclass

import numpy as np

from traffic_ml.video_analysis.video_loader import VideoLoader


@dataclass(frozen=True)
class ExtractedFrame:
    """One sampled video frame with its original frame index and timestamp."""

    frame_index: int
    timestamp_s: float
    image: np.ndarray


def extract_frames(
    loader: VideoLoader,
    *,
    frame_skip: int = 1,
    max_frames: int | None = None,
) -> Iterator[ExtractedFrame]:
    """Yield sampled frames from ``loader`` without buffering the video in memory.

    Parameters
    ----------
    loader:
        An opened :class:`VideoLoader`.
    frame_skip:
        Keep every ``frame_skip``-th frame (``1`` keeps every frame, ``2`` keeps
        frames ``0, 2, 4, ...``). Must be ``>= 1``.
    max_frames:
        Optional upper bound on the number of yielded frames. Must be ``>= 1``
        when provided.
    """
    if frame_skip < 1:
        raise ValueError("frame_skip must be >= 1")
    if max_frames is not None and max_frames < 1:
        raise ValueError("max_frames must be >= 1 when specified")
    if not loader.is_open:
        raise RuntimeError("VideoLoader must be open before extracting frames.")

    fps = loader.metadata.fps
    frame_index = 0
    yielded = 0

    while True:
        if max_frames is not None and yielded >= max_frames:
            break
        ok, image = loader.read_frame()
        if not ok or image is None:
            break
        if frame_index % frame_skip == 0:
            timestamp_s = frame_index / fps if fps > 0 else 0.0
            yield ExtractedFrame(
                frame_index=frame_index,
                timestamp_s=timestamp_s,
                image=image,
            )
            yielded += 1
        frame_index += 1
