export function Loader({ label = 'Loading…', size = 'md', className = '' }) {
  const iconSize = size === 'sm' ? 'text-[16px]' : size === 'lg' ? 'text-[28px]' : 'text-[20px]';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2 text-on-surface-variant ${className}`}
    >
      <span
        className={`material-symbols-outlined ${iconSize} text-primary animate-spin`}
        aria-hidden="true"
      >
        progress_activity
      </span>
      {label ? <span className="font-body text-body-sm">{label}</span> : null}
    </div>
  );
}

export function LoadingState({
  label = 'Loading ITSOS workspace data…',
  rows = 3,
  className = '',
}) {
  return (
    <article
      aria-busy="true"
      aria-live="polite"
      className={`bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col justify-between gap-4 ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="h-4 w-32 rounded-sm bg-surface-container-highest animate-pulse" />
        <div className="h-4 w-16 rounded-sm bg-surface-container-highest animate-pulse" />
      </div>
      <div className="flex flex-col gap-2.5">
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={idx}
            className={`h-3.5 rounded-sm bg-surface-container-high animate-pulse ${
              idx === rows - 1 ? 'w-2/3' : 'w-full'
            }`}
          />
        ))}
      </div>
      <Loader label={label} size="sm" />
    </article>
  );
}

export default Loader;
