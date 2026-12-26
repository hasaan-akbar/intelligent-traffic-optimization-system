import { PrimaryButton } from './Button';

export function EmptyState({
  icon = 'science',
  title = 'No records found',
  description = 'Configure and run an ITSOS workflow to populate this view.',
  actionLabel,
  actionIcon,
  onAction,
  className = '',
}) {
  return (
    <article
      className={`bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col items-center justify-center text-center gap-3 ${className}`}
    >
      <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-container-high text-on-surface-variant border border-outline-variant">
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
          {icon}
        </span>
      </span>
      <div className="flex flex-col gap-1 max-w-md">
        <h3 className="font-headline text-headline-sm text-on-surface">{title}</h3>
        <p className="font-body text-body-sm text-on-surface-variant text-pretty">{description}</p>
      </div>
      {actionLabel && onAction ? (
        <PrimaryButton size="sm" icon={actionIcon} onClick={onAction} className="mt-1">
          {actionLabel}
        </PrimaryButton>
      ) : null}
    </article>
  );
}

export default EmptyState;
