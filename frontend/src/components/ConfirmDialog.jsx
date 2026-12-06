/**
 * Confirmation dialog for destructive actions.
 *
 * Uses the native <dialog> element so focus trapping, the backdrop and the Esc
 * key come from the browser instead of hand-written JavaScript. `showModal()`
 * makes the dialog modal and moves focus into it automatically.
 *
 * Props
 *   open      boolean
 *   title     string
 *   message   string
 *   confirmLabel string
 *   onConfirm function
 *   onCancel  function
 *   busy      boolean   true while the request is in flight: disable both buttons
 */
import { useEffect, useRef } from 'react';

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  onConfirm,
  onCancel,
  busy = false,
}) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // The browser fires 'cancel' on Esc and on backdrop dismissal; route it
  // through onCancel so React state stays in sync with the DOM.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleCancel = (event) => {
      event.preventDefault();
      onCancel();
    };
    dialog.addEventListener('cancel', handleCancel);
    return () => dialog.removeEventListener('cancel', handleCancel);
  }, [onCancel]);

  return (
    <dialog className="dialog" ref={dialogRef} aria-labelledby="confirm-title">
      <h2 className="dialog__title" id="confirm-title">
        {title}
      </h2>
      <p className="dialog__message">{message}</p>
      <div className="dialog__actions">
        <button className="btn btn--ghost" type="button" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button className="btn btn--danger" type="button" onClick={onConfirm} disabled={busy}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
