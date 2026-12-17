import { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import * as creatorApi from '../api/creator.api.js';
import { OnboardingStepper } from '../components/OnboardingStepper.jsx';
import { WebsitePreviewCard } from '../components/WebsitePreviewCard.jsx';
import { Button } from '../components/ui/Button.jsx';
import { LoadingSpinner } from '../components/ui/LoadingSpinner.jsx';
import { Navbar } from '../components/ui/Navbar.jsx';
import { CustomizationPanel } from '../components/website-preview/CustomizationPanel.jsx';
import { WebsiteFeaturesCard } from '../components/website-preview/WebsiteFeaturesCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export function WebsiteSetupPage() {
  const { creator, setSessionData, signOut } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const isEditingExisting = Boolean(location.state?.editMode && creator?.isWebsiteSetupCompleted);

  const [themeColor, setThemeColor] = useState(creator?.themeColor || 'purple');
  const [fontFamily, setFontFamily] = useState(creator?.fontFamily || 'Geist');
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [savingSelection, setSavingSelection] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function loadWebsiteSettings() {
      try {
        const res = await creatorApi.getWebsiteSettings();
        if (cancelled) return;
        setThemeColor(res.data.websiteSettings.themeColor);
        setFontFamily(res.data.websiteSettings.fontFamily);
        setSessionData({ creator: res.data.creator, nextStep: res.data.nextStep });
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
        }
      } finally {
        if (!cancelled) {
          setLoadingSettings(false);
        }
      }
    }
    loadWebsiteSettings();
    return () => {
      cancelled = true;
    };
  }, [setSessionData]);

  const persistCustomization = async (nextTheme, nextFont) => {
    setError('');
    setSavingSelection(true);
    try {
      const res = await creatorApi.updateWebsiteSettings({
        themeColor: nextTheme,
        fontFamily: nextFont,
      });
      setSessionData({ creator: res.data.creator, nextStep: res.data.nextStep });
    } catch (err) {
      setError(err.message);
      showToast(err.message, 'error');
    } finally {
      setSavingSelection(false);
    }
  };

  const handleSelectColor = (colorId) => {
    setThemeColor(colorId);
    persistCustomization(colorId, fontFamily);
  };

  const handleSelectFont = (fontId) => {
    setFontFamily(fontId);
    persistCustomization(themeColor, fontId);
  };

  const handleCompleteBuilding = async () => {
    setError('');
    setCompleting(true);
    try {
      const res = await creatorApi.completeWebsiteSetup({ themeColor, fontFamily });
      setSessionData({ creator: res.data.creator, nextStep: res.data.nextStep });
      showToast('Your Creatorly website is ready!', 'success');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
      showToast(err.message, 'error');
    } finally {
      setCompleting(false);
    }
  };

  const handleSkipToDashboard = () => {
    navigate('/dashboard', { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAFB]">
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

      {!isEditingExisting && <OnboardingStepper currentStep="website" />}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:py-10">
        {/* Centered Heading & Subtitle */}
        <div className="mx-auto mb-8 max-w-xl text-center">
          <h1 className="text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
            Here&apos;s your website
          </h1>
          <p className="mt-2 text-sm text-[#6B7280] sm:text-base">
            Preview and customize the look — you can always change this later.
          </p>
        </div>

        {error && (
          <div className="mx-auto mb-6 max-w-4xl rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm font-medium text-[#b91c1c]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12">
          {/* Left Column: Browser Preview + Action Buttons Below Preview */}
          <div className="space-y-5 lg:col-span-8">
            <WebsitePreviewCard
              creator={creator}
              themeColor={themeColor}
              fontFamily={fontFamily}
            />

            {/* Bottom Action Buttons below the preview */}
            <div className="flex flex-col items-stretch justify-center gap-3 pt-1 sm:flex-row sm:items-center">
              <button
                type="button"
                disabled={completing || loadingSettings}
                onClick={handleCompleteBuilding}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#6D28D9] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#5B21B6] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {completing && <LoadingSpinner size="sm" />}
                <span>{completing ? 'Completing...' : 'Complete Building the Website'}</span>
              </button>

              <button
                type="button"
                disabled={completing}
                onClick={handleSkipToDashboard}
                className="inline-flex items-center justify-center rounded-xl border border-[#E5E7EB] bg-white px-6 py-3 text-sm font-semibold text-[#374151] shadow-2xs transition-colors hover:bg-[#F9FAFB] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Skip to Dashboard
              </button>
            </div>
          </div>

          {/* Right Column: Make it yours + Website Features Card */}
          <div className="space-y-5 lg:col-span-4">
            <CustomizationPanel
              themeColor={themeColor}
              fontFamily={fontFamily}
              loading={loadingSettings || completing}
              saving={savingSelection}
              onSelectColor={handleSelectColor}
              onSelectFont={handleSelectFont}
            />

            <WebsiteFeaturesCard />
          </div>
        </div>
      </main>
    </div>
  );
}
