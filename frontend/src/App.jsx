import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import { AuthProvider, getRouteForNextStep, useAuth } from './context/AuthContext.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { ProfileCompletionPage } from './pages/ProfileCompletionPage.jsx';
import { PublicWebsitePage } from './pages/PublicWebsitePage.jsx';
import { WebsiteSetupPage } from './pages/WebsiteSetupPage.jsx';

function RootRedirect() {
  const { creator, nextStep, loading } = useAuth();

  if (loading) {
    return (
      <div className="centered-container">
        <p className="subtitle">Loading PurpleMerit...</p>
      </div>
    );
  }

  return <Navigate to={getRouteForNextStep(nextStep, creator)} replace />;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/auth" element={<AuthPage />} />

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
                <DashboardPage />
              </ProtectedRoute>
            }
          />

          <Route path="/c/:username" element={<PublicWebsitePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
export default App;
