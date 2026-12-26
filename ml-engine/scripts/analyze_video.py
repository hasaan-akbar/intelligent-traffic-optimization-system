"""Analyze a traffic video: detect, track, count vehicles, estimate density, and annotate.

Example (from the project root)::

    python ml-engine/scripts/analyze_video.py --video path/to/clip.mp4 --max-frames 100
"""

from __future__ import annotations

import argparse
import logging
import sys
import time
from pathlib import Path
from typing import Any

import cv2

from traffic_ml.config import (
    DEFAULT_CV_CONFIDENCE,
    DEFAULT_CV_IMG_SIZE,
    DEFAULT_YOLO_MODEL,
    DENSITY_LOW_MAX,
    DENSITY_MEDIUM_MAX,
    VIDEO_OUTPUT_DIR,
)
from traffic_ml.utils.file_utils import write_json
from traffic_ml.utils.logging_config import configure_logging
from traffic_ml.video_analysis.density_estimator import TrafficDensityEstimator
from traffic_ml.video_analysis.frame_extractor import extract_frames
from traffic_ml.video_analysis.vehicle_counter import (
    CountingLine,
    VehicleCounter,
    parse_counting_line,
)
from traffic_ml.video_analysis.vehicle_detector import VehicleDetector
from traffic_ml.video_analysis.vehicle_tracker import IoUTracker
from traffic_ml.video_analysis.video_loader import VideoLoader, validate_video_path
from traffic_ml.video_analysis.visualization import AnnotatedVideoWriter, annotate_frame


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--video", required=True, type=Path, help="path to input traffic video")
    parser.add_argument(
        "--model",
        default=DEFAULT_YOLO_MODEL,
        help=f"YOLO model name or path to .pt weights (default: {DEFAULT_YOLO_MODEL})",
    )
    parser.add_argument(
        "--confidence",
        type=float,
        default=DEFAULT_CV_CONFIDENCE,
        help=f"minimum detection confidence in (0, 1] (default: {DEFAULT_CV_CONFIDENCE})",
    )
    parser.add_argument(
        "--img-size",
        type=int,
        default=DEFAULT_CV_IMG_SIZE,
        help=f"YOLO inference image size (default: {DEFAULT_CV_IMG_SIZE})",
    )
    parser.add_argument(
        "--frame-skip",
        type=int,
        default=1,
        help="process every N-th frame (default: 1)",
    )
    parser.add_argument(
        "--max-frames",
        type=int,
        default=None,
        help="maximum number of sampled frames to process (default: all)",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=None,
        help="path for annotated output video (default: datasets/processed/video_analysis/...)",
    )
    parser.add_argument(
        "--summary-out",
        type=Path,
        default=None,
        help="optional path for JSON analysis summary (default: next to --output)",
    )
    parser.add_argument(
        "--device",
        default="auto",
        help="inference device: 'auto', 'cpu', or 'cuda' (default: auto)",
    )
    parser.add_argument(
        "--disable-tracking",
        action="store_true",
        help="disable IoU tracking (per-frame counts only; unique counts omitted)",
    )
    parser.add_argument(
        "--line",
        default=None,
        help="optional counting line 'x1,y1,x2,y2' in pixel coordinates",
    )
    parser.add_argument("--low-max", type=int, default=DENSITY_LOW_MAX)
    parser.add_argument("--medium-max", type=int, default=DENSITY_MEDIUM_MAX)
    parser.add_argument(
        "--show",
        action="store_true",
        help="display annotated frames live in an OpenCV window (press 'q' to stop)",
    )
    return parser


