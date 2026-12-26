const LIGHT_META = {
  red: {
    label: 'Red',
    activeClass: 'bg-error shadow-[0_0_8px_rgba(248,113,113,0.65)]',
    badgeClass: 'text-error',
  },
  yellow: {
    label: 'Yellow',
    activeClass: 'bg-warning shadow-[0_0_8px_rgba(251,191,36,0.65)]',
    badgeClass: 'text-warning',
  },
  green: {
    label: 'Green',
    activeClass: 'bg-success shadow-[0_0_8px_rgba(52,211,153,0.65)]',
    badgeClass: 'text-success',
  },
};

export function TrafficLight({
  state = 'red',
  label,
  orientation = 'horizontal',
  size = 'sm',
  className = '',
}) {
  const normalized = LIGHT_META[state] ? state : 'red';
  const dotSize = size === 'md' ? 'w-3 h-3' : 'w-2.5 h-2.5';
  const housingLayout = orientation === 'vertical' ? 'flex-col py-1.5 px-1' : 'flex-row px-1.5 py-1';

  return (
    <div
      className={`inline-flex items-center gap-2 ${className}`}
      role="status"
      aria-label={`${label ? `${label} signal: ` : 'Traffic signal: '}${LIGHT_META[normalized].label}`}
    >
      <span
        className={`inline-flex items-center gap-1 rounded bg-surface-container-lowest border border-outline-variant ${housingLayout}`}
      >
        {(['red', 'yellow', 'green']).map((lamp) => (
          <span
            key={lamp}
            className={`${dotSize} rounded-full transition-colors duration-state-change ${
              normalized === lamp ? LIGHT_META[lamp].activeClass : 'bg-surface-container-highest'
            }`}
            aria-hidden="true"
          />
        ))}
      </span>
      {label ? (
        <span className="font-mono text-mono-sm text-on-surface-variant">
          {label}:{' '}
          <strong className={`font-semibold ${LIGHT_META[normalized].badgeClass}`}>
            {LIGHT_META[normalized].label}
          </strong>
        </span>
      ) : null}
    </div>
  );
}

export default TrafficLight;
