import { useEffect } from 'react';
import { AlertTriangle, LogOut, X } from 'lucide-react';

export default function ConfirmModal({
  open,
  variant = 'warning',
  title,
  message,
  confirmLabel,
  loading = false,
  error = '',
  onCancel,
  onConfirm,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !loading) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, loading, onCancel]);

  if (!open) return null;

  const isDanger = variant === 'danger';

  return (
    <div
      className="modal-backdrop"
      onClick={() => !loading && onCancel()}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={isDanger ? 'confirm-modal-card' : 'confirm-modal-card confirm-modal-warm'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={isDanger ? 'confirm-modal-header' : 'confirm-modal-header confirm-header-warm'}>
          <div className="confirm-title-wrap">
            <span className="confirm-warning-icon">
              {isDanger ? <AlertTriangle size={20} /> : <LogOut size={20} />}
            </span>
            <h2>{title}</h2>
          </div>
          <button
            type="button"
            className="btn btn-ghost confirm-close-btn"
            onClick={onCancel}
            disabled={loading}
            aria-label="Close confirmation dialog"
          >
            <X size={18} />
          </button>
        </div>

        <div className="confirm-modal-body">
          <div className={isDanger ? 'confirm-warning-box' : 'confirm-info-box'}>
            {message}
          </div>
          {error && <div className="alert alert-error">{error}</div>}
        </div>

        <div className="confirm-modal-footer">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={loading}
          >
            Cancel
          </button>
          <button
            type="button"
            className={isDanger ? 'btn btn-danger-solid' : 'btn btn-primary'}
            onClick={onConfirm}
            disabled={loading}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

