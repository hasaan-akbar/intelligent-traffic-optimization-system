import { useEffect, useRef, useState } from 'react';
import { formatDuration } from '../../utils/formatters';
import { VehicleDetectionOverlay } from './VehicleDetectionOverlay';

function IllustrativeCameraCanvas({ videoName, currentTime }) {
  return (
    <svg
      viewBox="0 0 960 540"
      className="w-full h-full object-cover"
      role="img"
      aria-label={`Illustrative overhead traffic camera frame for ${videoName}`}
    >
      <defs>
        <linearGradient id="cam-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0D162B" />
          <stop offset="100%" stopColor="#060E20" />
        </linearGradient>
      </defs>
      <rect width="960" height="540" fill="url(#cam-bg)" />

      {/* Perspective Intersection Road Geometry */}
      <polygon points="340,0 620,0 740,540 220,540" fill="#171F33" stroke="#333C52" strokeWidth="2" />
      <polygon points="0,210 960,210 960,360 0,360" fill="#171F33" stroke="#333C52" strokeWidth="2" />
      <rect x="290" y="210" width="380" height="150" fill="#1D263D" />

      {/* Road Markings */}
      <line x1="480" y1="0" x2="480" y2="205" stroke="#FBBF24" strokeWidth="3" strokeDasharray="14 10" />
      <line x1="480" y1="365" x2="480" y2="540" stroke="#FBBF24" strokeWidth="3" strokeDasharray="14 10" />
      <line x1="0" y1="285" x2="285" y2="285" stroke="#FBBF24" strokeWidth="3" strokeDasharray="14 10" />
      <line x1="675" y1="285" x2="960" y2="285" stroke="#FBBF24" strokeWidth="3" strokeDasharray="14 10" />

      {/* Crosswalk Stripes */}
      {[310, 355, 400, 445, 490, 535, 580, 625].map((x) => (
        <rect key={x} x={x} y="192" width="24" height="12" fill="#333C52" />
      ))}

      {/* Subtle vehicle silhouettes aligned beneath sample bounding boxes */}
      <rect x="218" y="246" width="90" height="54" rx="8" fill="#222A3D" stroke="#434655" strokeWidth="1.5" />
      <rect x="448" y="170" width="138" height="104" rx="10" fill="#222A3D" stroke="#434655" strokeWidth="1.5" />
      <rect x="622" y="300" width="118" height="82" rx="8" fill="#222A3D" stroke="#434655" strokeWidth="1.5" />
      <rect x="352" y="352" width="44" height="36" rx="6" fill="#222A3D" stroke="#434655" strokeWidth="1.5" />
      <rect x="142" y="374" width="82" height="52" rx="8" fill="#222A3D" stroke="#434655" strokeWidth="1.5" />

      {/* Camera HUD Timestamp */}
      <rect x="16" y="16" width="290" height="28" rx="4" fill="#060E20" fillOpacity="0.85" stroke="#333C52" />
      <text x="28" y="34" fill="#A3ABC4" fontSize="13" fontFamily="JetBrains Mono, monospace">
        CAM_NORTH · {videoName} · {formatDuration(currentTime)}
      </text>
    </svg>
  );
}

