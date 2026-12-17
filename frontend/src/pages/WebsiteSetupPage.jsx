import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import * as creatorApi from '../api/creator.api.js';
import { OnboardingStepper } from '../components/OnboardingStepper.jsx';
import { WebsitePreviewCard } from '../components/WebsitePreviewCard.jsx';
import {
  FONT_OPTIONS,
  THEME_OPTIONS,
  WEBSITE_FEATURE_ITEMS,
} from '../constants/websiteThemes.js';
import { useAuth } from '../context/AuthContext.jsx';

export function WebsiteSetupPage() {
  const { creator, setSessionData, signOut } = useAuth();
  const navigate = useNavigate();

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
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setCompleting(false);
    }
  };

  const handleSkipToDashboard = () => {
    navigate('/dashboard', { replace: true });
  };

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

      <OnboardingStepper currentStep="website" />

      <main className="website-builder-wrap">
        <div style={{ marginBottom: '26px' }}>
          <h1 className="title" style={{ fontSize: '2rem' }}>
            Here&apos;s your website
          </h1>
          <p className="subtitle" style={{ marginBottom: 0 }}>
            Preview and customize the look — you can always change this later.
          </p>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <div className="builder-grid">
          <section aria-label="Website preview">
            <WebsitePreviewCard
              creator={creator}
              themeColor={themeColor}
              fontFamily={fontFamily}
            />
          </section>

          <aside className="panel-card" aria-label="Make It Yours customization">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '18px',
              }}
            >
              <h2 style={{ margin: 0, fontSize: '1.25rem' }}>Make It Yours</h2>
              {savingSelection && (
                <span className="field-hint" style={{ fontWeight: 500 }}>
                  Saving...
                </span>
              )}
            </div>

            <div style={{ marginBottom: '22px' }}>
              <h3 className="section-heading">Color</h3>
              <div className="swatch-grid">
                {THEME_OPTIONS.map((option) => {
                  const selected = themeColor === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      disabled={loadingSettings || completing}
                      className={`option-pill ${selected ? 'selected' : ''}`}
                      onClick={() => handleSelectColor(option.id)}
                      aria-pressed={selected}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
                        <span
                          className="color-dot"
                          style={{ background: option.primary }}
                        />
                        <span>{option.label}</span>
                      </span>
                      {selected && <Check size={16} color="#6d28d9" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ marginBottom: '22px' }}>
              <h3 className="section-heading">Font</h3>
              <div className="swatch-grid">
                {FONT_OPTIONS.map((option) => {
                  const selected = fontFamily === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      disabled={loadingSettings || completing}
                      className={`option-pill ${selected ? 'selected' : ''}`}
                      style={{ fontFamily: option.cssFamily }}
                      onClick={() => handleSelectFont(option.id)}
                      aria-pressed={selected}
                    >
                      <span>{option.label}</span>
                      {selected && <Check size={16} color="#6d28d9" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="section-heading">What&apos;s Included</h3>
              <div className="feature-list">
                {WEBSITE_FEATURE_ITEMS.map((item) => (
                  <div key={item.description} className="feature-item">
                    <Check size={16} color="#6d28d9" style={{ marginTop: '2px', flexShrink: 0 }} />
                    <span>{item.description}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="builder-actions">
              <button
                type="button"
                className="btn btn-primary"
                style={{ flex: 1 }}
                disabled={completing || loadingSettings}
                onClick={handleCompleteBuilding}
              >
                {completing ? 'Completing...' : 'Complete Building the Website'}
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                disabled={completing}
                onClick={handleSkipToDashboard}
              >
                Skip to Dashboard
              </button>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
