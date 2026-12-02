import { useState } from 'react';
import { Globe, LogOut, Settings } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AccountSettingsModal from './AccountSettingsModal';
import ConfirmModal from './ConfirmModal';

export default function Navbar() {
  const { user, logout, deleteAccount } = useAuth();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmMode, setConfirmMode] = useState(null); // 'logout' | 'delete' | null
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const closeConfirmModal = () => {
    if (busy) return;
    setConfirmMode(null);
    setError('');
  };

  const handleConfirm = async () => {
    if (confirmMode === 'logout') {
      setConfirmMode(null);
      logout();
      return;
    }

    if (confirmMode === 'delete') {
      setBusy(true);
      setError('');
      try {
        await deleteAccount();
        setConfirmMode(null);
        setSettingsOpen(false);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to delete account');
      } finally {
        setBusy(false);
      }
    }
  };

  return (
    <>
      <header className="navbar">
        <div className="navbar-inner">
          <div className="brand">
            <span className="brand-badge">
              <Globe size={20} />
            </span>
            <span>WebScrapper MERN</span>
          </div>

          {user && (
            <div className="nav-actions">
              <button
                type="button"
                className="user-pill user-pill-btn"
                onClick={() => setSettingsOpen(true)}
                title="Account settings"
              >
                <span>{user.name}</span>
                <Settings size={14} />
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setConfirmMode('logout')}
              >
                <LogOut size={16} />
                Logout
              </button>
            </div>
          )}
        </div>
      </header>

      <AccountSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onRequestDelete={() => {
          setSettingsOpen(false);
          setConfirmMode('delete');
        }}
      />

      <ConfirmModal
        open={confirmMode === 'logout'}
        variant="warning"
        title="Confirm Logout"
        message="Are you sure you want to log out of your WebScrapper MERN account?"
        confirmLabel="Yes, Log Out"
        onCancel={closeConfirmModal}
        onConfirm={handleConfirm}
      />

      <ConfirmModal
        open={confirmMode === 'delete'}
        variant="danger"
        title="Delete Your Account?"
        message="Warning: This will permanently delete your account and all of your saved scraped records from MongoDB. This action cannot be undone."
        confirmLabel={busy ? 'Deleting...' : 'Yes, Delete Account'}
        loading={busy}
        error={error}
        onCancel={closeConfirmModal}
        onConfirm={handleConfirm}
      />
    </>
  );
}
