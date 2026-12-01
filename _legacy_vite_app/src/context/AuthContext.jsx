/**
 * Authentication Context (`src/context/AuthContext.jsx`)
 *
 * Purpose:
 *   Provides global authentication state and actions (`login`, `signup`, `logout`,
 *   `enterDemoMode`, `verifyEmail`, `updateProfile`, `changePassword`) to the entire React app.
 *
 * How sessions work on the frontend:
 *   - On app load, calls `GET /api/auth/me` (with `credentials: 'include'` so the browser sends
 *     the HTTP-only JWT cookie automatically).
 *   - If valid, activates the user's isolated MongoDB workspace via `workspaceManager.js`.
 *   - If unauthenticated but Demo Mode was previously enabled, activates the localStorage Demo Sandbox.
 *   - Listens for `investra_session_expired` events (fired by `apiClient.js` on HTTP 401) to prompt re-login.
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { AuthContext } from './authContextValue.js';
import { apiRequest } from '../services/apiClient.js';
import {
  DEMO_ACCOUNT_USER,
  DEMO_ACTIVE_KEY,
  purgeLegacyMixedStorage,
  isDemoModePersisted,
  activateAuthenticatedWorkspace,
  activateDemoWorkspace,
  resetAllDemoData,
  deactivateWorkspace,
} from '../stores/workspaceManager.js';

export function AuthProvider({ children }) {
  const [status, setStatus] = useState('loading'); // 'loading' | 'authenticated' | 'demo' | 'unauthenticated'
  const [user, setUser] = useState(null);
  const [loginPrompt, setLoginPrompt] = useState({
    isOpen: false,
    featureName: '',
    redirectTo: '/',
    reason: '',
  });

  // Hydrate real backend session or explicit Demo Mode on mount / page refresh
  useEffect(() => {
    let isMounted = true;
    purgeLegacyMixedStorage();

    async function bootstrapSession() {
      const res = await apiRequest('/api/auth/me');
      if (!isMounted) return;

      if (res.ok && res.data?.user) {
        activateAuthenticatedWorkspace(res.data.user.id, res.data.workspace);
        setUser(res.data.user);
        setStatus('authenticated');
        return;
      }

      if (isDemoModePersisted()) {
        activateDemoWorkspace();
        setUser(DEMO_ACCOUNT_USER);
        setStatus('demo');
        return;
      }

      deactivateWorkspace();
      setUser(null);
      setStatus('unauthenticated');
    }

    void bootstrapSession();

    const handleSessionExpired = () => {
      deactivateWorkspace();
      setUser(null);
      setStatus('unauthenticated');
      const currentUrl =
        typeof window !== 'undefined'
          ? `${window.location.pathname}${window.location.search}`
          : '/';
      setLoginPrompt({
        isOpen: true,
        featureName: 'Session Expired',
        redirectTo: currentUrl,
        reason: 'Your authentication session expired. Please sign in again to continue.',
      });
    };

    const handleStorage = (e) => {
      if (e.key === DEMO_ACTIVE_KEY && e.newValue !== 'true') {
        setStatus((prev) => {
          if (prev === 'demo') {
            deactivateWorkspace();
            setUser(null);
            return 'unauthenticated';
          }
          return prev;
        });
      }
    };

    window.addEventListener('investra_session_expired', handleSessionExpired);
    window.addEventListener('storage', handleStorage);
    return () => {
      isMounted = false;
      window.removeEventListener('investra_session_expired', handleSessionExpired);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const openLoginPrompt = useCallback(({ featureName = '', redirectTo, reason = '' } = {}) => {
    const fallbackPath =
      typeof window !== 'undefined'
        ? `${window.location.pathname}${window.location.search}`
        : '/';
    setLoginPrompt({
      isOpen: true,
      featureName,
      redirectTo: redirectTo || fallbackPath,
      reason,
    });
  }, []);

  const closeLoginPrompt = useCallback(() => {
    setLoginPrompt((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const signup = useCallback(async ({ name, email, password, experienceLevel }) => {
    const res = await apiRequest('/api/auth/signup', {
      method: 'POST',
      body: { name, email, password, experienceLevel },
    });

    if (!res.ok || !res.data?.user) {
      return {
        ok: false,
        error: res.error || 'Could not create account.',
        errors: res.errors || null,
      };
    }

    activateAuthenticatedWorkspace(res.data.user.id, res.data.workspace);
    setUser(res.data.user);
    setStatus('authenticated');
    setLoginPrompt((prev) => ({ ...prev, isOpen: false }));

    return {
      ok: true,
      user: res.data.user,
      message: res.data.message || '',
      emailDelivery: res.data.emailDelivery || null,
    };
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    });

    if (!res.ok || !res.data?.user) {
      return {
        ok: false,
        error: res.error || 'Invalid email or password.',
      };
    }

    activateAuthenticatedWorkspace(res.data.user.id, res.data.workspace);
    setUser(res.data.user);
    setStatus('authenticated');
    setLoginPrompt((prev) => ({ ...prev, isOpen: false }));
    return { ok: true, user: res.data.user };
  }, []);

  const verifyEmail = useCallback(async (token) => {
    const res = await apiRequest('/api/auth/verify-email', {
      method: 'POST',
      body: { token },
    });

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        code: res.data?.code || 'VERIFY_FAILED',
        email: res.data?.email || null,
        error: res.error || 'Could not verify email link.',
      };
    }

    if (res.data?.user) {
      setUser((prev) =>
        prev && prev.id === res.data.user.id ? { ...prev, ...res.data.user } : prev
      );
    }

    return {
      ok: true,
      message: res.data?.message || 'Email verified successfully!',
      user: res.data?.user || null,
    };
  }, []);

  const resendVerificationEmail = useCallback(async (emailOverride) => {
    const res = await apiRequest('/api/auth/resend-verification', {
      method: 'POST',
      body: emailOverride ? { email: emailOverride } : {},
    });

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        retryAfterSeconds: res.data?.retryAfterSeconds || 0,
        error: res.error || 'Could not resend verification email.',
      };
    }

    if (res.data?.alreadyVerified && res.data?.user) {
      setUser((prev) =>
        prev && prev.id === res.data.user.id ? { ...prev, isEmailVerified: true } : prev
      );
    }

    return {
      ok: true,
      alreadyVerified: Boolean(res.data?.alreadyVerified),
      message: res.data?.message || 'Verification email processed.',
      emailDelivery: res.data?.emailDelivery || null,
    };
  }, []);

  const enterDemoMode = useCallback(async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => {});
    activateDemoWorkspace();
    setUser(DEMO_ACCOUNT_USER);
    setStatus('demo');
    setLoginPrompt((prev) => ({ ...prev, isOpen: false }));
    return { ok: true, user: DEMO_ACCOUNT_USER };
  }, []);

  const resetDemo = useCallback(() => {
    resetAllDemoData();
  }, []);

  const logout = useCallback(async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => {});
    deactivateWorkspace();
    setUser(null);
    setStatus('unauthenticated');
    setLoginPrompt((prev) => ({ ...prev, isOpen: false }));
    return { ok: true };
  }, []);

  const updateProfile = useCallback(async ({ name, experienceLevel }) => {
    const res = await apiRequest('/api/auth/profile', {
      method: 'PATCH',
      body: { name, experienceLevel },
    });

    if (!res.ok || !res.data?.user) {
      return {
        ok: false,
        error: res.error || 'Failed to update profile.',
        errors: res.errors || null,
      };
    }

    setUser(res.data.user);
    return { ok: true, user: res.data.user };
  }, []);

  const changePassword = useCallback(async ({ currentPassword, newPassword }) => {
    const res = await apiRequest('/api/auth/change-password', {
      method: 'POST',
      body: { currentPassword, newPassword },
    });

    if (!res.ok) {
      return {
        ok: false,
        error: res.error || 'Failed to update password.',
      };
    }

    return { ok: true, message: res.data?.message || 'Password updated.' };
  }, []);

  const value = useMemo(
    () => ({
      status,
      isLoading: status === 'loading',
      isAuthenticated: status === 'authenticated',
      isDemo: status === 'demo',
      hasAccess: status === 'authenticated' || status === 'demo',
      user,
      loginPrompt,
      openLoginPrompt,
      closeLoginPrompt,
      signup,
      login,
      verifyEmail,
      resendVerificationEmail,
      enterDemoMode,
      resetDemo,
      logout,
      updateProfile,
      changePassword,
    }),
    [
      status,
      user,
      loginPrompt,
      openLoginPrompt,
      closeLoginPrompt,
      signup,
      login,
      verifyEmail,
      resendVerificationEmail,
      enterDemoMode,
      resetDemo,
      logout,
      updateProfile,
      changePassword,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export default AuthProvider;
