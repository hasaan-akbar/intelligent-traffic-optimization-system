"""Unit tests for the Phase 2 Computer Vision pipeline (no weight downloads required)."""

from __future__ import annotations

import importlib.util
from pathlib import Path
from types import SimpleNamespace

import cv2
import numpy as np
import pytest

from traffic_ml.video_analysis.density_estimator import (
    DensityLevel,
    TrafficDensityEstimator,
)
from traffic_ml.video_analysis.frame_extractor import extract_frames
from traffic_ml.video_analysis.vehicle_counter import (
    CountingLine,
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
from traffic_ml.video_analysis.video_loader import VideoLoader, validate_video_path
from traffic_ml.video_analysis.visualization import AnnotatedVideoWriter, annotate_frame


def _make_synthetic_video(
    path: Path, *, num_frames: int = 10, width: int = 160, height: int = 120, fps: float = 10.0
) -> Path:
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(str(path), fourcc, fps, (width, height))
    assert writer.isOpened(), "OpenCV VideoWriter failed to open for synthetic test video"
    for i in range(num_frames):
        frame = np.full((height, width, 3), fill_value=(i * 20) % 255, dtype=np.uint8)
        writer.write(frame)
    writer.release()
    return path


class _FakeBoxes:
    def __init__(self, xyxy, conf, cls) -> None:
        self.xyxy = np.asarray(xyxy, dtype=np.float32)
        self.conf = np.asarray(conf, dtype=np.float32)
        self.cls = np.asarray(cls, dtype=np.float32)

    def __len__(self) -> int:
        return len(self.xyxy)


class _FakeYOLO:
    """Deterministic mock of Ultralytics YOLO for fast unit testing."""

    def __init__(self, responses: list[list[SimpleNamespace]]) -> None:
        self._responses = responses
        self.calls = 0

    def predict(self, **kwargs):
        idx = min(self.calls, len(self._responses) - 1)
        self.calls += 1
        return self._responses[idx]


# --------------------------------------------------------------------------- #
# VideoLoader & FrameExtractor
# --------------------------------------------------------------------------- #
def test_validate_video_path_errors(tmp_path: Path) -> None:
    with pytest.raises(FileNotFoundError):
        validate_video_path(tmp_path / "does_not_exist.mp4")

    with pytest.raises(ValueError, match="not a file"):
        validate_video_path(tmp_path)

    txt = tmp_path / "not_a_video.txt"
    txt.write_text("hello", encoding="utf-8")
    with pytest.raises(ValueError, match="Unsupported video format"):
        validate_video_path(txt)


def test_video_loader_metadata_and_corrupted_file(tmp_path: Path) -> None:
    clip = _make_synthetic_video(tmp_path / "sample.mp4", num_frames=8, width=160, height=120)
    with VideoLoader(clip) as loader:
        meta = loader.metadata
        assert meta.width == 160
        assert meta.height == 120
        assert meta.fps == pytest.approx(10.0)
        assert meta.frame_count == 8
        assert meta.duration_s == pytest.approx(0.8)
        assert loader.is_open
    assert not loader.is_open

    corrupt = tmp_path / "corrupt.mp4"
    corrupt.write_bytes(b"not a real mp4 stream")
    with pytest.raises(ValueError, match="Could not open video"):
        with VideoLoader(corrupt):
            pass


def test_frame_extractor_skip_and_max_frames(tmp_path: Path) -> None:
    clip = _make_synthetic_video(tmp_path / "sample.mp4", num_frames=10, fps=10.0)
    with VideoLoader(clip) as loader:
        frames = list(extract_frames(loader, frame_skip=2, max_frames=3))
    assert [f.frame_index for f in frames] == [0, 2, 4]
    assert [round(f.timestamp_s, 2) for f in frames] == [0.0, 0.2, 0.4]

    with VideoLoader(clip) as loader:
        with pytest.raises(ValueError, match="frame_skip"):
            list(extract_frames(loader, frame_skip=0))
        with pytest.raises(ValueError, match="max_frames"):
            list(extract_frames(loader, max_frames=0))


# --------------------------------------------------------------------------- #
# VehicleDetector
# --------------------------------------------------------------------------- #
def test_vehicle_detector_filters_classes_and_confidence() -> None:
    fake_boxes = _FakeBoxes(
        xyxy=[
            [10, 10, 50, 50],  # car (cls 2) - keep
            [60, 10, 90, 60],  # person (cls 0) - filter out
            [20, 40, 80, 90],  # bus (cls 5) - keep
            [5, 5, 25, 25],  # truck (cls 7) below conf - filter out
        ],
        conf=[0.85, 0.95, 0.60, 0.15],
        cls=[2, 0, 5, 7],
    )
    fake_model = _FakeYOLO([[SimpleNamespace(boxes=fake_boxes)]])
    detector = VehicleDetector(confidence=0.30, img_size=320, device="cpu", model=fake_model)

    frame = np.zeros((120, 160, 3), dtype=np.uint8)
    dets = detector.detect(frame)

    assert len(dets) == 2
    assert [d.class_name for d in dets] == ["car", "bus"]
    assert dets[0].confidence == pytest.approx(0.85)
    assert dets[0].bbox == (10.0, 10.0, 50.0, 50.0)
    assert fake_model.calls == 1


def test_vehicle_detector_handles_empty_detections() -> None:
    fake_model = _FakeYOLO(
        [
            [],
            [SimpleNamespace(boxes=None)],
            [SimpleNamespace(boxes=_FakeBoxes(np.empty((0, 4)), [], []))],
        ]
    )
    detector = VehicleDetector(device="cpu", model=fake_model)
    frame = np.zeros((120, 160, 3), dtype=np.uint8)

    assert detector.detect(frame) == []
    assert detector.detect(frame) == []
    assert detector.detect(frame) == []
    assert detector.detect(np.empty((0, 0, 3), dtype=np.uint8)) == []


def test_vehicle_detector_validation_and_resolvers(tmp_path: Path) -> None:
    with pytest.raises(ValueError, match="confidence"):
        VehicleDetector(confidence=0.0, model=_FakeYOLO([[]]))
    with pytest.raises(ValueError, match="img_size"):
        VehicleDetector(img_size=16, model=_FakeYOLO([[]]))

    assert resolve_device("cpu") == "cpu"
    assert resolve_device("auto") in {"cpu", "cuda"}

    local_weights = tmp_path / "custom.pt"
    local_weights.write_bytes(b"stub")
    assert resolve_model_path(local_weights) == str(local_weights)


# --------------------------------------------------------------------------- #
# IoUTracker
# --------------------------------------------------------------------------- #
def test_iou_tracker_persists_ids_handles_misses_and_empty_frames() -> None:
    assert compute_iou((0, 0, 10, 10), (0, 0, 10, 10)) == pytest.approx(1.0)
    assert compute_iou((0, 0, 10, 10), (20, 20, 30, 30)) == 0.0

    tracker = IoUTracker(iou_threshold=0.3, max_missed_frames=2)

    # Frame 0: one car appears.
    d0 = [Detection((10, 10, 50, 50), 0.9, 2, "car")]
    t0 = tracker.update(d0)
    assert [d.track_id for d in t0] == [1]

    # Frame 1: same car moves slightly (high IoU) -> keeps ID 1.
    d1 = [Detection((14, 12, 54, 52), 0.88, 2, "car")]
    t1 = tracker.update(d1)
    assert [d.track_id for d in t1] == [1]

    # Frame 2: temporary occlusion (empty frame) -> track stays alive.
    assert tracker.update([]) == []
    assert tracker.active_track_count == 1

    # Frame 3: car reappears near same location -> still ID 1, no duplicate!
    d3 = [Detection((16, 14, 56, 54), 0.87, 2, "car")]
    t3 = tracker.update(d3)
    assert [d.track_id for d in t3] == [1]

    # Frames 4..6: missing for > max_missed_frames -> expired; next detection gets ID 2.
    tracker.update([])
    tracker.update([])
    tracker.update([])
    assert tracker.active_track_count == 0
    t_new = tracker.update([Detection((16, 14, 56, 54), 0.9, 2, "car")])
    assert [d.track_id for d in t_new] == [2]


# --------------------------------------------------------------------------- #
# VehicleCounter
# --------------------------------------------------------------------------- #
def test_vehicle_counter_distinguishes_untracked_vs_tracked_and_line_crossing() -> None:
    # Untracked detections must NOT report unique tracked vehicles.
    untracked_counter = VehicleCounter()
    s0 = untracked_counter.update(0, [Detection((0, 0, 10, 10), 0.9, 2, "car")])
    assert s0.per_frame_count == 1
    assert s0.cumulative_unique_count is None
    assert untracked_counter.summary()["tracking_available"] is False
    assert untracked_counter.summary()["unique_tracked_vehicles"] is None

    # Tracked detections + horizontal line at y=50.
    line = parse_counting_line("0,50,100,50")
    assert line == CountingLine(start=(0.0, 50.0), end=(100.0, 50.0))

    counter = VehicleCounter(counting_line=line)
    # Track 1 starts above y=50 (center y=30), crosses to y=70, then moves to y=90.
    counter.update(0, [Detection((40, 20, 60, 40), 0.9, 2, "car", track_id=1)])
    counter.update(1, [Detection((40, 60, 60, 80), 0.9, 2, "car", track_id=1)])
    s2 = counter.update(
        2,
        [
            Detection((40, 80, 60, 100), 0.9, 2, "car", track_id=1),
            Detection((10, 10, 30, 30), 0.8, 7, "truck", track_id=2),
        ],
    )
    assert s2.per_frame_count == 2
    assert s2.cumulative_unique_count == 2
    assert s2.line_crossing_count == 1  # track 1 crossed once; track 2 did not cross

    summary = counter.summary()
    assert summary["unique_tracked_vehicles"] == 2
    assert summary["unique_vehicles_by_class"] == {"car": 1, "truck": 1}
    assert summary["line_crossing_count"] == 1

    with pytest.raises(ValueError):
        parse_counting_line("1,2,3")
    with pytest.raises(ValueError):
        parse_counting_line("10,10,10,10")


# --------------------------------------------------------------------------- #
# TrafficDensityEstimator
# --------------------------------------------------------------------------- #
def test_density_estimator_thresholds_and_validation() -> None:
    est = TrafficDensityEstimator(low_max=5, medium_max=15)
    assert est.estimate_frame(0).level == DensityLevel.LOW
    assert est.estimate_frame(5).level == DensityLevel.LOW
    assert est.estimate_frame(6).level == DensityLevel.MEDIUM
    assert est.estimate_frame(15).level == DensityLevel.MEDIUM
    assert est.estimate_frame(16).level == DensityLevel.HIGH

    overall = est.estimate_series([4, 6, 8])  # mean = 6.0 -> MEDIUM
    assert overall.level == DensityLevel.MEDIUM
    assert overall.vehicle_count == pytest.approx(6.0)
    assert est.estimate_series([]).level == DensityLevel.LOW

    with pytest.raises(ValueError):
        TrafficDensityEstimator(low_max=-1, medium_max=5)
    with pytest.raises(ValueError):
        TrafficDensityEstimator(low_max=10, medium_max=10)
    with pytest.raises(ValueError):
        est.estimate_frame(-1)


# --------------------------------------------------------------------------- #
# Visualization & End-to-End Pipeline / CLI (mocked detector)
# --------------------------------------------------------------------------- #
def test_visualization_and_writer_protect_source_video(tmp_path: Path) -> None:
    src = _make_synthetic_video(tmp_path / "src.mp4", num_frames=3)
    with pytest.raises(ValueError, match="must not overwrite"):
        AnnotatedVideoWriter(src, fps=10.0, width=160, height=120, source_path=src)

    out_path = tmp_path / "annotated.mp4"
    frame = np.zeros((120, 160, 3), dtype=np.uint8)
    det = [Detection((20, 20, 80, 70), 0.92, 2, "car", track_id=1)]
    annotated = annotate_frame(
        frame,
        det,
        frame_count=1,
        density_level=DensityLevel.LOW,
        frame_index=0,
        timestamp_s=0.0,
        unique_count=1,
        counting_line=CountingLine((0, 60), (160, 60)),
        line_crossings=0,
        copy=True,
    )
    assert annotated.shape == frame.shape
    assert np.any(annotated != frame)

    with AnnotatedVideoWriter(out_path, fps=10.0, width=160, height=120, source_path=src) as writer:
        writer.write(annotated)
        assert writer.frames_written == 1
    assert out_path.is_file() and out_path.stat().st_size > 0


def test_analyze_video_cli_and_pipeline_end_to_end(tmp_path: Path) -> None:
    script_path = Path(__file__).resolve().parents[1] / "scripts" / "analyze_video.py"
    spec = importlib.util.spec_from_file_location("analyze_video", script_path)
    assert spec is not None and spec.loader is not None
    cli = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(cli)

    # Missing video returns non-zero exit code cleanly.
    assert cli.main(["--video", str(tmp_path / "missing.mp4")]) == 2

    src = _make_synthetic_video(tmp_path / "clip.mp4", num_frames=4, width=160, height=120)
    fake_boxes = _FakeBoxes(xyxy=[[20, 20, 60, 60]], conf=[0.9], cls=[2])
    detector = VehicleDetector(device="cpu", model=_FakeYOLO([[SimpleNamespace(boxes=fake_boxes)]]))

    out_mp4 = tmp_path / "out" / "clip_annotated.mp4"
    report = cli.analyze_video_file(
        video_path=src,
        frame_skip=1,
        max_frames=3,
        output_path=out_mp4,
        detector=detector,
    )
    assert out_mp4.is_file() and out_mp4.stat().st_size > 0
    assert Path(report["outputs"]["summary_json"]).is_file()
    assert report["counts"]["frames_processed"] == 3
    assert report["counts"]["unique_tracked_vehicles"] == 1
    assert report["density"]["level"] == "LOW"
