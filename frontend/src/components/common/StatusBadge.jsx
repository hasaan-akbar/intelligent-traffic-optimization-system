import { formatStatusLabel } from '../../utils/formatters';

const TONE_STYLES = {
  success: {
    pill: 'bg-success-container text-on-success-container border border-success/40',
    dot: 'bg-success',
  },
  warning: {
    pill: 'bg-warning-container text-on-warning-container border border-warning/40',
    dot: 'bg-warning',
  },
  error: {
    pill: 'bg-error-container text-on-error-container border border-error/40',
    dot: 'bg-error',
  },
  primary: {
    pill: 'bg-primary-container/25 text-primary border border-primary/40',
    dot: 'bg-primary',
  },
  neutral: {
    pill: 'bg-surface-container-high text-on-surface-variant border border-outline-variant',
    dot: 'bg-outline',
  },
};

function resolveTone(status, explicitTone) {
  if (explicitTone && TONE_STYLES[explicitTone]) return explicitTone;
  const key = String(status || '').toUpperCase();
  if (['COMPLETED', 'ACTIVE', 'OPTIMAL', 'LOW', 'READY'].includes(key)) return 'success';
  if (['RUNNING', 'PROCESSING', 'TRAINING', 'OPTIMIZING', 'PAUSED', 'MEDIUM', 'MODERATE', 'PENDING'].includes(key)) {
    return 'warning';
  }
  if (['FAILED', 'ERROR', 'CONGESTED', 'CRITICAL', 'HIGH'].includes(key)) return 'error';
  if (['RL', 'GA', 'CREATED'].includes(key)) return 'primary';
  return 'neutral';
}

export function StatusBadge({
  status,
  label,
  tone,
  showDot = false,
  className = '',
}) {
  const resolved = resolveTone(status, tone);
  const style = TONE_STYLES[resolved];
  const text = label || formatStatusLabel(status);

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm font-label text-label-sm whitespace-nowrap ${style.pill} ${className}`}
    >
      {showDot ? (
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`} aria-hidden="true" />
      ) : null}
      <span>{text}</span>
    </span>
  );
}

export function IllustrativeBadge({ label = 'Illustrative sample', className = '' }) {
  return (
    <StatusBadge
      tone="warning"
      label={label}
      className={className}
    />
  );
}

export default StatusBadge;
