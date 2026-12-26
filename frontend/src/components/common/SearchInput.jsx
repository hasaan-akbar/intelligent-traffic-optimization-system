export function SearchInput({
  id,
  value,
  onChange,
  placeholder = 'Search…',
  ariaLabel,
  size = 'md',
  className = '',
  ...props
}) {
  const paddingClasses = size === 'sm' ? 'py-1.5 text-body-sm' : 'py-2 text-body-md';

  return (
    <div className={`relative ${className}`}>
      <span
        aria-hidden="true"
        className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
      >
        search
      </span>
      <input
        id={id}
        type="search"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        className={`w-full pl-9 pr-3 rounded bg-surface-container border border-outline-variant text-on-surface placeholder:text-outline hover:border-outline focus:border-primary focus:ring-1 focus:ring-primary transition-colors duration-state-change ${paddingClasses}`}
        {...props}
      />
    </div>
  );
}

export default SearchInput;