def analyze_video_file(
    *,
    video_path: Path,
    model_path: str | Path = DEFAULT_YOLO_MODEL,
    confidence: float = DEFAULT_CV_CONFIDENCE,
    img_size: int = DEFAULT_CV_IMG_SIZE,
    frame_skip: int = 1,
    max_frames: int | None = None,
    output_path: Path | None = None,
    summary_path: Path | None = None,
    device: str = "auto",
    enable_tracking: bool = True,
    counting_line: CountingLine | None = None,
    low_max: int = DENSITY_LOW_MAX,
    medium_max: int = DENSITY_MEDIUM_MAX,
    show: bool = False,
    detector: VehicleDetector | None = None,
) -> dict[str, Any]:
    """Execute the full traffic video analysis pipeline and return a JSON-serializable summary."""
    started = time.perf_counter()
    validated_video = validate_video_path(video_path)
    resolved_output = output_path or VIDEO_OUTPUT_DIR / f"{validated_video.stem}_annotated.mp4"
    resolved_summary = summary_path or resolved_output.with_suffix(".json")

    if resolved_output.resolve() == validated_video.resolve():
        raise ValueError("Output video path must not overwrite the original input video.")

    active_detector = detector or VehicleDetector(
        model_path=model_path,
        confidence=confidence,
        img_size=img_size,
        device=device,
    )
    tracker = IoUTracker() if enable_tracking else None
    counter = VehicleCounter(counting_line=counting_line)
    estimator = TrafficDensityEstimator(low_max=low_max, medium_max=medium_max)
    frame_counts: list[int] = []

    with VideoLoader(validated_video) as loader:
        meta = loader.metadata
        out_fps = max(1.0, (meta.fps / frame_skip) if meta.fps > 0 else 25.0)

        with AnnotatedVideoWriter(
            resolved_output,
            fps=out_fps,
            width=meta.width,
            height=meta.height,
            source_path=video_path,
        ) as writer:
            for item in extract_frames(loader, frame_skip=frame_skip, max_frames=max_frames):
                detections = active_detector.detect(item.image)
                if tracker is not None:
                    detections = tracker.update(detections)

                count_summary = counter.update(item.frame_index, detections)
                frame_counts.append(count_summary.per_frame_count)
                frame_density = estimator.estimate_frame(count_summary.per_frame_count)

                annotated = annotate_frame(
                    item.image,
                    detections,
                    frame_count=count_summary.per_frame_count,
                    density_level=frame_density.level,
                    frame_index=item.frame_index,
                    timestamp_s=item.timestamp_s,
                    unique_count=count_summary.cumulative_unique_count,
                    line_crossings=count_summary.line_crossing_count,
                    counting_line=counting_line,
                    copy=False,
                )
                writer.write(annotated)

                if show:
                    cv2.imshow("ITSOS Traffic Video Analysis", annotated)
                    if cv2.waitKey(1) & 0xFF == ord("q"):
                        break

        if show:
            cv2.destroyAllWindows()

    overall_density = estimator.estimate_series(frame_counts)
    elapsed_s = time.perf_counter() - started
    count_stats = counter.summary()

    report: dict[str, Any] = {
        "video": meta.to_dict(),
        "config": {
            "model": active_detector.model_path,
            "device": active_detector.device,
            "confidence": active_detector.confidence,
            "img_size": active_detector.img_size,
            "frame_skip": frame_skip,
            "max_frames": max_frames,
            "tracking_enabled": enable_tracking,
        },
        "counts": count_stats,
        "density": overall_density.to_dict(),
        "outputs": {
            "annotated_video": str(resolved_output),
            "summary_json": str(resolved_summary),
        },
        "wall_time_s": round(elapsed_s, 3),
    }
    write_json(resolved_summary, report, overwrite=True)
    return report


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    configure_logging(level=logging.INFO)

    try:
        counting_line = parse_counting_line(args.line) if args.line else None
        report = analyze_video_file(
            video_path=args.video,
            model_path=args.model,
            confidence=args.confidence,
            img_size=args.img_size,
            frame_skip=args.frame_skip,
            max_frames=args.max_frames,
            output_path=args.output,
            summary_path=args.summary_out,
            device=args.device,
            enable_tracking=not args.disable_tracking,
            counting_line=counting_line,
            low_max=args.low_max,
            medium_max=args.medium_max,
            show=args.show,
        )
    except (FileNotFoundError, ValueError, RuntimeError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 2

    counts = report["counts"]
    density = report["density"]
    print("\n=== ITSOS Video Analysis Summary ===")
    print(f"Video:             {report['video']['path']}")
    print(f"Model / Device:    {report['config']['model']} ({report['config']['device']})")
    print(f"Frames processed:  {counts['frames_processed']} in {report['wall_time_s']:.2f}s")
    print(
        f"Vehicles / frame:  avg={counts['avg_vehicles_per_frame']:.2f} "
        f"(min={counts['min_vehicles_per_frame']}, max={counts['max_vehicles_per_frame']})"
    )
    print(f"Detections/class:  {counts['detections_by_class']}")
    if counts["tracking_available"]:
        print(f"Unique tracked:    {counts['unique_tracked_vehicles']} "
              f"({counts['unique_vehicles_by_class']})")
    if counts["line_crossing_enabled"]:
        print(f"Line crossings:    {counts['line_crossing_count']}")
    print(f"Traffic density:   {density['level']} (mean={density['vehicle_count']:.2f})")
    print(f"Annotated video:   {report['outputs']['annotated_video']}")
    print(f"Summary JSON:      {report['outputs']['summary_json']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
