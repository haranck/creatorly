import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as authApi from '../api/auth.api.js';

const AuthContext = createContext(null);

export function getRouteForNextStep(nextStep, creator) {
  if (!creator) return '/auth';
  if (!creator.profileCompleted || nextStep === 'PROFILE_COMPLETION') {
    return '/profile';
  }
  if (!creator.isWebsiteSetupCompleted || nextStep === 'WEBSITE_SETUP') {
    return '/website-setup';
  }
  return '/dashboard';
}

export function AuthProvider({ children }) {
  const [creator, setCreator] = useState(null);
  const [nextStep, setNextStep] = useState(null);
  const [loading, setLoading] = useState(true);

  const hydrateSession = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authApi.getMe();
      setCreator(res.data.creator);
      setNextStep(res.data.nextStep);
    } catch {
      setCreator(null);
      setNextStep(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    hydrateSession();
  }, [hydrateSession]);

  const setSessionData = useCallback(({ creator: nextCreator, nextStep: step }) => {
    setCreator(nextCreator);
    if (step) {
      setNextStep(step);
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setCreator(null);
      setNextStep(null);
    }
  }, []);

  const signOutAll = useCallback(async () => {
    try {
      await authApi.logoutAll();
    } finally {
      setCreator(null);
      setNextStep(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        creator,
        nextStep,
        loading,
        hydrateSession,
        setSessionData,
        signOut,
        signOutAll,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
