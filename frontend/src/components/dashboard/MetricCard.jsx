import { StatusBadge } from '../common/StatusBadge';

const ICON_TONE_CLASSES = {
  primary: 'text-primary',
  success: 'text-success',
  warning: 'text-warning',
  error: 'text-error',
  neutral: 'text-on-surface-variant',
};

const TREND_TONE_CLASSES = {
  success: 'bg-success-container text-on-success-container',
  warning: 'bg-warning-container text-on-warning-container',
  error: 'bg-error-container text-on-error-container',
  neutral: 'bg-surface-container-high text-on-surface-variant',
};

export function MetricCard({
  title,
  subtitle,
  value,
  icon = 'analytics',
  iconTone = 'primary',
  trend,
  badge,
  loading = false,
  className = '',
}) {
  const iconColor = ICON_TONE_CLASSES[iconTone] || ICON_TONE_CLASSES.primary;
  const trendTone = TREND_TONE_CLASSES[trend?.tone || 'neutral'] || TREND_TONE_CLASSES.neutral;

  return (
    <article
      className={`h-full bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col justify-between gap-4 ${className}`}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5 min-w-0">
          <h3 className="font-label text-label-md text-on-surface-variant truncate">{title}</h3>
          {subtitle ? (
            <p className="font-body text-body-sm text-outline truncate">{subtitle}</p>
          ) : null}
        </div>
        <span
          className={`inline-flex items-center justify-center w-9 h-9 rounded bg-surface-container-high border border-outline-variant shrink-0 ${iconColor}`}
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            {icon}
          </span>
        </span>
      </header>

      {loading ? (
        <div className="flex items-baseline justify-between gap-2" aria-busy="true">
          <div className="h-8 w-20 rounded-sm bg-surface-container-highest animate-pulse" />
          <div className="h-5 w-16 rounded-sm bg-surface-container-high animate-pulse" />
        </div>
      ) : (
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-headline text-headline-lg text-on-surface tabular-nums">
            {value}
          </span>

          {badge ? (
            <StatusBadge
              status={badge.status}
              label={badge.label}
              tone={badge.tone}
            />
          ) : trend ? (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-sm font-label text-label-sm tabular-nums whitespace-nowrap ${trendTone}`}
            >
              {trend.direction === 'down' ? (
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  trending_down
                </span>
              ) : trend.direction === 'up' ? (
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  trending_up
                </span>
              ) : null}
              <span>{trend.label}</span>
            </span>
          ) : null}
        </div>
      )}
    </article>
  );
}

export default MetricCard;
