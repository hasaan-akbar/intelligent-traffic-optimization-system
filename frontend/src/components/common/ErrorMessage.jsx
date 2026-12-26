import { SecondaryButton } from './Button';

export function ErrorMessage({
  title = 'Operation failed',
  message = 'An unexpected error occurred while processing your request.',
  variant = 'card',
  onRetry,
  retryLabel = 'Retry',
  className = '',
}) {
  if (variant === 'banner') {
    return (
      <div
        role="alert"
        className={`flex items-start justify-between gap-3 p-3.5 rounded bg-error-container/60 border border-error/40 text-on-error-container ${className}`}
      >
        <div className="flex items-start gap-3 min-w-0">
          <span
            className="material-symbols-outlined text-[18px] text-error shrink-0 mt-0.5"
            aria-hidden="true"
          >
            error
          </span>
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-label text-label-md text-on-error-container">{title}</span>
            <span className="font-body text-body-sm text-on-error-container/90">{message}</span>
          </div>
        </div>
        {onRetry ? (
          <SecondaryButton size="sm" onClick={onRetry} className="shrink-0">
            {retryLabel}
          </SecondaryButton>
        ) : null}
      </div>
    );
  }

  return (
    <article
      role="alert"
      className={`bg-surface-container border border-error/40 rounded-md p-5 flex flex-col justify-between gap-4 ${className}`}
    >
      <div className="flex items-start gap-3">
        <span className="inline-flex items-center justify-center w-9 h-9 rounded bg-error-container text-on-error-container shrink-0">
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            error
          </span>
        </span>
        <div className="flex flex-col gap-1 min-w-0">
          <h3 className="font-headline text-headline-sm text-on-surface">{title}</h3>
          <p className="font-body text-body-sm text-on-surface-variant">{message}</p>
        </div>
      </div>
      {onRetry ? (
        <div>
          <SecondaryButton size="sm" onClick={onRetry}>
            {retryLabel}
          </SecondaryButton>
        </div>
      ) : null}
    </article>
  );
}

export default ErrorMessage;
