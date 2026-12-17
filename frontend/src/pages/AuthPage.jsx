import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Eye, EyeOff, Sparkles } from 'lucide-react';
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

const VIEWS = {
  ENTRY: 'ENTRY',
  CREATE_PASSWORD: 'CREATE_PASSWORD',
  LOGIN_PASSWORD: 'LOGIN_PASSWORD',
  OTP_VERIFY: 'OTP_VERIFY',
  FORGOT_REQUEST: 'FORGOT_REQUEST',
  FORGOT_VERIFY: 'FORGOT_VERIFY',
  FORGOT_RESET: 'FORGOT_RESET',
};

function getPasswordChecks(pw = '') {
  return {
    minLength: pw.length >= 8,
    hasUppercase: /[A-Z]/.test(pw),
    hasLowercase: /[a-z]/.test(pw),
    hasNumber: /\d/.test(pw),
  };
}

function mapApiFieldErrors(err) {
  const mapped = {};
  const list = err?.data?.errors;
  if (Array.isArray(list)) {
    for (const item of list) {
      if (item?.field && item?.message && !mapped[item.field]) {
        mapped[item.field] = item.message;
      }
    }
  }
  return mapped;
}

export function AuthPage() {
  const { creator, nextStep, loading, setSessionData } = useAuth();
  const navigate = useNavigate();

  const [view, setView] = useState(VIEWS.ENTRY);
  const [channel, setChannel] = useState('EMAIL'); // EMAIL | PHONE
  const [countryCode, setCountryCode] = useState('+91');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  const [activeIdentifier, setActiveIdentifier] = useState('');
  const [maskedIdentifier, setMaskedIdentifier] = useState('');
  const [accountFlow, setAccountFlow] = useState('NEW_ACCOUNT');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [cooldown, setCooldown] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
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

  const clearFeedback = () => {
    setError('');
    setFieldErrors({});
    setInfoMessage('');
  };

  const resolveRawIdentifier = () => {
    if (channel === 'EMAIL') {
      return email.trim();
    }
    const raw = phone.trim();
    if (!raw) return '';
    return raw.startsWith('+')
      ? raw
      : `${countryCode}${raw.replace(/^0+/, '').replace(/[\s()-]/g, '')}`;
  };

  const handleChannelSwitch = (nextChannel) => {
    setChannel(nextChannel);
    clearFeedback();
  };

  const handleIdentifySubmit = async (e) => {
    e.preventDefault();
    clearFeedback();

    const identifier = resolveRawIdentifier();
    if (!identifier) {
      setFieldErrors({
        identifier:
          channel === 'EMAIL'
            ? 'Please enter your email address.'
            : 'Please enter your phone number.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.identifyAccount({ channel, identifier });
      setActiveIdentifier(identifier);
      setMaskedIdentifier(res.data.identifier);
      setAccountFlow(res.data.accountFlow);
      setPassword('');
      setConfirmPassword('');
      setShowPassword(false);
      setShowConfirmPassword(false);

      if (!res.data.isNewCreator && res.data.hasPassword) {
        setView(VIEWS.LOGIN_PASSWORD);
      } else {
        setView(VIEWS.CREATE_PASSWORD);
      }
    } catch (err) {
      setFieldErrors(mapApiFieldErrors(err));
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreatePasswordSubmit = async (e) => {
    e.preventDefault();
    clearFeedback();

    const checks = getPasswordChecks(password);
    const localErrors = {};
    if (!checks.minLength || !checks.hasUppercase || !checks.hasLowercase || !checks.hasNumber) {
      localErrors.password =
        'Password must be at least 8 characters with uppercase, lowercase, and a number.';
    }
    if (password !== confirmPassword) {
      localErrors.confirmPassword = 'Passwords do not match.';
    }
    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.registerWithPassword({
        channel,
        identifier: activeIdentifier,
        password,
        confirmPassword,
      });
      setOtp('');
      setCooldown(res.data.resendCooldownSeconds || 60);
      setInfoMessage(res.message);
      setView(VIEWS.OTP_VERIFY);
    } catch (err) {
      setFieldErrors(mapApiFieldErrors(err));
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordLoginSubmit = async (e) => {
    e.preventDefault();
    clearFeedback();

    if (!password) {
      setFieldErrors({ password: 'Please enter your password.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.loginWithPassword({
        channel,
        identifier: activeIdentifier,
        password,
      });
      setSessionData({
        creator: res.data.creator,
        nextStep: res.data.nextStep,
      });
      navigate(getRouteForNextStep(res.data.nextStep, res.data.creator), { replace: true });
    } catch (err) {
      const mapped = mapApiFieldErrors(err);
      if (err.status === 401 && !mapped.password) {
        mapped.password = err.message;
      }
      setFieldErrors(mapped);
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSwitchToOtpSignIn = async () => {
    clearFeedback();
    setSubmitting(true);
    try {
      const res =
        channel === 'PHONE'
          ? await authApi.continueWithPhone(activeIdentifier)
          : await authApi.continueWithEmail(activeIdentifier);

      if (res.data.nextStep === 'OTP_VERIFICATION') {
        setOtp('');
        setCooldown(res.data.resendCooldownSeconds || 60);
        setInfoMessage(res.message);
        setView(VIEWS.OTP_VERIFY);
      } else {
        setError(res.message);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifySignupOtp = async (e) => {
    e.preventDefault();
    clearFeedback();

    if (!/^\d{6}$/.test(otp.trim())) {
      setFieldErrors({ otp: 'Please enter the 6-digit verification code.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.verifyOtp({
        channel,
        identifier: activeIdentifier,
        otp: otp.trim(),
      });
      setSessionData({
        creator: res.data.creator,
        nextStep: res.data.nextStep,
      });
      navigate(getRouteForNextStep(res.data.nextStep, res.data.creator), { replace: true });
    } catch (err) {
      setFieldErrors({ otp: err.message });
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendSignupOtp = async () => {
    if (cooldown > 0) return;
    clearFeedback();
    setSubmitting(true);
    try {
      const res = await authApi.resendOtp({
        channel,
        identifier: activeIdentifier,
      });
      setCooldown(res.data.resendCooldownSeconds || 60);
      setInfoMessage(res.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenForgotPassword = () => {
    clearFeedback();
    setOtp('');
    setResetToken('');
    setView(VIEWS.FORGOT_REQUEST);
  };

  const handleForgotRequestSubmit = async (e) => {
    e.preventDefault();
    clearFeedback();

    const identifier = activeIdentifier || resolveRawIdentifier();
    if (!identifier) {
      setFieldErrors({ identifier: 'Please enter your registered email or phone number.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.forgotPassword({ channel, identifier });
      setActiveIdentifier(identifier);
      setMaskedIdentifier(res.data.identifier);
      setOtp('');
      setCooldown(res.data.resendCooldownSeconds || 60);
      setInfoMessage(res.message);
      setView(VIEWS.FORGOT_VERIFY);
    } catch (err) {
      setFieldErrors(mapApiFieldErrors(err));
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendForgotCode = async () => {
    if (cooldown > 0) return;
    clearFeedback();
    setSubmitting(true);
    try {
      const res = await authApi.resendForgotPassword({
        channel,
        identifier: activeIdentifier,
      });
      setCooldown(res.data.resendCooldownSeconds || 60);
      setInfoMessage(res.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyForgotCode = async (e) => {
    e.preventDefault();
    clearFeedback();

    if (!/^\d{6}$/.test(otp.trim())) {
      setFieldErrors({ otp: 'Please enter the 6-digit reset code.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.verifyForgotPassword({
        channel,
        identifier: activeIdentifier,
        otp: otp.trim(),
      });
      setResetToken(res.data.resetToken);
      setPassword('');
      setConfirmPassword('');
      setInfoMessage(res.message);
      setView(VIEWS.FORGOT_RESET);
    } catch (err) {
      setFieldErrors({ otp: err.message });
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    clearFeedback();

    const checks = getPasswordChecks(password);
    const localErrors = {};
    if (!checks.minLength || !checks.hasUppercase || !checks.hasLowercase || !checks.hasNumber) {
      localErrors.password =
        'Password must be at least 8 characters with uppercase, lowercase, and a number.';
    }
    if (password !== confirmPassword) {
      localErrors.confirmPassword = 'Passwords do not match.';
    }
    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.resetPassword({
        resetToken,
        password,
        confirmPassword,
      });
      setResetToken('');
      setPassword('');
      setConfirmPassword('');
      setInfoMessage(res.message);
      setView(VIEWS.LOGIN_PASSWORD);
    } catch (err) {
      setFieldErrors(mapApiFieldErrors(err));
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const passwordChecks = getPasswordChecks(password);

  return (
    <div className="page-shell">
      <header className="topbar">
        <div className="brand-mark">
          <span className="brand-dot">C</span>
          <span>Creatorly</span>
        </div>
      </header>

      <main className="centered-container">
        <section className="card">
          {view === VIEWS.ENTRY && (
            <>
              <div className="auth-hero-badge">
                <Sparkles size={14} />
                <span>Creator Platform</span>
              </div>
              <h1 className="title">Welcome to Creatorly</h1>
              <p className="subtitle">
                Sign up or sign in to build your creator website, share exclusive content, and
                manage your audience.
              </p>

              <div className="tab-group" role="tablist" aria-label="Authentication method">
                <button
                  type="button"
                  role="tab"
                  aria-selected={channel === 'EMAIL'}
                  className={`tab-btn ${channel === 'EMAIL' ? 'active' : ''}`}
                  onClick={() => handleChannelSwitch('EMAIL')}
                >
                  Continue with Email
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={channel === 'PHONE'}
                  className={`tab-btn ${channel === 'PHONE' ? 'active' : ''}`}
                  onClick={() => handleChannelSwitch('PHONE')}
                >
                  Continue with Phone
                </button>
              </div>

              {error && <div className="alert alert-error">{error}</div>}

              <form className="form-stack" onSubmit={handleIdentifySubmit} noValidate>
                {channel === 'EMAIL' ? (
                  <div className="field">
                    <label className="field-label" htmlFor="email-input">
                      Email Address
                    </label>
                    <input
                      id="email-input"
                      type="email"
                      className={`input ${fieldErrors.identifier ? 'input-error' : ''}`}
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (fieldErrors.identifier) clearFeedback();
                      }}
                      autoComplete="email"
                    />
                    {fieldErrors.identifier && (
                      <span className="field-error-text">{fieldErrors.identifier}</span>
                    )}
                  </div>
                ) : (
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
                        className={`input ${fieldErrors.identifier ? 'input-error' : ''}`}
                        placeholder="98765 43210"
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value);
                          if (fieldErrors.identifier) clearFeedback();
                        }}
                        autoComplete="tel"
                      />
                    </div>
                    {fieldErrors.identifier && (
                      <span className="field-error-text">{fieldErrors.identifier}</span>
                    )}
                  </div>
                )}

                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting
                    ? 'Checking account...'
                    : channel === 'EMAIL'
                      ? 'Continue with Email'
                      : 'Continue with Phone'}
                </button>
              </form>
            </>
          )}

          {view === VIEWS.CREATE_PASSWORD && (
            <>
              <button
                type="button"
                className="link-btn"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  marginBottom: '14px',
                }}
                onClick={() => {
                  clearFeedback();
                  setView(VIEWS.ENTRY);
                }}
              >
                <ArrowLeft size={15} />
                <span>Back</span>
              </button>

              <h1 className="title">
                {accountFlow === 'NEW_ACCOUNT' ? 'Create your password' : 'Set your password'}
              </h1>
              <p className="subtitle">
                {accountFlow === 'NEW_ACCOUNT'
                  ? 'Finish setting up your creator account credentials.'
                  : 'Add a password to secure your existing creator account.'}
              </p>

              <div className="identifier-pill">
                <span>{maskedIdentifier}</span>
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => {
                    clearFeedback();
                    setView(VIEWS.ENTRY);
                  }}
                >
                  Change
                </button>
              </div>

              {error && <div className="alert alert-error">{error}</div>}

              <form className="form-stack" onSubmit={handleCreatePasswordSubmit} noValidate>
                <div className="field">
                  <label className="field-label" htmlFor="create-password">
                    Password
                  </label>
                  <div className="input-wrap">
                    <input
                      id="create-password"
                      type={showPassword ? 'text' : 'password'}
                      className={`input input-with-toggle ${fieldErrors.password ? 'input-error' : ''}`}
                      placeholder="Create a strong password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((v) => !v)}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <span className="field-error-text">{fieldErrors.password}</span>
                  )}
                </div>

                <div className="pw-rules" aria-label="Password requirements">
                  <span className={`pw-rule ${passwordChecks.minLength ? 'met' : ''}`}>
                    <Check size={13} /> 8+ characters
                  </span>
                  <span className={`pw-rule ${passwordChecks.hasUppercase ? 'met' : ''}`}>
                    <Check size={13} /> Uppercase (A-Z)
                  </span>
                  <span className={`pw-rule ${passwordChecks.hasLowercase ? 'met' : ''}`}>
                    <Check size={13} /> Lowercase (a-z)
                  </span>
                  <span className={`pw-rule ${passwordChecks.hasNumber ? 'met' : ''}`}>
                    <Check size={13} /> Number (0-9)
                  </span>
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="confirm-password">
                    Confirm Password
                  </label>
                  <div className="input-wrap">
                    <input
                      id="confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      className={`input input-with-toggle ${fieldErrors.confirmPassword ? 'input-error' : ''}`}
                      placeholder="Re-enter your password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowConfirmPassword((v) => !v)}
                    >
                      {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {fieldErrors.confirmPassword && (
                    <span className="field-error-text">{fieldErrors.confirmPassword}</span>
                  )}
                </div>

                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Creating account...' : 'Continue'}
                </button>
              </form>
            </>
          )}

          {view === VIEWS.LOGIN_PASSWORD && (
            <>
              <button
                type="button"
                className="link-btn"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  marginBottom: '14px',
                }}
                onClick={() => {
                  clearFeedback();
                  setView(VIEWS.ENTRY);
                }}
              >
                <ArrowLeft size={15} />
                <span>Back</span>
              </button>

              <h1 className="title">Enter your password</h1>
              <p className="subtitle">Welcome back! Sign in to your Creatorly creator account.</p>

              <div className="identifier-pill">
                <span>{maskedIdentifier}</span>
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => {
                    clearFeedback();
                    setView(VIEWS.ENTRY);
                  }}
                >
                  Change
                </button>
              </div>

              {error && <div className="alert alert-error">{error}</div>}
              {infoMessage && <div className="alert alert-success">{infoMessage}</div>}

              <form className="form-stack" onSubmit={handlePasswordLoginSubmit} noValidate>
                <div className="field">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <label className="field-label" htmlFor="login-password">
                      Password
                    </label>
                    <button
                      type="button"
                      className="link-btn"
                      onClick={handleOpenForgotPassword}
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="input-wrap">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      className={`input input-with-toggle ${fieldErrors.password ? 'input-error' : ''}`}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrors.password) clearFeedback();
                      }}
                      autoComplete="current-password"
                      autoFocus
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((v) => !v)}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <span className="field-error-text">{fieldErrors.password}</span>
                  )}
                </div>

                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Signing in...' : 'Sign In'}
                </button>

                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={submitting}
                  onClick={handleSwitchToOtpSignIn}
                >
                  Sign in with 6-digit OTP instead
                </button>
              </form>
            </>
          )}

          {view === VIEWS.OTP_VERIFY && (
            <>
              <h1 className="title">Verify your {channel === 'PHONE' ? 'phone' : 'email'}</h1>
              <p className="subtitle">
                Enter the 6-digit verification code sent to <strong>{maskedIdentifier}</strong>.
              </p>

              {error && <div className="alert alert-error">{error}</div>}
              {infoMessage && <div className="alert alert-success">{infoMessage}</div>}

              <form className="form-stack" onSubmit={handleVerifySignupOtp} noValidate>
                <div className="field">
                  <label className="field-label" htmlFor="otp-input">
                    6-Digit Verification Code
                  </label>
                  <input
                    id="otp-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    className={`input ${fieldErrors.otp ? 'input-error' : ''}`}
                    placeholder="123456"
                    value={otp}
                    onChange={(e) => {
                      setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                      if (fieldErrors.otp) clearFeedback();
                    }}
                    autoFocus
                  />
                  {fieldErrors.otp && <span className="field-error-text">{fieldErrors.otp}</span>}
                </div>

                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Verifying...' : 'Verify & Continue'}
                </button>

                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      clearFeedback();
                      setView(VIEWS.ENTRY);
                    }}
                  >
                    Change {channel === 'PHONE' ? 'number' : 'email'}
                  </button>

                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={submitting || cooldown > 0}
                    onClick={handleResendSignupOtp}
                  >
                    {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
                  </button>
                </div>
              </form>
            </>
          )}

          {view === VIEWS.FORGOT_REQUEST && (
            <>
              <button
                type="button"
                className="link-btn"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  marginBottom: '14px',
                }}
                onClick={() => {
                  clearFeedback();
                  setView(VIEWS.LOGIN_PASSWORD);
                }}
              >
                <ArrowLeft size={15} />
                <span>Back to Sign In</span>
              </button>

              <h1 className="title">Forgot password?</h1>
              <p className="subtitle">
                Enter your registered {channel === 'EMAIL' ? 'email address' : 'phone number'} and
                we&apos;ll send a 6-digit reset code.
              </p>

              {error && <div className="alert alert-error">{error}</div>}

              <form className="form-stack" onSubmit={handleForgotRequestSubmit} noValidate>
                <div className="field">
                  <label className="field-label" htmlFor="forgot-identifier">
                    {channel === 'EMAIL' ? 'Email Address' : 'Phone Number'}
                  </label>
                  <input
                    id="forgot-identifier"
                    type={channel === 'EMAIL' ? 'email' : 'tel'}
                    className={`input ${fieldErrors.identifier ? 'input-error' : ''}`}
                    value={activeIdentifier}
                    onChange={(e) => setActiveIdentifier(e.target.value)}
                  />
                  {fieldErrors.identifier && (
                    <span className="field-error-text">{fieldErrors.identifier}</span>
                  )}
                </div>

                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Sending reset code...' : 'Send Reset Code'}
                </button>
              </form>
            </>
          )}

          {view === VIEWS.FORGOT_VERIFY && (
            <>
              <h1 className="title">Check your {channel === 'EMAIL' ? 'email' : 'phone'}</h1>
              <p className="subtitle">
                Enter the 6-digit reset code sent to <strong>{maskedIdentifier}</strong>.
              </p>

              {error && <div className="alert alert-error">{error}</div>}
              {infoMessage && <div className="alert alert-success">{infoMessage}</div>}

              <form className="form-stack" onSubmit={handleVerifyForgotCode} noValidate>
                <div className="field">
                  <label className="field-label" htmlFor="reset-otp-input">
                    6-Digit Reset Code
                  </label>
                  <input
                    id="reset-otp-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    className={`input ${fieldErrors.otp ? 'input-error' : ''}`}
                    placeholder="123456"
                    value={otp}
                    onChange={(e) => {
                      setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                      if (fieldErrors.otp) clearFeedback();
                    }}
                    autoFocus
                  />
                  {fieldErrors.otp && <span className="field-error-text">{fieldErrors.otp}</span>}
                </div>

                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Verifying code...' : 'Verify Reset Code'}
                </button>

                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      clearFeedback();
                      setView(VIEWS.FORGOT_REQUEST);
                    }}
                  >
                    Back
                  </button>

                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={submitting || cooldown > 0}
                    onClick={handleResendForgotCode}
                  >
                    {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend Code'}
                  </button>
                </div>
              </form>
            </>
          )}

          {view === VIEWS.FORGOT_RESET && (
            <>
              <h1 className="title">Set a new password</h1>
              <p className="subtitle">
                Choose a strong new password for <strong>{maskedIdentifier}</strong>.
              </p>

              {error && <div className="alert alert-error">{error}</div>}
              {infoMessage && <div className="alert alert-success">{infoMessage}</div>}

              <form className="form-stack" onSubmit={handleResetPasswordSubmit} noValidate>
                <div className="field">
                  <label className="field-label" htmlFor="new-password">
                    New Password
                  </label>
                  <div className="input-wrap">
                    <input
                      id="new-password"
                      type={showPassword ? 'text' : 'password'}
                      className={`input input-with-toggle ${fieldErrors.password ? 'input-error' : ''}`}
                      placeholder="Enter new password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                      autoFocus
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((v) => !v)}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <span className="field-error-text">{fieldErrors.password}</span>
                  )}
                </div>

                <div className="pw-rules">
                  <span className={`pw-rule ${passwordChecks.minLength ? 'met' : ''}`}>
                    <Check size={13} /> 8+ characters
                  </span>
                  <span className={`pw-rule ${passwordChecks.hasUppercase ? 'met' : ''}`}>
                    <Check size={13} /> Uppercase (A-Z)
                  </span>
                  <span className={`pw-rule ${passwordChecks.hasLowercase ? 'met' : ''}`}>
                    <Check size={13} /> Lowercase (a-z)
                  </span>
                  <span className={`pw-rule ${passwordChecks.hasNumber ? 'met' : ''}`}>
                    <Check size={13} /> Number (0-9)
                  </span>
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="confirm-new-password">
                    Confirm New Password
                  </label>
                  <div className="input-wrap">
                    <input
                      id="confirm-new-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      className={`input input-with-toggle ${fieldErrors.confirmPassword ? 'input-error' : ''}`}
                      placeholder="Re-enter new password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowConfirmPassword((v) => !v)}
                    >
                      {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {fieldErrors.confirmPassword && (
                    <span className="field-error-text">{fieldErrors.confirmPassword}</span>
                  )}
                </div>

                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Updating password...' : 'Update Password'}
                </button>
              </form>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
