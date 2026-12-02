import { Download, ExternalLink, X } from 'lucide-react';

export default function RecordModal({ record, onClose }) {
  if (!record) return null;

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(record, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(record.title || 'scraped-record').replace(/[^a-z0-9]/gi, '_').toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>{record.title || 'Untitled Page'}</h2>
            <a
              href={record.url}
              target="_blank"
              rel="noreferrer"
              className="url-link"
            >
              {record.url} <ExternalLink size={14} />
            </a>
          </div>
          <div className="modal-header-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleDownloadJson}
            >
              <Download size={15} /> Export JSON
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={onClose}
              aria-label="Close modal"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="modal-body">
          {record.description && (
            <section className="detail-section">
              <h3>Meta Description</h3>
              <p>{record.description}</p>
            </section>
          )}

          <section className="detail-section">
            <h3>Text Preview</h3>
            <p className="text-preview">
              {record.textPreview || 'No readable body text extracted.'}
            </p>
          </section>

          <section className="detail-section">
            <h3>Headings</h3>
            <div className="headings-grid">
              {['h1', 'h2', 'h3'].map((tag) => (
                <div key={tag} className="heading-box">
                  <h4>
                    {tag.toUpperCase()} ({record.headings?.[tag]?.length || 0})
                  </h4>
                  {record.headings?.[tag]?.length ? (
                    <ul>
                      {record.headings[tag].map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="muted">None</p>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="detail-section">
            <h3>Links ({record.links?.length || 0})</h3>
            {record.links?.length ? (
              <div className="list-scroll">
                {record.links.map((link, idx) => (
                  <div key={idx} className="link-item">
                    <span className="link-text">{link.text || '(no anchor text)'}</span>
                    <a href={link.href} target="_blank" rel="noreferrer">
                      {link.href}
                    </a>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted">No links found.</p>
            )}
          </section>

          <section className="detail-section">
            <h3>Images ({record.images?.length || 0})</h3>
            {record.images?.length ? (
              <div className="list-scroll">
                {record.images.map((img, idx) => (
                  <div key={idx} className="link-item">
                    <span className="link-text">{img.alt || '(no alt text)'}</span>
                    <a href={img.src} target="_blank" rel="noreferrer">
                      {img.src}
                    </a>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted">No images found.</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

