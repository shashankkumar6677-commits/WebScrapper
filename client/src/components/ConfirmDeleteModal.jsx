import { useEffect } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';

export default function ConfirmDeleteModal({
  record,
  deleting,
  onCancel,
  onConfirm,
}) {
  useEffect(() => {
    if (!record) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !deleting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [record, deleting, onCancel]);

  if (!record) return null;

  return (
    <div
      className="modal-backdrop"
      onClick={() => !deleting && onCancel()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
    >
      <div
        className="confirm-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="confirm-modal-header">
          <div className="confirm-title-wrap">
            <span className="confirm-warning-icon">
              <AlertTriangle size={20} />
            </span>
            <h2 id="confirm-delete-title">Delete Scraped Record?</h2>
          </div>
          <button
            type="button"
            className="btn btn-ghost confirm-close-btn"
            onClick={onCancel}
            disabled={deleting}
            aria-label="Close confirmation dialog"
          >
            <X size={18} />
          </button>
        </div>

        <div className="confirm-modal-body">
          <div className="confirm-warning-box">
            <strong>Warning:</strong> Are you sure you want to permanently delete
            this record from MongoDB? This action cannot be undone.
          </div>

          <div className="confirm-target">
            <span className="confirm-target-title">
              {record.title || 'Untitled Page'}
            </span>
            <span className="confirm-target-url">{record.url}</span>
          </div>
        </div>

        <div className="confirm-modal-footer">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={deleting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger-solid"
            onClick={onConfirm}
            disabled={deleting}
          >
            <Trash2 size={15} />
            {deleting ? 'Deleting...' : 'Yes, Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}

