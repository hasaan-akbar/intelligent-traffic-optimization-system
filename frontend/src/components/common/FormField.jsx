export function getInputClasses({ hasError = false, hasLeadingIcon = false, hasTrailingIcon = false, mono = false } = {}) {
  const border = hasError
    ? 'border-error focus:border-error focus:ring-error'
    : 'border-outline-variant hover:border-outline focus:border-primary focus:ring-primary';
  const paddingLeft = hasLeadingIcon ? 'pl-9' : 'pl-3';
  const paddingRight = hasTrailingIcon ? 'pr-10' : 'pr-3';
  const font = mono ? 'font-mono text-mono-md tabular-nums' : 'font-body text-body-md';

  return `w-full ${paddingLeft} ${paddingRight} py-2.5 rounded bg-surface-container-low border ${border} ${font} text-on-surface placeholder:text-outline focus:ring-1 transition-colors duration-state-change`;
}

export function FormField({
  id,
  label,
  required = false,
  icon,
  hint,
  error,
  children,
  className = '',
}) {
  const errorId = id ? `${id}-error` : undefined;
  const hintId = id ? `${id}-hint` : undefined;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label ? (
        <label htmlFor={id} className="font-label text-label-md text-on-surface">
          {label}
          {required ? (
            <span className="text-error ml-0.5" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}

      <div className="relative">
        {icon ? (
          <span
            aria-hidden="true"
            className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          >
            {icon}
          </span>
        ) : null}
        {children}
      </div>

      {hint && !error ? (
        <span id={hintId} className="font-body text-body-sm text-outline">
          {hint}
        </span>
      ) : null}

      {error ? (
        <span id={errorId} role="alert" className="font-body text-body-sm text-error">
          {error}
        </span>
      ) : null}
    </div>
  );
}

export default FormField;
