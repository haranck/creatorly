import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import { LoadingSpinner } from './components/ui/LoadingSpinner.jsx';
import { AuthProvider, getRouteForNextStep, useAuth } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { ProfileCompletionPage } from './pages/ProfileCompletionPage.jsx';
import { PublicWebsitePage } from './pages/PublicWebsitePage.jsx';
import { WebsiteSetupPage } from './pages/WebsiteSetupPage.jsx';

function RootRedirect() {
  const { creator, nextStep, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F7F4ED] px-4">
        <LoadingSpinner size="lg" className="text-[#171717]" />
        <p className="text-sm text-[#8A877F]">Loading Creatorly...</p>
      </div>
    );
  }

  return <Navigate to={getRouteForNextStep(nextStep, creator)} replace />;
}

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/forgot-password" element={<AuthPage initialView="FORGOT_REQUEST" />} />

            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfileCompletionPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/website-setup"
              element={
                <ProtectedRoute requireProfile>
                  <WebsiteSetupPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard"
              element={
                <ProtectedRoute allowCompletedStep requireProfile>
                  <DashboardPage section="overview" />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard/bookings"
              element={
                <ProtectedRoute allowCompletedStep requireProfile>
                  <DashboardPage section="bookings" />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard/availability"
              element={
                <ProtectedRoute allowCompletedStep requireProfile>
                  <DashboardPage section="availability" />
                </ProtectedRoute>
              }
            />

            <Route path="/c/:username" element={<PublicWebsitePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
export default App;
