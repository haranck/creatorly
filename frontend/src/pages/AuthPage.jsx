import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Eye, EyeOff, Users } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import * as authApi from '../api/auth.api.js';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { Dropdown } from '../components/ui/Dropdown.jsx';
import { FormField } from '../components/ui/FormField.jsx';
import { Input } from '../components/ui/Input.jsx';
import { Navbar } from '../components/ui/Navbar.jsx';
import { getRouteForNextStep, useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

const COUNTRY_CODES = [
  { value: '+91', label: 'IN +91' },
  { value: '+1', label: 'US +1' },
  { value: '+44', label: 'UK +44' },
  { value: '+61', label: 'AU +61' },
  { value: '+971', label: 'AE +971' },
  { value: '+65', label: 'SG +65' },
  { value: '+49', label: 'DE +49' },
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

export function AuthPage({ initialView = VIEWS.ENTRY }) {
  const { creator, nextStep, loading, setSessionData } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [view, setView] = useState(initialView);
  const [channel, setChannel] = useState('EMAIL');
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
    setView(initialView);
  }, [initialView]);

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
      showToast('Signed in to Creatorly', 'success');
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
      showToast('Account verified', 'success');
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
      showToast('New verification code sent', 'success');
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
      showToast('Reset code resent', 'success');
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
      showToast('Password updated. Sign in with your new password.', 'success');
      setView(activeIdentifier ? VIEWS.LOGIN_PASSWORD : VIEWS.ENTRY);
    } catch (err) {
      setFieldErrors(mapApiFieldErrors(err));
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const passwordChecks = getPasswordChecks(password);

  const renderIdentifierPill = () => (
    <div className="mb-5 flex items-center justify-between rounded-[10px] border border-[#E5E0D6] bg-[#F7F4ED] px-3.5 py-2.5 text-sm">
      <span className="truncate font-medium text-[#171717]">{maskedIdentifier}</span>
      <button
        type="button"
        onClick={() => {
          clearFeedback();
          setView(VIEWS.ENTRY);
        }}
        className="ml-3 shrink-0 text-xs font-semibold text-[#171717] underline underline-offset-4 hover:text-[#242424]"
      >
        Change
      </button>
    </div>
  );

  const renderBackLink = (label, targetView) => (
    <button
      type="button"
      onClick={() => {
        clearFeedback();
        setView(targetView);
      }}
      className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#8A877F] transition-colors hover:text-[#171717]"
    >
      <ArrowLeft size={14} />
      <span>{label}</span>
    </button>
  );

  const renderPasswordChecklist = () => (
    <div
      className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-[10px] border border-[#E5E0D6] bg-[#F7F4ED]/70 px-3.5 py-3"
      aria-label="Password requirements"
    >
      {[
        { key: 'minLength', label: '8+ characters' },
        { key: 'hasUppercase', label: 'Uppercase (A-Z)' },
        { key: 'hasLowercase', label: 'Lowercase (a-z)' },
        { key: 'hasNumber', label: 'Number (0-9)' },
      ].map((rule) => {
        const met = passwordChecks[rule.key];
        return (
          <span
            key={rule.key}
            className={`inline-flex items-center gap-1.5 text-xs ${
              met ? 'font-medium text-[#171717]' : 'text-[#8A877F]'
            }`}
          >
            <span
              className={`inline-flex h-4 w-4 items-center justify-center rounded-full ${
                met ? 'bg-[#E8DDCA] text-[#171717]' : 'bg-[#E5E0D6]/70 text-[#8A877F]'
              }`}
            >
              <Check size={10} strokeWidth={2.5} />
            </span>
            <span>{rule.label}</span>
          </span>
        );
      })}
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F4ED]">
      <Navbar
        rightSlot={
          <Link to="/creators">
            <Button variant="secondary" size="sm">
              <Users size={14} />
              <span>Browse Creators</span>
            </Button>
          </Link>
        }
      />

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:py-14">
        <div className="w-full max-w-[440px]">
          <Card>
            {view === VIEWS.ENTRY && (
              <>
                <span className="mb-4 inline-flex items-center rounded-md border border-[#E5E0D6] bg-[#E8DDCA]/60 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#171717]">
                  Creator Studio
                </span>
                <h1 className="text-2xl font-semibold tracking-tight text-[#171717]">
                  Welcome to Creatorly
                </h1>
                <p className="mt-1.5 text-sm leading-relaxed text-[#8A877F]">
                  Sign up or sign in to build your creator website, publish exclusive posts, and
                  grow your audience.
                </p>

                <div
                  className="my-6 grid grid-cols-2 gap-1 rounded-[10px] border border-[#E5E0D6] bg-[#F7F4ED] p-1"
                  role="tablist"
                  aria-label="Authentication method"
                >
                  {[
                    { id: 'EMAIL', label: 'Continue with Email' },
                    { id: 'PHONE', label: 'Continue with Phone' },
                  ].map((tab) => {
                    const active = channel === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => handleChannelSwitch(tab.id)}
                        className={`rounded-lg px-3 py-2 text-xs font-semibold transition-all sm:text-[13px] ${
                          active
                            ? 'bg-[#FCFBF8] text-[#171717] shadow-[0_1px_2px_rgba(23,23,23,0.06)]'
                            : 'text-[#8A877F] hover:text-[#171717]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {error && (
                  <div className="mb-4 rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-xs font-medium text-[#b91c1c]">
                    {error}
                  </div>
                )}

                <form className="flex flex-col gap-4" onSubmit={handleIdentifySubmit} noValidate>
                  {channel === 'EMAIL' ? (
                    <FormField
                      label="Email Address"
                      htmlFor="email-input"
                      error={fieldErrors.identifier}
                    >
                      <Input
                        id="email-input"
                        type="email"
                        placeholder="you@example.com"
                        value={email}
                        error={Boolean(fieldErrors.identifier)}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (fieldErrors.identifier) clearFeedback();
                        }}
                        autoComplete="email"
                      />
                    </FormField>
                  ) : (
                    <FormField
                      label="Phone Number"
                      htmlFor="phone-input"
                      error={fieldErrors.identifier}
                    >
                      <div className="flex gap-2">
                        <Dropdown
                          ariaLabel="Country code"
                          options={COUNTRY_CODES}
                          value={countryCode}
                          onChange={setCountryCode}
                        />
                        <div className="flex-1">
                          <Input
                            id="phone-input"
                            type="tel"
                            placeholder="98765 43210"
                            value={phone}
                            error={Boolean(fieldErrors.identifier)}
                            onChange={(e) => {
                              setPhone(e.target.value);
                              if (fieldErrors.identifier) clearFeedback();
                            }}
                            autoComplete="tel"
                          />
                        </div>
                      </div>
                    </FormField>
                  )}

                  <Button type="submit" fullWidth loading={submitting}>
                    {channel === 'EMAIL' ? 'Continue with Email' : 'Continue with Phone'}
                  </Button>
                </form>
              </>
            )}

            {view === VIEWS.CREATE_PASSWORD && (
              <>
                {renderBackLink('Back', VIEWS.ENTRY)}
                <h1 className="text-2xl font-semibold tracking-tight text-[#171717]">
                  {accountFlow === 'NEW_ACCOUNT' ? 'Create your password' : 'Set your password'}
                </h1>
                <p className="mt-1.5 mb-5 text-sm text-[#8A877F]">
                  {accountFlow === 'NEW_ACCOUNT'
                    ? 'Set a password to protect your new Creatorly account.'
                    : 'Secure your existing account with a password.'}
                </p>

                {renderIdentifierPill()}

                {error && (
                  <div className="mb-4 rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-xs font-medium text-[#b91c1c]">
                    {error}
                  </div>
                )}

                <form className="flex flex-col gap-4" onSubmit={handleCreatePasswordSubmit} noValidate>
                  <FormField
                    label="Password"
                    htmlFor="create-password"
                    error={fieldErrors.password}
                  >
                    <Input
                      id="create-password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Create a strong password"
                      value={password}
                      error={Boolean(fieldErrors.password)}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                      suffix={
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="rounded p-1 text-[#8A877F] hover:text-[#171717]"
                        >
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      }
                    />
                  </FormField>

                  {renderPasswordChecklist()}

                  <FormField
                    label="Confirm Password"
                    htmlFor="confirm-password"
                    error={fieldErrors.confirmPassword}
                  >
                    <Input
                      id="confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      placeholder="Re-enter your password"
                      value={confirmPassword}
                      error={Boolean(fieldErrors.confirmPassword)}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                      suffix={
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((v) => !v)}
                          aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                          className="rounded p-1 text-[#8A877F] hover:text-[#171717]"
                        >
                          {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      }
                    />
                  </FormField>

                  <Button type="submit" fullWidth loading={submitting}>
                    Continue
                  </Button>
                </form>
              </>
            )}

            {view === VIEWS.LOGIN_PASSWORD && (
              <>
                {renderBackLink('Back', VIEWS.ENTRY)}
                <h1 className="text-2xl font-semibold tracking-tight text-[#171717]">
                  Enter your password
                </h1>
                <p className="mt-1.5 mb-5 text-sm text-[#8A877F]">
                  Welcome back. Sign in to continue to your workspace.
                </p>

                {renderIdentifierPill()}

                {error && (
                  <div className="mb-4 rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-xs font-medium text-[#b91c1c]">
                    {error}
                  </div>
                )}
                {infoMessage && (
                  <div className="mb-4 rounded-[10px] border border-[#E5E0D6] bg-[#E8DDCA]/55 px-3.5 py-2.5 text-xs font-medium text-[#171717]">
                    {infoMessage}
                  </div>
                )}

                <form className="flex flex-col gap-4" onSubmit={handlePasswordLoginSubmit} noValidate>
                  <FormField
                    label="Password"
                    htmlFor="login-password"
                    error={fieldErrors.password}
                    action={
                      <button
                        type="button"
                        onClick={handleOpenForgotPassword}
                        className="text-xs font-medium text-[#171717] underline underline-offset-4 hover:text-[#242424]"
                      >
                        Forgot password?
                      </button>
                    }
                  >
                    <Input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Enter your password"
                      value={password}
                      error={Boolean(fieldErrors.password)}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrors.password) clearFeedback();
                      }}
                      autoComplete="current-password"
                      autoFocus
                      suffix={
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="rounded p-1 text-[#8A877F] hover:text-[#171717]"
                        >
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      }
                    />
                  </FormField>

                  <Button type="submit" fullWidth loading={submitting}>
                    Sign In
                  </Button>

                  <Button
                    type="button"
                    variant="secondary"
                    fullWidth
                    disabled={submitting}
                    onClick={handleSwitchToOtpSignIn}
                  >
                    Sign in with 6-digit OTP instead
                  </Button>
                </form>
              </>
            )}

            {view === VIEWS.OTP_VERIFY && (
              <>
                <h1 className="text-2xl font-semibold tracking-tight text-[#171717]">
                  Verify your {channel === 'PHONE' ? 'phone' : 'email'}
                </h1>
                <p className="mt-1.5 mb-5 text-sm text-[#8A877F]">
                  Enter the 6-digit verification code sent to{' '}
                  <strong className="font-semibold text-[#171717]">{maskedIdentifier}</strong>.
                </p>

                {error && (
                  <div className="mb-4 rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-xs font-medium text-[#b91c1c]">
                    {error}
                  </div>
                )}
                {infoMessage && (
                  <div className="mb-4 rounded-[10px] border border-[#E5E0D6] bg-[#E8DDCA]/55 px-3.5 py-2.5 text-xs font-medium text-[#171717]">
                    {infoMessage}
                  </div>
                )}

                <form className="flex flex-col gap-4" onSubmit={handleVerifySignupOtp} noValidate>
                  <FormField
                    label="6-Digit Verification Code"
                    htmlFor="otp-input"
                    error={fieldErrors.otp}
                  >
                    <Input
                      id="otp-input"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="123456"
                      className="text-center text-base font-semibold tracking-[0.25em]"
                      value={otp}
                      error={Boolean(fieldErrors.otp)}
                      onChange={(e) => {
                        setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                        if (fieldErrors.otp) clearFeedback();
                      }}
                      autoFocus
                    />
                  </FormField>

                  <Button type="submit" fullWidth loading={submitting}>
                    Verify & Continue
                  </Button>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        clearFeedback();
                        setView(VIEWS.ENTRY);
                      }}
                    >
                      Change {channel === 'PHONE' ? 'number' : 'email'}
                    </Button>

                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={submitting || cooldown > 0}
                      onClick={handleResendSignupOtp}
                    >
                      {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
                    </Button>
                  </div>
                </form>
              </>
            )}

            {view === VIEWS.FORGOT_REQUEST && (
              <>
                {renderBackLink(
                  'Back to login',
                  activeIdentifier ? VIEWS.LOGIN_PASSWORD : VIEWS.ENTRY
                )}
                <h1 className="text-2xl font-semibold tracking-tight text-[#171717]">
                  Forgot password
                </h1>
                <p className="mt-1.5 mb-5 text-sm leading-relaxed text-[#8A877F]">
                  Enter your registered email address or phone number and we&apos;ll send a 6-digit
                  verification code to reset your password.
                </p>

                {!activeIdentifier && (
                  <div
                    className="mb-5 grid grid-cols-2 gap-1 rounded-[10px] border border-[#E5E0D6] bg-[#F7F4ED] p-1"
                    role="tablist"
                    aria-label="Reset channel"
                  >
                    {[
                      { id: 'EMAIL', label: 'Email' },
                      { id: 'PHONE', label: 'Phone' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => handleChannelSwitch(tab.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                          channel === tab.id
                            ? 'bg-[#FCFBF8] text-[#171717] shadow-xs'
                            : 'text-[#8A877F] hover:text-[#171717]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                )}

                {error && (
                  <div className="mb-4 rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-xs font-medium text-[#b91c1c]">
                    {error}
                  </div>
                )}

                <form className="flex flex-col gap-4" onSubmit={handleForgotRequestSubmit} noValidate>
                  {activeIdentifier ? (
                    <FormField
                      label={channel === 'EMAIL' ? 'Email Address' : 'Phone Number'}
                      htmlFor="forgot-identifier"
                      error={fieldErrors.identifier}
                    >
                      <Input
                        id="forgot-identifier"
                        type={channel === 'EMAIL' ? 'email' : 'tel'}
                        value={activeIdentifier}
                        error={Boolean(fieldErrors.identifier)}
                        onChange={(e) => setActiveIdentifier(e.target.value)}
                      />
                    </FormField>
                  ) : channel === 'EMAIL' ? (
                    <FormField
                      label="Email Address"
                      htmlFor="forgot-email"
                      error={fieldErrors.identifier}
                    >
                      <Input
                        id="forgot-email"
                        type="email"
                        placeholder="you@example.com"
                        value={email}
                        error={Boolean(fieldErrors.identifier)}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </FormField>
                  ) : (
                    <FormField
                      label="Phone Number"
                      htmlFor="forgot-phone"
                      error={fieldErrors.identifier}
                    >
                      <div className="flex gap-2">
                        <Dropdown
                          ariaLabel="Country code"
                          options={COUNTRY_CODES}
                          value={countryCode}
                          onChange={setCountryCode}
                        />
                        <div className="flex-1">
                          <Input
                            id="forgot-phone"
                            type="tel"
                            placeholder="98765 43210"
                            value={phone}
                            error={Boolean(fieldErrors.identifier)}
                            onChange={(e) => setPhone(e.target.value)}
                          />
                        </div>
                      </div>
                    </FormField>
                  )}

                  <Button type="submit" fullWidth loading={submitting}>
                    Continue
                  </Button>
                </form>
              </>
            )}

            {view === VIEWS.FORGOT_VERIFY && (
              <>
                {renderBackLink('Back', VIEWS.FORGOT_REQUEST)}
                <h1 className="text-2xl font-semibold tracking-tight text-[#171717]">
                  Verify reset code
                </h1>
                <p className="mt-1.5 mb-5 text-sm text-[#8A877F]">
                  Enter the 6-digit code sent to{' '}
                  <strong className="font-semibold text-[#171717]">{maskedIdentifier}</strong>.
                </p>

                {error && (
                  <div className="mb-4 rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-xs font-medium text-[#b91c1c]">
                    {error}
                  </div>
                )}
                {infoMessage && (
                  <div className="mb-4 rounded-[10px] border border-[#E5E0D6] bg-[#E8DDCA]/55 px-3.5 py-2.5 text-xs font-medium text-[#171717]">
                    {infoMessage}
                  </div>
                )}

                <form className="flex flex-col gap-4" onSubmit={handleVerifyForgotCode} noValidate>
                  <FormField
                    label="6-Digit Reset Code"
                    htmlFor="reset-otp-input"
                    error={fieldErrors.otp}
                  >
                    <Input
                      id="reset-otp-input"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="123456"
                      className="text-center text-base font-semibold tracking-[0.25em]"
                      value={otp}
                      error={Boolean(fieldErrors.otp)}
                      onChange={(e) => {
                        setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                        if (fieldErrors.otp) clearFeedback();
                      }}
                      autoFocus
                    />
                  </FormField>

                  <Button type="submit" fullWidth loading={submitting}>
                    Verify Code
                  </Button>

                  <div className="flex items-center justify-end pt-1">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={submitting || cooldown > 0}
                      onClick={handleResendForgotCode}
                    >
                      {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend Code'}
                    </Button>
                  </div>
                </form>
              </>
            )}

            {view === VIEWS.FORGOT_RESET && (
              <>
                {renderBackLink('Back to login', VIEWS.LOGIN_PASSWORD)}
                <h1 className="text-2xl font-semibold tracking-tight text-[#171717]">
                  Set new password
                </h1>
                <p className="mt-1.5 mb-5 text-sm text-[#8A877F]">
                  Choose a strong password for{' '}
                  <strong className="font-semibold text-[#171717]">{maskedIdentifier}</strong>.
                </p>

                {error && (
                  <div className="mb-4 rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-xs font-medium text-[#b91c1c]">
                    {error}
                  </div>
                )}

                <form className="flex flex-col gap-4" onSubmit={handleResetPasswordSubmit} noValidate>
                  <FormField
                    label="New Password"
                    htmlFor="new-password"
                    error={fieldErrors.password}
                  >
                    <Input
                      id="new-password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Enter new password"
                      value={password}
                      error={Boolean(fieldErrors.password)}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                      autoFocus
                      suffix={
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="rounded p-1 text-[#8A877F] hover:text-[#171717]"
                        >
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      }
                    />
                  </FormField>

                  {renderPasswordChecklist()}

                  <FormField
                    label="Confirm Password"
                    htmlFor="confirm-new-password"
                    error={fieldErrors.confirmPassword}
                  >
                    <Input
                      id="confirm-new-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      placeholder="Re-enter new password"
                      value={confirmPassword}
                      error={Boolean(fieldErrors.confirmPassword)}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                      suffix={
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((v) => !v)}
                          aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                          className="rounded p-1 text-[#8A877F] hover:text-[#171717]"
                        >
                          {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      }
                    />
                  </FormField>

                  <Button type="submit" fullWidth loading={submitting}>
                    Reset Password
                  </Button>
                </form>
              </>
            )}
          </Card>
        </div>
      </main>
    </div>
  );
}
