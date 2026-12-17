import { useEffect, useState } from 'react';
import { Globe } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import * as creatorApi from '../api/creator.api.js';
import { WebsitePreviewCard } from '../components/WebsitePreviewCard.jsx';
import { Button } from '../components/ui/Button.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { LoadingSpinner } from '../components/ui/LoadingSpinner.jsx';

export function PublicWebsitePage() {
  const { username } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [website, setWebsite] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const sitePrefix = location.pathname.startsWith('/creator/') ? '/creator' : '/c';
  const bookingUrl = `${sitePrefix}/${username}/book`;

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

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#FAFAFB] px-4">
        <LoadingSpinner size="lg" className="text-[#171717]" />
        <p className="text-sm text-[#6B7280]">Loading creator website...</p>
      </div>
    );
  }

  if (error || !website) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAFAFB] px-4">
        <div className="w-full max-w-md">
          <EmptyState
            icon={Globe}
            title="Creator website not found"
            description={error || 'This creator page could not be found.'}
            action={
              <Link to="/">
                <Button variant="secondary">Return Home</Button>
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <WebsitePreviewCard
      creator={website}
      themeColor={website.themeColor}
      fontFamily={website.fontFamily}
      showBrowserChrome={false}
      fullPage
      onBookSession={() => navigate(bookingUrl)}
    />
  );
}
