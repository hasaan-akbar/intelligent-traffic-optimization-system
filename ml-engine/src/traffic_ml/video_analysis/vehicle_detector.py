"""YOLO-based vehicle detection for traffic video frames."""

from __future__ import annotations

import logging
import os
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np

from traffic_ml.config import (
    DEFAULT_CV_CONFIDENCE,
    DEFAULT_CV_IMG_SIZE,
    DEFAULT_YOLO_MODEL,
    DETECTOR_MODELS_DIR,
    YOLO_VEHICLE_CLASSES,
)

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class Detection:
    """One detected (and optionally tracked) vehicle in a video frame."""

    bbox: tuple[float, float, float, float]  # (x1, y1, x2, y2) in pixels
    confidence: float
    class_id: int
    class_name: str
    track_id: int | None = None

    @property
    def center(self) -> tuple[float, float]:
        x1, y1, x2, y2 = self.bbox
        return ((x1 + x2) / 2.0, (y1 + y2) / 2.0)

    def with_track_id(self, track_id: int) -> Detection:
        return Detection(
            bbox=self.bbox,
            confidence=self.confidence,
            class_id=self.class_id,
            class_name=self.class_name,
            track_id=track_id,
        )

    def to_dict(self) -> dict[str, Any]:
        return {
            "bbox": [round(v, 2) for v in self.bbox],
            "confidence": round(self.confidence, 4),
            "class_id": self.class_id,
            "class_name": self.class_name,
            "track_id": self.track_id,
        }


def resolve_device(device: str = "auto") -> str:
    """Resolve inference device (``'cuda'`` if available under ``'auto'``, else ``'cpu'``)."""
    normalized = device.strip().lower()
    if normalized != "auto":
        return normalized
    try:
        import torch

        return "cuda" if torch.cuda.is_available() else "cpu"
    except Exception:
        return "cpu"


def resolve_model_path(model_name_or_path: str | Path) -> str:
    """Resolve YOLO weights path, preferring explicit paths and ``DETECTOR_MODELS_DIR``."""
    candidate = Path(model_name_or_path)
    if candidate.is_file():
        return str(candidate)
    in_artifacts = DETECTOR_MODELS_DIR / candidate.name
    if in_artifacts.is_file():
        return str(in_artifacts)
    return str(model_name_or_path)


class VehicleDetector:
    """Pretrained Ultralytics YOLO wrapper that filters for road-vehicle classes.

    Model initialization is performed once in ``__init__`` and kept strictly
    separate from per-frame inference in :meth:`detect`. A pre-built or mocked
    ``model`` can be injected for unit testing without downloading weights.
    """

    def __init__(
        self,
        model_path: str | Path = DEFAULT_YOLO_MODEL,
        *,
        confidence: float = DEFAULT_CV_CONFIDENCE,
        img_size: int = DEFAULT_CV_IMG_SIZE,
        device: str = "auto",
        vehicle_classes: Mapping[int, str] | None = None,
        model: Any | None = None,
    ) -> None:
        if not 0.0 < confidence <= 1.0:
            raise ValueError("confidence must be in (0.0, 1.0]")
        if img_size < 32:
            raise ValueError("img_size must be >= 32")

        self.confidence = float(confidence)
        self.img_size = int(img_size)
        self.device = resolve_device(device)
        self.vehicle_classes: dict[int, str] = dict(
            vehicle_classes if vehicle_classes is not None else YOLO_VEHICLE_CLASSES
        )
        self.model_path = resolve_model_path(model_path)

        if model is not None:
            self._model = model
        else:
            self._model = self._load_yolo_model(self.model_path)

    @staticmethod
    def _load_yolo_model(model_path: str) -> Any:
        # Keep Ultralytics settings writable inside project artifacts if unset.
        config_dir = DETECTOR_MODELS_DIR / ".ultralytics"
        config_dir.mkdir(parents=True, exist_ok=True)
        os.environ.setdefault("YOLO_CONFIG_DIR", str(config_dir))

        from ultralytics import YOLO

        logger.info("Loading YOLO model from %s", model_path)
        return YOLO(model_path)

    def detect(self, frame: np.ndarray) -> list[Detection]:
        """Run vehicle detection on one BGR frame and return filtered detections."""
        if frame is None or frame.size == 0:
            return []

        results = self._model.predict(
            source=frame,
            conf=self.confidence,
            imgsz=self.img_size,
            classes=sorted(self.vehicle_classes),
            device=self.device,
            verbose=False,
        )
        if not results:
            return []

        return self._parse_result(results[0])

    def _parse_result(self, result: Any) -> list[Detection]:
        boxes = getattr(result, "boxes", None)
        if boxes is None or len(boxes) == 0:
            return []

        xyxy = _to_numpy(boxes.xyxy)
        confs = _to_numpy(boxes.conf)
        classes = _to_numpy(boxes.cls)

        detections: list[Detection] = []
        for box, conf, cls_val in zip(xyxy, confs, classes):
            class_id = int(cls_val)
            class_name = self.vehicle_classes.get(class_id)
            if class_name is None:
                continue
            conf_f = float(conf)
            if conf_f < self.confidence:
                continue
            x1, y1, x2, y2 = (float(box[0]), float(box[1]), float(box[2]), float(box[3]))
            detections.append(
                Detection(
                    bbox=(x1, y1, x2, y2),
                    confidence=conf_f,
                    class_id=class_id,
                    class_name=class_name,
                )
            )
        return detections


def _to_numpy(value: Any) -> np.ndarray:
    if hasattr(value, "cpu"):
        value = value.cpu()
    if hasattr(value, "numpy"):
        return np.asarray(value.numpy())
    return np.asarray(value)
