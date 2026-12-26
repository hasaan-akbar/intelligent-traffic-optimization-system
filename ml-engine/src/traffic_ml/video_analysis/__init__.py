"""Computer Vision traffic video analysis package for ``traffic_ml``."""

from __future__ import annotations

from traffic_ml.video_analysis.density_estimator import (
    DensityEstimate,
    DensityLevel,
    TrafficDensityEstimator,
)
from traffic_ml.video_analysis.frame_extractor import ExtractedFrame, extract_frames
from traffic_ml.video_analysis.vehicle_counter import (
    CountingLine,
    FrameCountSummary,
    VehicleCounter,
    parse_counting_line,
)
from traffic_ml.video_analysis.vehicle_detector import (
    Detection,
    VehicleDetector,
    resolve_device,
    resolve_model_path,
)
from traffic_ml.video_analysis.vehicle_tracker import IoUTracker, compute_iou
from traffic_ml.video_analysis.video_loader import (
    SUPPORTED_VIDEO_EXTENSIONS,
    VideoLoader,
    VideoMetadata,
    validate_video_path,
)
from traffic_ml.video_analysis.visualization import AnnotatedVideoWriter, annotate_frame

__all__ = [
    "AnnotatedVideoWriter",
    "CountingLine",
    "DensityEstimate",
    "DensityLevel",
    "Detection",
    "ExtractedFrame",
    "FrameCountSummary",
    "IoUTracker",
    "SUPPORTED_VIDEO_EXTENSIONS",
    "TrafficDensityEstimator",
    "VehicleCounter",
    "VehicleDetector",
    "VideoLoader",
    "VideoMetadata",
    "annotate_frame",
    "compute_iou",
    "extract_frames",
    "parse_counting_line",
    "resolve_device",
    "resolve_model_path",
    "validate_video_path",
]
