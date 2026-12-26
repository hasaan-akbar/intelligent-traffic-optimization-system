import { VEHICLE_CLASSES } from '../../utils/videoFixtures';

const CLASS_STYLE_MAP = VEHICLE_CLASSES.reduce((acc, item) => {
  acc[item.key] = item;
  return acc;
}, {});

export function VehicleDetectionOverlay({
  detections = [],
  visible = true,
  activeTimeSeconds = 0,
}) {
  if (!visible || detections.length === 0) return null;

  // Subtle horizontal/vertical drift solely to illustrate frame-level overlay binding in preview
  const drift = Math.sin(activeTimeSeconds * 0.25) * 1.4;

  return (
    <div
      data-testid="cv-overlay-layer"
      aria-label="Illustrative vehicle detection bounding boxes"
      className="absolute inset-0 pointer-events-none select-none"
    >
      {detections.map((det, idx) => {
        const style = CLASS_STYLE_MAP[det.category] || CLASS_STYLE_MAP.car;
        const offsetX = idx % 2 === 0 ? drift : -drift;

        return (
          <div
            key={det.id}
            data-testid={`detection-box-${det.id}`}
            style={{
              left: `${Math.max(2, Math.min(84, det.left + offsetX))}%`,
              top: `${det.top}%`,
              width: `${det.width}%`,
              height: `${det.height}%`,
            }}
            className={`absolute border-2 ${style.borderClass} transition-all duration-state-change`}
          >
            <span
              className={`absolute -top-5 left-0 px-1.5 py-0.5 font-mono text-mono-sm whitespace-nowrap ${style.tagClass}`}
            >
              {det.label}
            </span>
          </div>
        );
      })}

      {/* Subtle corner disclaimer badge */}
      <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-sm bg-surface-container-lowest/90 border border-outline-variant font-mono text-mono-sm text-on-surface-variant">
        Illustrative sample boxes · {detections.length} tracked
      </span>
    </div>
  );
}

export default VehicleDetectionOverlay;
