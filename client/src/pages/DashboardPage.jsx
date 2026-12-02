import { useCallback, useEffect, useState } from 'react';
import {
  Eye,
  ExternalLink,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import api from '../api/axios';
import Navbar from '../components/Navbar';
import RecordModal from '../components/RecordModal';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';

export default function DashboardPage() {
  const [url, setUrl] = useState('');
  const [search, setSearch] = useState('');
  const [records, setRecords] = useState([]);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [recordToDelete, setRecordToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [latestRecord, setLatestRecord] = useState(null);
  const [loadingList, setLoadingList] = useState(true);
  const [scraping, setScraping] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fetchRecords = useCallback(async (query = '') => {
    setLoadingList(true);
    try {
      const { data } = await api.get('/scrape', {
        params: query ? { search: query } : {},
      });
      setRecords(data.records || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load scraped records');
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const handleScrape = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setScraping(true);
    try {
      const { data } = await api.post('/scrape', { url });
      setLatestRecord(data.record);
      setRecords((prev) => [data.record, ...prev]);
      setUrl('');
      setSuccess('Website scraped and saved to MongoDB (scraped_data).');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to scrape URL');
    } finally {
      setScraping(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!recordToDelete) return;
    const id = recordToDelete._id;
    setError('');
    setSuccess('');
    setDeleting(true);
    try {
      await api.delete(`/scrape/${id}`);
      setRecords((prev) => prev.filter((item) => item._id !== id));
      if (latestRecord?._id === id) setLatestRecord(null);
      if (selectedRecord?._id === id) setSelectedRecord(null);
      setRecordToDelete(null);
      setSuccess('Record deleted from MongoDB.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete record');
    } finally {
      setDeleting(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchRecords(search);
  };

  return (
    <div className="app-shell">
      <Navbar />

      <main className="container">
        <section className="card hero-card">
          <h1>Scrape a Website</h1>
          <p className="muted">
            Enter any public HTTP/HTTPS URL to extract its title, metadata,
            headings, links, images, and text preview.
          </p>

          <form onSubmit={handleScrape} className="scrape-form">
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com"
              required
            />
            <button type="submit" className="btn btn-primary" disabled={scraping}>
              <Sparkles size={16} />
              {scraping ? 'Scraping...' : 'Scrape & Save'}
            </button>
          </form>

          {error && <div className="alert alert-error">{error}</div>}
          {success && <div className="alert alert-success">{success}</div>}
        </section>

        {latestRecord && (
          <section className="card latest-card">
            <div className="card-header">
              <div>
                <span className="badge">Latest Result</span>
                <h2>{latestRecord.title || 'Untitled Page'}</h2>
                <a
                  href={latestRecord.url}
                  target="_blank"
                  rel="noreferrer"
                  className="url-link"
                >
                  {latestRecord.url} <ExternalLink size={14} />
                </a>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSelectedRecord(latestRecord)}
              >
                <Eye size={15} /> Inspect Full Data
              </button>
            </div>

            {latestRecord.description && (
              <p className="description">{latestRecord.description}</p>
            )}

            <div className="stats-row">
              <div className="stat-pill">
                <strong>
                  {(latestRecord.headings?.h1?.length || 0) +
                    (latestRecord.headings?.h2?.length || 0) +
                    (latestRecord.headings?.h3?.length || 0)}
                </strong>
                <span>Headings</span>
              </div>
              <div className="stat-pill">
                <strong>{latestRecord.links?.length || 0}</strong>
                <span>Links</span>
              </div>
              <div className="stat-pill">
                <strong>{latestRecord.images?.length || 0}</strong>
                <span>Images</span>
              </div>
              <div className="stat-pill">
                <strong>{latestRecord.statusCode || 200}</strong>
                <span>HTTP Status</span>
              </div>
            </div>
          </section>
        )}

        <section className="card">
          <div className="card-header">
            <div>
              <h2>Saved Scraped Records ({records.length})</h2>
              <p className="muted">
                Stored in MongoDB database <code>webscraper</code>, collection{' '}
                <code>scraped_data</code>
              </p>
            </div>

            <form onSubmit={handleSearchSubmit} className="search-form">
              <div className="search-input-wrap">
                <Search size={15} />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by URL or title..."
                />
              </div>
              <button type="submit" className="btn btn-secondary">
                Filter
              </button>
            </form>
          </div>

          {loadingList ? (
            <p className="muted">Loading saved records...</p>
          ) : records.length === 0 ? (
            <div className="empty-state">
              <p>No scraped records found yet. Try scraping a URL above!</p>
            </div>
          ) : (
            <div className="records-grid">
              {records.map((rec) => (
                <article key={rec._id} className="record-item">
                  <div className="record-main">
                    <h3>{rec.title || 'Untitled Page'}</h3>
                    <a
                      href={rec.url}
                      target="_blank"
                      rel="noreferrer"
                      className="url-link"
                    >
                      {rec.url} <ExternalLink size={13} />
                    </a>
                    {rec.description && (
                      <p className="record-desc">{rec.description}</p>
                    )}
                    <div className="record-meta">
                      <span>Links: {rec.links?.length || 0}</span>
                      <span>Images: {rec.images?.length || 0}</span>
                      <span>
                        {new Date(rec.createdAt || rec.scrapedAt).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="record-actions">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setSelectedRecord(rec)}
                    >
                      <Eye size={15} /> View
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => setRecordToDelete(rec)}
                    >
                      <Trash2 size={15} /> Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      <RecordModal
        record={selectedRecord}
        onClose={() => setSelectedRecord(null)}
      />

      <ConfirmDeleteModal
        record={recordToDelete}
        deleting={deleting}
        onCancel={() => setRecordToDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