export function VideoPreview({
  videoName = 'INT-001_north_cam.mp4',
  videoUrl = null,
  durationSeconds = 195,
  detections = [],
}) {
  const containerRef = useRef(null);
  const videoRef = useRef(null);

  const [viewMode, setViewMode] = useState('detection'); // detection | raw
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(42);
  const [duration, setDuration] = useState(durationSeconds);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    setDuration(durationSeconds || 195);
    setCurrentTime(videoUrl ? 0 : Math.min(42, durationSeconds || 195));
    setIsPlaying(false);
  }, [videoUrl, durationSeconds, videoName]);

  // Sample-frame timer when playing without a native uploaded video blob
  useEffect(() => {
    if (!isPlaying || videoUrl) return undefined;
    const timer = setInterval(() => {
      setCurrentTime((prev) => {
        if (prev + 1 >= duration) {
          setIsPlaying(false);
          return duration;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isPlaying, videoUrl, duration]);

  const handleTogglePlay = () => {
    if (videoUrl && videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
        setIsPlaying(false);
      } else {
        const playPromise = videoRef.current.play?.();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {});
        }
        setIsPlaying(true);
      }
      return;
    }

    setIsPlaying((prev) => {
      if (!prev && currentTime >= duration) {
        setCurrentTime(0);
      }
      return !prev;
    });
  };

  const handleSeek = (event) => {
    const nextTime = Number(event.target.value);
    setCurrentTime(nextTime);
    if (videoUrl && videoRef.current) {
      videoRef.current.currentTime = nextTime;
    }
  };

  const handleToggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.();
      setIsFullscreen(false);
    } else if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    }
  };

  return (
    <div
      ref={containerRef}
      className="bg-surface-container border border-outline-variant rounded-md overflow-hidden flex flex-col"
    >
      <header className="px-5 py-3.5 border-b border-outline-variant bg-surface-container-low flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
            smart_display
          </span>
          <h2 className="font-headline text-headline-sm text-on-surface">
            Video Preview &amp; Detection Overlay
          </h2>
        </div>

        <div
          className="inline-flex rounded bg-surface-container border border-outline-variant p-0.5"
          role="group"
          aria-label="View mode"
        >
          <button
            type="button"
            aria-pressed={viewMode === 'detection'}
            onClick={() => setViewMode('detection')}
            className={`px-2.5 py-1 rounded-sm font-label text-label-sm transition-colors duration-state-change ${
              viewMode === 'detection'
                ? 'bg-primary-container text-on-primary-container'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Detection Overlay
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'raw'}
            onClick={() => setViewMode('raw')}
            className={`px-2.5 py-1 rounded-sm font-label text-label-sm transition-colors duration-state-change ${
              viewMode === 'raw'
                ? 'bg-primary-container text-on-primary-container'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Raw Video
          </button>
        </div>
      </header>

      {/* Prominent Video Frame + Detection Overlay */}
      <div className="relative bg-surface-container-lowest w-full aspect-video overflow-hidden">
        {videoUrl ? (
          <video
            ref={videoRef}
            src={videoUrl}
            onLoadedMetadata={(e) => {
              if (e.currentTarget.duration && Number.isFinite(e.currentTarget.duration)) {
                setDuration(Math.floor(e.currentTarget.duration));
              }
            }}
            onTimeUpdate={(e) => setCurrentTime(Math.floor(e.currentTarget.currentTime))}
            onEnded={() => setIsPlaying(false)}
            className="w-full h-full object-contain bg-surface-container-lowest"
          />
        ) : (
          <IllustrativeCameraCanvas videoName={videoName} currentTime={currentTime} />
        )}

        <VehicleDetectionOverlay
          detections={detections}
          visible={viewMode === 'detection'}
          activeTimeSeconds={currentTime}
        />
      </div>

      {/* Video Playback Controls */}
      <footer className="px-5 py-3 bg-surface-container-low border-t border-outline-variant flex items-center gap-4">
        <button
          type="button"
          onClick={handleTogglePlay}
          aria-label={isPlaying ? 'Pause video' : 'Play video'}
          className="inline-flex items-center justify-center w-9 h-9 rounded bg-primary-container text-on-primary-container hover:bg-primary hover:text-on-primary shrink-0 transition-colors duration-state-change"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            {isPlaying ? 'pause' : 'play_arrow'}
          </span>
        </button>

        <span
          data-testid="video-current-time"
          className="font-mono text-mono-sm text-on-surface tabular-nums shrink-0"
        >
          {formatDuration(currentTime)}
        </span>

        <div className="flex-1 flex items-center">
          <input
            type="range"
            min={0}
            max={Math.max(1, duration)}
            value={Math.min(currentTime, duration)}
            onChange={handleSeek}
            aria-label="Video timeline"
            className="w-full h-1.5 rounded-full bg-surface-container-highest accent-primary-container cursor-pointer"
          />
        </div>

        <span
          data-testid="video-duration"
          className="font-mono text-mono-sm text-on-surface-variant tabular-nums shrink-0"
        >
          {formatDuration(duration)}
        </span>

        <button
          type="button"
          onClick={handleToggleFullscreen}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Toggle fullscreen'}
          className="inline-flex items-center justify-center w-9 h-9 rounded bg-surface-container text-on-surface-variant border border-outline-variant hover:text-on-surface hover:bg-surface-container-high shrink-0 transition-colors duration-state-change"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            {isFullscreen ? 'fullscreen_exit' : 'fullscreen'}
          </span>
        </button>
      </footer>
    </div>
  );
}

export default VideoPreview;
