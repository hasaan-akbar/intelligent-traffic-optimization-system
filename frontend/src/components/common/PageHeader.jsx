import { IllustrativeBadge } from './StatusBadge';

export function PageHeader({
  title,
  description,
  illustrative = false,
  illustrativeLabel = 'Illustrative sample',
  badge,
  actions,
  className = '',
}) {
  return (
    <section
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${className}`}
    >
      <div className="flex flex-col gap-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="font-headline text-headline-lg text-on-surface">{title}</h2>
          {illustrative ? <IllustrativeBadge label={illustrativeLabel} /> : null}
          {badge || null}
        </div>
        {description ? (
          <p className="font-body text-body-md text-on-surface-variant text-pretty">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-3 shrink-0">{actions}</div>
      ) : null}
    </section>
  );
}

export default PageHeader;
