import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Mail,
  ShieldAlert,
  User,
  UserX,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AccountSettingsModal({ open, onClose, onRequestDelete }) {
  const {
    user,
    updateProfile,
    changePassword,
    requestEmailChange,
    verifyEmailChange,
  } = useAuth();

  const [activeTab, setActiveTab] = useState('profile'); // 'profile' | 'email' | 'security' | 'danger'
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  // Profile state
  const [name, setName] = useState(user?.name || '');

  // Email change state
  const [newEmail, setNewEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');
  const [emailOtp, setEmailOtp] = useState('');

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  useEffect(() => {
    if (open) {
      setName(user?.name || '');
      setError('');
      setSuccess('');
      setPendingEmail('');
      setEmailOtp('');
      setNewEmail('');
      setEmailPassword('');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    }
  }, [open, user]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, onClose]);

  if (!open || !user) return null;

  const switchTab = (tab) => {
    setActiveTab(tab);
    setError('');
    setSuccess('');
  };

  const handleSaveName = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const res = await updateProfile(name);
      setSuccess(res.message || 'Name updated');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update name');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestEmailChange = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const res = await requestEmailChange(newEmail, emailPassword);
      setPendingEmail(res.pendingEmail);
      setSuccess(res.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send verification code');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyEmailChange = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const res = await verifyEmailChange(emailOtp);
      setPendingEmail('');
      setEmailOtp('');
      setNewEmail('');
      setEmailPassword('');
      setSuccess(res.message || 'Email updated and verified');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to verify new email');
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (newPassword !== confirmNewPassword) {
      setError('New passwords do not match');
      return;
    }
    setBusy(true);
    try {
      const msg = await changePassword(
        currentPassword,
        newPassword,
        confirmNewPassword
      );
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setSuccess(msg || 'Password updated');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update password');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      onClick={() => !busy && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="modal-card settings-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 id="settings-modal-title">Account Settings</h2>
            <p className="settings-subtitle">{user.email}</p>
          </div>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onClose}
            disabled={busy}
            aria-label="Close settings"
          >
            <X size={18} />
          </button>
        </div>

        <div className="settings-tabs">
          <button
            type="button"
            className={`settings-tab ${activeTab === 'profile' ? 'active' : ''}`}
            onClick={() => switchTab('profile')}
          >
            <User size={15} /> Profile
          </button>
          <button
            type="button"
            className={`settings-tab ${activeTab === 'email' ? 'active' : ''}`}
            onClick={() => switchTab('email')}
          >
            <Mail size={15} /> Email
          </button>
          <button
            type="button"
            className={`settings-tab ${activeTab === 'security' ? 'active' : ''}`}
            onClick={() => switchTab('security')}
          >
            <KeyRound size={15} /> Password
          </button>
          <button
            type="button"
            className={`settings-tab settings-tab-danger ${activeTab === 'danger' ? 'active' : ''}`}
            onClick={() => switchTab('danger')}
          >
            <ShieldAlert size={15} /> Delete
          </button>
        </div>

        <div className="modal-body">
          {error && <div className="alert alert-error" style={{ marginTop: 0 }}>{error}</div>}
          {success && <div className="alert alert-success" style={{ marginTop: 0 }}>{success}</div>}

          {activeTab === 'profile' && (
            <form onSubmit={handleSaveName} className="form-stack">
              <div className="settings-info-row">
                <span className="settings-label">Account Email</span>
                <span className="settings-value">{user.email}</span>
              </div>

              <label className="field">
                <span>Display Name</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  minLength={2}
                  maxLength={80}
                  required
                />
              </label>

              <button type="submit" className="btn btn-primary" disabled={busy}>
                <CheckCircle2 size={16} />
                {busy ? 'Saving...' : 'Save Name'}
              </button>
            </form>
          )}

          {activeTab === 'email' && (
            <div className="form-stack">
              <div className="settings-info-row">
                <span className="settings-label">Current Verified Email</span>
                <span className="settings-value">{user.email}</span>
              </div>

              {!pendingEmail ? (
                <form onSubmit={handleRequestEmailChange} className="form-stack">
                  <label className="field">
                    <span>New Email Address</span>
                    <input
                      type="email"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="new_email@gmail.com"
                      required
                    />
                  </label>

                  <label className="field">
                    <span>Current Password</span>
                    <input
                      type="password"
                      value={emailPassword}
                      onChange={(e) => setEmailPassword(e.target.value)}
                      placeholder="Confirm your password"
                      required
                    />
                  </label>

                  <button type="submit" className="btn btn-primary" disabled={busy}>
                    <Mail size={16} />
                    {busy ? 'Sending Code...' : 'Send Verification Code'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyEmailChange} className="form-stack">
                  <p className="muted">
                    Enter the 6-digit code sent to <strong>{pendingEmail}</strong>
                  </p>
                  <label className="field">
                    <span>6-Digit Verification Code</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      value={emailOtp}
                      onChange={(e) => setEmailOtp(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      required
                    />
                  </label>

                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setPendingEmail('')}
                      disabled={busy}
                    >
                      Back
                    </button>
                    <button type="submit" className="btn btn-primary" disabled={busy} style={{ flex: 1 }}>
                      <CheckCircle2 size={16} />
                      {busy ? 'Verifying...' : 'Verify & Update Email'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {activeTab === 'security' && (
            <form onSubmit={handleChangePassword} className="form-stack">
              <label className="field">
                <span>Current Password</span>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </label>

              <label className="field">
                <span>New Password</span>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={6}
                  placeholder="Minimum 6 characters"
                  required
                />
              </label>

              <label className="field">
                <span>Confirm New Password</span>
                <input
                  type="password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  minLength={6}
                  placeholder="Re-enter new password"
                  required
                />
              </label>

              <button type="submit" className="btn btn-primary" disabled={busy}>
                <KeyRound size={16} />
                {busy ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          )}

          {activeTab === 'danger' && (
            <div className="form-stack">
              <div className="confirm-warning-box">
                <strong>Danger Zone:</strong> Deleting your account permanently
                removes your profile and all saved scraped records from MongoDB.
              </div>
              <button
                type="button"
                className="btn btn-danger-solid"
                onClick={onRequestDelete}
              >
                <UserX size={16} />
                Delete My Account
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

