import { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { resolveAssetUrl } from '../api/client.js';
import * as creatorApi from '../api/creator.api.js';
import { ImageCropModal } from '../components/ImageCropModal.jsx';
import { OnboardingStepper } from '../components/OnboardingStepper.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { FileUpload } from '../components/ui/FileUpload.jsx';
import { FormField } from '../components/ui/FormField.jsx';
import { Input } from '../components/ui/Input.jsx';
import { LoadingSpinner } from '../components/ui/LoadingSpinner.jsx';
import { Navbar } from '../components/ui/Navbar.jsx';
import { getRouteForNextStep, useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

const USERNAME_PATTERN = /^[a-z0-9](?:[a-z0-9._-]{1,28}[a-z0-9])?$/;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

export function ProfileCompletionPage() {
  const { creator, setSessionData, signOut } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const isEditingExisting = Boolean(location.state?.editMode && creator?.profileCompleted);

  const [firstName, setFirstName] = useState(creator?.firstName || '');
  const [lastName, setLastName] = useState(creator?.lastName || '');
  const [username, setUsername] = useState(creator?.username || '');

  const [pendingCropFile, setPendingCropFile] = useState(null);
  const [croppedBlob, setCroppedBlob] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(resolveAssetUrl(creator?.profilePicture || ''));

  const [usernameStatus, setUsernameStatus] = useState({ state: 'idle', message: '' });
  const [fieldErrors, setFieldErrors] = useState({});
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
        message: '3-30 characters using lowercase letters, numbers, dots, underscores, or hyphens.',
      });
      return undefined;
    }

    let cancelled = false;
    setUsernameStatus({ state: 'checking', message: 'Checking availability...' });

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

  const handleFileSelect = (file) => {
    setError('');
    setFieldErrors((prev) => ({ ...prev, profilePicture: '' }));

    if (!ALLOWED_TYPES.includes(file.type)) {
      setFieldErrors((prev) => ({
        ...prev,
        profilePicture: 'Please choose a JPEG, PNG, or WebP image.',
      }));
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setFieldErrors((prev) => ({
        ...prev,
        profilePicture: 'Profile picture must be 5MB or smaller.',
      }));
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
    setFieldErrors((prev) => ({ ...prev, profilePicture: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedFirst = firstName.trim();
    const trimmedLast = lastName.trim();
    const normalizedUsername = username.trim().toLowerCase();

    const nextErrors = {};
    if (!trimmedFirst) nextErrors.firstName = 'First name is required.';
    if (!trimmedLast) nextErrors.lastName = 'Last name is required.';
    if (!normalizedUsername) {
      nextErrors.username = 'Username is required.';
    } else if (!USERNAME_PATTERN.test(normalizedUsername)) {
      nextErrors.username =
        '3-30 characters using lowercase letters, numbers, dots, underscores, or hyphens.';
    } else if (usernameStatus.state === 'taken') {
      nextErrors.username = 'This username is already taken.';
    }

    if (!croppedBlob && !creator?.profilePicture) {
      nextErrors.profilePicture = 'Please upload a profile picture before continuing.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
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
      showToast('Profile saved', 'success');
      navigate(getRouteForNextStep(res.data.nextStep, res.data.creator), { replace: true });
    } catch (err) {
      setError(err.message);
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const fullNamePreview = `${firstName} ${lastName}`.trim() || 'Creator';

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F4ED]">
      <Navbar
        rightSlot={
          <div className="flex items-center gap-2">
            {isEditingExisting && (
              <Button variant="secondary" size="sm" onClick={() => navigate('/dashboard')}>
                Back to Dashboard
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut size={15} />
              <span className="hidden sm:inline">Log out</span>
            </Button>
          </div>
        }
      />

      {!isEditingExisting && <OnboardingStepper currentStep="profile" />}

      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-[540px]">
          <Card>
            <h1 className="text-2xl font-semibold tracking-tight text-[#171717]">
              Complete your profile
            </h1>
            <p className="mt-1.5 mb-6 text-sm leading-relaxed text-[#8A877F]">
              Add your photo, name, and unique creator handle. This appears on your public website.
            </p>

            {error && (
              <div className="mb-5 rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-xs font-medium text-[#b91c1c]">
                {error}
              </div>
            )}

            <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
              <FormField label="Profile Picture" required>
                <FileUpload
                  previewUrl={previewUrl}
                  fallbackName={fullNamePreview}
                  onFileSelect={handleFileSelect}
                  error={fieldErrors.profilePicture}
                />
              </FormField>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  label="First Name"
                  htmlFor="first-name"
                  required
                  error={fieldErrors.firstName}
                >
                  <Input
                    id="first-name"
                    type="text"
                    placeholder="First name"
                    value={firstName}
                    maxLength={50}
                    error={Boolean(fieldErrors.firstName)}
                    onChange={(e) => {
                      setFirstName(e.target.value);
                      if (fieldErrors.firstName) {
                        setFieldErrors((prev) => ({ ...prev, firstName: '' }));
                      }
                    }}
                  />
                </FormField>

                <FormField
                  label="Last Name"
                  htmlFor="last-name"
                  required
                  error={fieldErrors.lastName}
                >
                  <Input
                    id="last-name"
                    type="text"
                    placeholder="Last name"
                    value={lastName}
                    maxLength={50}
                    error={Boolean(fieldErrors.lastName)}
                    onChange={(e) => {
                      setLastName(e.target.value);
                      if (fieldErrors.lastName) {
                        setFieldErrors((prev) => ({ ...prev, lastName: '' }));
                      }
                    }}
                  />
                </FormField>
              </div>

              <FormField
                label="Username"
                htmlFor="username"
                required
                error={
                  fieldErrors.username ||
                  (usernameStatus.state === 'taken' || usernameStatus.state === 'invalid'
                    ? usernameStatus.message
                    : '')
                }
                success={usernameStatus.state === 'available' ? usernameStatus.message : ''}
                hint={
                  usernameStatus.state === 'idle'
                    ? 'Your public website URL will be creatorly.com/c/username'
                    : ''
                }
              >
                <Input
                  id="username"
                  type="text"
                  prefix="@"
                  placeholder="yourhandle"
                  value={username}
                  maxLength={30}
                  error={
                    Boolean(fieldErrors.username) ||
                    usernameStatus.state === 'taken' ||
                    usernameStatus.state === 'invalid'
                  }
                  onChange={(e) => {
                    setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''));
                    if (fieldErrors.username) {
                      setFieldErrors((prev) => ({ ...prev, username: '' }));
                    }
                  }}
                  suffix={
                    usernameStatus.state === 'checking' ? (
                      <LoadingSpinner size="sm" className="text-[#8A877F]" />
                    ) : null
                  }
                />
              </FormField>

              <Button type="submit" fullWidth loading={submitting} className="mt-1">
                {isEditingExisting ? 'Save Profile Changes' : 'Continue'}
              </Button>
            </form>
          </Card>
        </div>
      </main>

      <ImageCropModal
        file={pendingCropFile}
        onCancel={() => setPendingCropFile(null)}
        onConfirm={handleCropConfirmed}
      />
    </div>
  );
}
