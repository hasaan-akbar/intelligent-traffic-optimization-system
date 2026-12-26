import { useEffect } from 'react';
import { DangerButton, PrimaryButton } from './Button';

export function ConfirmDialog({
  open = false,
  title = 'Confirm action',
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && onCancel) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  const isDanger = variant === 'danger';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface/80"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && onCancel) onCancel();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby={description ? 'confirm-dialog-description' : undefined}
        className={`w-full max-w-md rounded-lg bg-surface-container-high text-on-surface border ${
          isDanger ? 'border-error/40' : 'border-outline-variant'
        } overflow-hidden shadow-surface-modal`}
      >
        <header className="px-6 py-4 border-b border-outline-variant flex items-center gap-3">
          <span
            className={`inline-flex items-center justify-center w-8 h-8 rounded shrink-0 ${
              isDanger
                ? 'bg-error-container text-on-error-container'
                : 'bg-primary-container/25 text-primary'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {isDanger ? 'warning' : 'help'}
            </span>
          </span>
          <h2 id="confirm-dialog-title" className="font-headline text-headline-sm text-on-surface">
            {title}
          </h2>
        </header>

        <div className="px-6 py-5">
          {typeof description === 'string' ? (
            <p
              id="confirm-dialog-description"
              className="font-body text-body-md text-on-surface-variant"
            >
              {description}
            </p>
          ) : (
            <div id="confirm-dialog-description">{description}</div>
          )}
        </div>

        <footer className="px-6 py-4 bg-surface-container-low border-t border-outline-variant flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-2 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high font-label text-label-lg transition-colors duration-state-change"
          >
            {cancelLabel}
          </button>
          {isDanger ? (
            <DangerButton onClick={onConfirm}>{confirmLabel}</DangerButton>
          ) : (
            <PrimaryButton onClick={onConfirm}>{confirmLabel}</PrimaryButton>
          )}
        </footer>
      </div>
    </div>
  );
}

export default ConfirmDialog;
