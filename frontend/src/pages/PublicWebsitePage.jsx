import { useEffect, useState } from 'react';
import { Globe } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import * as creatorApi from '../api/creator.api.js';
import { VisitorBookingModal } from '../components/VisitorBookingModal.jsx';
import { WebsitePreviewCard } from '../components/WebsitePreviewCard.jsx';
import { Button } from '../components/ui/Button.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { LoadingSpinner } from '../components/ui/LoadingSpinner.jsx';
import { Navbar } from '../components/ui/Navbar.jsx';

export function PublicWebsitePage() {
  const { username } = useParams();
  const [website, setWebsite] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [bookingModalOpen, setBookingModalOpen] = useState(false);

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

  const fullName = website
    ? `${website.firstName || ''} ${website.lastName || ''}`.trim() || `@${website.username}`
    : '';

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F4ED]">
      <Navbar
        rightSlot={
          <div className="flex items-center gap-2">
            {website && (
              <Button size="sm" onClick={() => setBookingModalOpen(true)}>
                Book a Session
              </Button>
            )}
            <Link to="/auth">
              <Button variant="secondary" size="sm">
                Creator Login
              </Button>
            </Link>
          </div>
        }
      />

      <main className="flex flex-1 items-start justify-center px-4 py-8 sm:py-10">
        <div className="w-full max-w-4xl">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#E5E0D6] bg-[#FCFBF8] px-6 py-14">
              <LoadingSpinner size="lg" className="text-[#171717]" />
              <p className="text-sm text-[#8A877F]">Loading creator website...</p>
            </div>
          ) : error ? (
            <EmptyState
              icon={Globe}
              title="Creator website not found"
              description={error}
              action={
                <Link to="/auth">
                  <Button variant="secondary">Return to Creatorly</Button>
                </Link>
              }
            />
          ) : (
            <WebsitePreviewCard
              creator={website}
              themeColor={website.themeColor}
              fontFamily={website.fontFamily}
              showBrowserChrome={false}
              onBookSession={() => setBookingModalOpen(true)}
            />
          )}
        </div>
      </main>

      {website && (
        <VisitorBookingModal
          open={bookingModalOpen}
          username={website.username}
          creatorName={fullName}
          onClose={() => setBookingModalOpen(false)}
        />
      )}
    </div>
  );
}
