import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import * as creatorApi from '../api/creator.api.js';
import { WebsitePreviewCard } from '../components/WebsitePreviewCard.jsx';

export function PublicWebsitePage() {
  const { username } = useParams();
  const [website, setWebsite] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function loadPublicSite() {
      setLoading(true);
      setError('');
      try {
        const res = await creatorApi.getPublicCreatorWebsite(username);
        if (!cancelled) {
          setWebsite(res.data.website);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    loadPublicSite();
    return () => {
      cancelled = true;
    };
  }, [username]);

  return (
    <div className="page-shell">
      <header className="topbar">
        <Link to="/" className="brand-mark">
          <span className="brand-dot">P</span>
          <span>PurpleMerit</span>
        </Link>
        <Link to="/auth" className="btn btn-ghost">
          Creator Login
        </Link>
      </header>

      <main className="centered-container" style={{ alignItems: 'flex-start', paddingTop: '36px' }}>
        <div style={{ width: '100%', maxWidth: '640px' }}>
          {loading ? (
            <div className="panel-card" style={{ textAlign: 'center' }}>
              <p className="subtitle" style={{ margin: 0 }}>
                Loading creator website...
              </p>
            </div>
          ) : error ? (
            <div className="panel-card" style={{ textAlign: 'center' }}>
              <h1 className="title">Website Not Found</h1>
              <p className="subtitle">{error}</p>
              <Link to="/" className="btn btn-secondary">
                Go Home
              </Link>
            </div>
          ) : (
            <WebsitePreviewCard
              creator={website}
              themeColor={website.themeColor}
              fontFamily={website.fontFamily}
              showBrowserChrome={false}
            />
          )}
        </div>
      </main>
    </div>
  );
}
