import { Navigate, useLocation } from 'react-router-dom';
import { getRouteForNextStep, useAuth } from '../context/AuthContext.jsx';
import { LoadingSpinner } from './ui/LoadingSpinner.jsx';

export function ProtectedRoute({ children, allowCompletedStep = false, requireProfile = false }) {
  const { creator, nextStep, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F7F4ED] px-4">
        <LoadingSpinner size="lg" className="text-[#171717]" />
        <p className="text-sm text-[#8A877F]">Loading your Creatorly workspace...</p>
      </div>
    );
  }

  if (!creator) {
    return <Navigate to="/auth" state={{ from: location.pathname }} replace />;
  }

  if (requireProfile && !creator.profileCompleted) {
    return <Navigate to="/profile" replace />;
  }

  // Prevent repeating completed onboarding steps unless navigating intentionally to edit
  const isEditing = Boolean(location.state?.editMode);
  if (!allowCompletedStep && !isEditing) {
    const targetRoute = getRouteForNextStep(nextStep, creator);
    if (location.pathname === '/profile' && creator.profileCompleted) {
      return <Navigate to={targetRoute} replace />;
    }
    if (location.pathname === '/website-setup' && creator.isWebsiteSetupCompleted) {
      return <Navigate to="/dashboard" replace />;
    }
  }

  return children;
}
