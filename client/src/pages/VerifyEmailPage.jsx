import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, MailCheck, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function VerifyEmailPage() {
  const { verifyEmail, resendVerification } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState(
    searchParams.get('email')
      ? 'We sent a 6-digit verification code to your email.'
      : ''
  );
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);

  const handleVerify = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setVerifying(true);
    try {
      await verifyEmail(email, code);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Verification failed');
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (!email) {
      setError('Please enter your registered email address first.');
      return;
    }
    setError('');
    setInfo('');
    setResending(true);
    try {
      const msg = await resendVerification(email);
      setInfo(msg || 'Verification code resent. Please check your inbox.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to resend verification code');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div className="auth-header">
          <MailCheck size={34} className="brand-icon" />
          <h1>Verify Your Email</h1>
          <p className="muted">
            Enter the 6-digit code sent to your inbox to activate your account
          </p>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {info && <div className="alert alert-success">{info}</div>}

        <form onSubmit={handleVerify} className="form-stack">
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </label>

          <label className="field">
            <span>6-Digit Verification Code</span>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              placeholder="123456"
              required
            />
          </label>

          <button type="submit" className="btn btn-primary" disabled={verifying}>
            <CheckCircle2 size={16} />
            {verifying ? 'Verifying...' : 'Verify & Sign In'}
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleResend}
            disabled={resending}
          >
            <RefreshCw size={15} />
            {resending ? 'Sending...' : 'Resend Code'}
          </button>
        </form>

        <p className="auth-footer">
          Back to <Link to="/login">Sign In</Link>
        </p>
      </div>
    </div>
  );
}

