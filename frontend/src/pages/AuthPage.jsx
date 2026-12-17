import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as authApi from '../api/auth.api.js';
import { getRouteForNextStep, useAuth } from '../context/AuthContext.jsx';

const COUNTRY_CODES = [
  { code: '+91', label: 'IN +91' },
  { code: '+1', label: 'US +1' },
  { code: '+44', label: 'UK +44' },
  { code: '+61', label: 'AU +61' },
  { code: '+971', label: 'AE +971' },
  { code: '+65', label: 'SG +65' },
  { code: '+49', label: 'DE +49' },
];

export function AuthPage() {
  const { creator, nextStep, loading, setSessionData } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('PHONE'); // PHONE | EMAIL
  const [countryCode, setCountryCode] = useState('+91');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');

  const [challenge, setChallenge] = useState(null); // { channel, identifier, maskedIdentifier, accountFlow }
  const [emailPendingInfo, setEmailPendingInfo] = useState(null);
  const [cooldown, setCooldown] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  useEffect(() => {
    if (!loading && creator) {
      navigate(getRouteForNextStep(nextStep, creator), { replace: true });
    }
  }, [loading, creator, nextStep, navigate]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleModeSwitch = (nextMode) => {
    setMode(nextMode);
    setChallenge(null);
    setEmailPendingInfo(null);
    setOtp('');
    setError('');
    setInfoMessage('');
  };

  const handleContinuePhone = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    const raw = phone.trim();
    if (!raw) {
      setError('Please enter your phone number.');
      return;
    }

    const fullPhone = raw.startsWith('+')
      ? raw
      : `${countryCode}${raw.replace(/^0+/, '').replace(/[\s()-]/g, '')}`;

    setSubmitting(true);
    try {
      const res = await authApi.continueWithPhone(fullPhone);
      setChallenge({
        channel: 'PHONE',
        identifier: fullPhone,
        maskedIdentifier: res.data.identifier,
        accountFlow: res.data.accountFlow,
      });
      setCooldown(res.data.resendCooldownSeconds || 60);
      setInfoMessage(res.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleContinueEmail = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setEmailPendingInfo(null);

    const trimmed = email.trim();
    if (!trimmed) {
      setError('Please enter your email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.continueWithEmail(trimmed);
      if (res.data.nextStep === 'OTP_VERIFICATION') {
        setChallenge({
          channel: 'EMAIL',
          identifier: trimmed,
          maskedIdentifier: res.data.identifier,
          accountFlow: res.data.accountFlow,
        });
        setCooldown(res.data.resendCooldownSeconds || 60);
        setInfoMessage(res.message);
      } else {
        setEmailPendingInfo({
          message: res.message,
          accountFlow: res.data.accountFlow,
          identifier: res.data.identifier,
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.verifyOtp({
        channel: challenge.channel,
        identifier: challenge.identifier,
        otp: otp.trim(),
      });
      setSessionData({
        creator: res.data.creator,
        nextStep: res.data.nextStep,
      });
      navigate(getRouteForNextStep(res.data.nextStep, res.data.creator), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (!challenge || cooldown > 0) return;
    setError('');
    setInfoMessage('');
    setSubmitting(true);

    try {
      const res = await authApi.resendOtp({
        channel: challenge.channel,
        identifier: challenge.identifier,
      });
      setCooldown(res.data.resendCooldownSeconds || 60);
      setInfoMessage(res.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-shell">
      <header className="topbar">
        <div className="brand-mark">
          <span className="brand-dot">P</span>
          <span>PurpleMerit</span>
        </div>
      </header>

      <main className="centered-container">
        <section className="card">
          {!challenge ? (
            <>
              <h1 className="title">Creator Sign In</h1>
              <p className="subtitle">
                Create or access your PurpleMerit creator account using your phone number or email.
              </p>

              <div className="tab-group" role="tablist" aria-label="Authentication method">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'PHONE'}
                  className={`tab-btn ${mode === 'PHONE' ? 'active' : ''}`}
                  onClick={() => handleModeSwitch('PHONE')}
                >
                  Continue with Phone
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'EMAIL'}
                  className={`tab-btn ${mode === 'EMAIL' ? 'active' : ''}`}
                  onClick={() => handleModeSwitch('EMAIL')}
                >
                  Continue with Email
                </button>
              </div>

              {error && <div className="alert alert-error">{error}</div>}
              {emailPendingInfo && (
                <div className="alert alert-info">
                  <strong>
                    {emailPendingInfo.accountFlow === 'NEW_ACCOUNT'
                      ? 'New Creator Account'
                      : 'Existing Creator Account'}
                  </strong>
                  <div>{emailPendingInfo.message}</div>
                </div>
              )}

              {mode === 'PHONE' ? (
                <form className="form-stack" onSubmit={handleContinuePhone}>
                  <div className="field">
                    <label className="field-label" htmlFor="phone-input">
                      Phone Number
                    </label>
                    <div className="phone-input-group">
                      <select
                        aria-label="Country code"
                        className="select-code"
                        value={countryCode}
                        onChange={(e) => setCountryCode(e.target.value)}
                      >
                        {COUNTRY_CODES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <input
                        id="phone-input"
                        type="tel"
                        className="input"
                        placeholder="98765 43210"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        autoComplete="tel"
                      />
                    </div>
                    <span className="field-hint">
                      We will send a 6-digit OTP (visible in your backend terminal while SMS_PROVIDER=dev).
                    </span>
                  </div>

                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? 'Sending code...' : 'Continue with Phone'}
                  </button>
                </form>
              ) : (
                <form className="form-stack" onSubmit={handleContinueEmail}>
                  <div className="field">
                    <label className="field-label" htmlFor="email-input">
                      Email Address
                    </label>
                    <input
                      id="email-input"
                      type="email"
                      className="input"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                    />
                  </div>

                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? 'Continuing...' : 'Continue with Email'}
                  </button>
                </form>
              )}
            </>
          ) : (
            <>
              <h1 className="title">Enter verification code</h1>
              <p className="subtitle">
                {challenge.accountFlow === 'NEW_ACCOUNT'
                  ? 'Welcome! Verify your code to create your creator account.'
                  : 'Welcome back! Verify your code to sign in.'}{' '}
                Sent to <strong>{challenge.maskedIdentifier}</strong>.
              </p>

              {error && <div className="alert alert-error">{error}</div>}
              {infoMessage && <div className="alert alert-success">{infoMessage}</div>}

              <form className="form-stack" onSubmit={handleVerifyOtp}>
                <div className="field">
                  <label className="field-label" htmlFor="otp-input">
                    6-Digit Verification Code
                  </label>
                  <input
                    id="otp-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    className="input"
                    placeholder="123456"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    autoFocus
                  />
                </div>

                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Verifying...' : 'Verify & Continue'}
                </button>

                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      setChallenge(null);
                      setOtp('');
                      setError('');
                      setInfoMessage('');
                    }}
                  >
                    Change {challenge.channel === 'PHONE' ? 'number' : 'email'}
                  </button>

                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={submitting || cooldown > 0}
                    onClick={handleResendOtp}
                  >
                    {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
