export function PrimaryButton({
  children,
  icon,
  loading = false,
  disabled = false,
  type = 'button',
  size = 'md',
  className = '',
  ...props
}) {
  const sizeClasses =
    size === 'sm' ? 'px-3 py-1.5 text-label-md' : 'px-4 py-2.5 text-label-lg';

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded bg-primary-container text-on-primary-container font-label hover:bg-primary hover:text-on-primary disabled:opacity-60 disabled:cursor-not-allowed transition-colors duration-state-change ease-state-change ${sizeClasses} ${className}`}
      {...props}
    >
      {loading ? (
        <span
          className="material-symbols-outlined text-[18px] animate-spin"
          aria-hidden="true"
        >
          progress_activity
        </span>
      ) : icon ? (
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span>{children}</span>
    </button>
  );
}

export function SecondaryButton({
  children,
  icon,
  disabled = false,
  type = 'button',
  size = 'md',
  className = '',
  ...props
}) {
  const sizeClasses =
    size === 'sm' ? 'px-3 py-1.5 text-label-md' : 'px-4 py-2.5 text-label-lg';

  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded bg-surface-container-high text-on-surface border border-outline-variant font-label hover:bg-surface-container-highest disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-state-change ease-state-change ${sizeClasses} ${className}`}
      {...props}
    >
      {icon ? (
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span>{children}</span>
    </button>
  );
}

export function DangerButton({
  children,
  icon,
  disabled = false,
  type = 'button',
  size = 'md',
  className = '',
  ...props
}) {
  const sizeClasses =
    size === 'sm' ? 'px-3 py-1.5 text-label-md' : 'px-4 py-2.5 text-label-lg';

  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded bg-error-container text-on-error-container border border-error/40 font-label hover:bg-error hover:text-on-error disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-state-change ease-state-change ${sizeClasses} ${className}`}
      {...props}
    >
      {icon ? (
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span>{children}</span>
    </button>
  );
}

export function IconButton({
  icon,
  label,
  type = 'button',
  variant = 'surface',
  className = '',
  children,
  ...props
}) {
  const variantClasses =
    variant === 'ghost'
      ? 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
      : 'bg-surface-container text-on-surface-variant border border-outline-variant hover:text-on-surface hover:bg-surface-container-high';

  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`relative inline-flex items-center justify-center w-9 h-9 rounded transition-colors duration-state-change ease-state-change ${variantClasses} ${className}`}
      {...props}
    >
      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
        {icon}
      </span>
      {children}
    </button>
  );
}

export default PrimaryButton;
