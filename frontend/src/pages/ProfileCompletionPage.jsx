import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { resolveAssetUrl } from '../api/client.js';
import * as creatorApi from '../api/creator.api.js';
import { ImageCropModal } from '../components/ImageCropModal.jsx';
import { OnboardingStepper } from '../components/OnboardingStepper.jsx';
import { getRouteForNextStep, useAuth } from '../context/AuthContext.jsx';

const USERNAME_PATTERN = /^[a-z0-9](?:[a-z0-9._-]{1,28}[a-z0-9])?$/;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

export function ProfileCompletionPage() {
  const { creator, setSessionData, signOut } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [firstName, setFirstName] = useState(creator?.firstName || '');
  const [lastName, setLastName] = useState(creator?.lastName || '');
  const [username, setUsername] = useState(creator?.username || '');

  const [pendingCropFile, setPendingCropFile] = useState(null);
  const [croppedBlob, setCroppedBlob] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(resolveAssetUrl(creator?.profilePicture || ''));

  const [usernameStatus, setUsernameStatus] = useState({ state: 'idle', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!creator) return;
    setFirstName((prev) => prev || creator.firstName || '');
    setLastName((prev) => prev || creator.lastName || '');
    setUsername((prev) => prev || creator.username || '');
    if (!croppedBlob && creator.profilePicture) {
      setPreviewUrl(resolveAssetUrl(creator.profilePicture));
    }
  }, [creator, croppedBlob]);

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  useEffect(() => {
    const normalized = username.trim().toLowerCase();
    if (!normalized) {
      setUsernameStatus({ state: 'idle', message: '' });
      return undefined;
    }

    if (!USERNAME_PATTERN.test(normalized)) {
      setUsernameStatus({
        state: 'invalid',
        message: '3-30 chars: lowercase letters, numbers, dots, underscores, or hyphens.',
      });
      return undefined;
    }

    let cancelled = false;
    setUsernameStatus({ state: 'checking', message: 'Checking username availability...' });

    const timer = setTimeout(async () => {
      try {
        const res = await creatorApi.checkUsernameAvailability(normalized);
        if (cancelled) return;
        setUsernameStatus({
          state: res.data.available ? 'available' : 'taken',
          message: res.message,
        });
      } catch (err) {
        if (cancelled) return;
        setUsernameStatus({ state: 'invalid', message: err.message });
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username]);

  const handleFileSelected = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Please choose a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setError('Profile picture must be 5MB or smaller.');
      return;
    }

    setPendingCropFile(file);
  };

  const handleCropConfirmed = (blob) => {
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
    const nextUrl = URL.createObjectURL(blob);
    setCroppedBlob(blob);
    setPreviewUrl(nextUrl);
    setPendingCropFile(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedFirst = firstName.trim();
    const trimmedLast = lastName.trim();
    const normalizedUsername = username.trim().toLowerCase();

    if (!trimmedFirst || !trimmedLast || !normalizedUsername) {
      setError('First name, last name, and username are required.');
      return;
    }

    if (!USERNAME_PATTERN.test(normalizedUsername)) {
      setError('Please enter a valid username (3-30 lowercase letters, numbers, ., _, -).');
      return;
    }

    if (usernameStatus.state === 'taken') {
      setError('That username is already taken. Please choose another.');
      return;
    }

    if (!croppedBlob && !creator?.profilePicture) {
      setError('Please upload and preview your profile picture before saving.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await creatorApi.saveCreatorProfile({
        firstName: trimmedFirst,
        lastName: trimmedLast,
        username: normalizedUsername,
        file: croppedBlob,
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

  const initials =
    `${firstName.trim().charAt(0)}${lastName.trim().charAt(0)}`.toUpperCase() || 'CR';

  return (
    <div className="page-shell">
      <header className="topbar">
        <div className="brand-mark">
          <span className="brand-dot">C</span>
          <span>Creatorly</span>
        </div>
        <button type="button" className="btn btn-ghost" onClick={signOut}>
          Log out
        </button>
      </header>

      <OnboardingStepper currentStep="profile" />

      <main className="centered-container">
        <section className="card card-wide">
          <h1 className="title">Complete your creator profile</h1>
          <p className="subtitle">
            Add your name, unique username, and profile picture to set up your creator page.
          </p>

          {error && <div className="alert alert-error">{error}</div>}

          <form className="form-stack" onSubmit={handleSubmit}>
            <div className="field">
              <span className="field-label">Profile Picture *</span>
              <div className="avatar-upload-box">
                {previewUrl ? (
                  <img className="avatar-circle" src={previewUrl} alt="Profile preview" />
                ) : (
                  <div className="avatar-circle">{initials}</div>
                )}

                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.92rem', marginBottom: '4px' }}>
                    {previewUrl ? 'Preview ready' : 'Upload a profile photo'}
                  </div>
                  <div className="field-hint" style={{ marginBottom: '10px' }}>
                    JPEG, PNG, or WebP up to 5MB. You can crop before saving.
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    style={{ display: 'none' }}
                    onChange={handleFileSelected}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ padding: '8px 14px', fontSize: '0.86rem' }}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {previewUrl ? 'Change Photo' : 'Choose Photo'}
                  </button>
                </div>
              </div>
            </div>

            <div className="field-row">
              <div className="field">
                <label className="field-label" htmlFor="first-name">
                  First Name *
                </label>
                <input
                  id="first-name"
                  type="text"
                  className="input"
                  placeholder="First name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  maxLength={50}
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="last-name">
                  Last Name *
                </label>
                <input
                  id="last-name"
                  type="text"
                  className="input"
                  placeholder="Last name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  maxLength={50}
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="username">
                Username *
              </label>
              <div className="input-wrap">
                <span className="prefix-char">@</span>
                <input
                  id="username"
                  type="text"
                  className="input input-prefix"
                  placeholder="yourname"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                  maxLength={30}
                />
              </div>
              {usernameStatus.message && (
                <span
                  className={`field-hint ${
                    usernameStatus.state === 'available'
                      ? 'ok'
                      : usernameStatus.state === 'taken' || usernameStatus.state === 'invalid'
                        ? 'err'
                        : ''
                  }`}
                >
                  {usernameStatus.message}
                </span>
              )}
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving profile...' : 'Save & Continue'}
            </button>
          </form>
        </section>
      </main>

      <ImageCropModal
        file={pendingCropFile}
        onCancel={() => setPendingCropFile(null)}
        onConfirm={handleCropConfirmed}
      />
    </div>
  );
}
