import React, { createContext, useState, useEffect, useCallback } from 'react';
import {
  getCurrentUser,
  loginUser,
  signupUser,
  logoutUser,
  quickDemoLogin,
  updateUserProfile,
  DEMO_USERS,
} from '../lib/authStore.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getCurrentUser());
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState('signin'); // 'signin' | 'signup'

  // Sync state with storage events across tabs or components
  useEffect(() => {
    const handleAuthChanged = (e) => {
      setUser(e.detail?.user || getCurrentUser());
    };

    window.addEventListener('investra_auth_changed', handleAuthChanged);
    window.addEventListener('storage', handleAuthChanged);

    return () => {
      window.removeEventListener('investra_auth_changed', handleAuthChanged);
      window.removeEventListener('storage', handleAuthChanged);
    };
  }, []);

  const openAuthModal = useCallback((tab = 'signin') => {
    setAuthModalTab(tab);
    setIsAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false);
  }, []);

  const login = useCallback(({ email, password }) => {
    const res = loginUser({ email, password });
    if (res.ok) {
      setUser(res.user);
      setIsAuthModalOpen(false);
    }
    return res;
  }, []);

  const signup = useCallback(({ name, email, password, role }) => {
    const res = signupUser({ name, email, password, role });
    if (res.ok) {
      setUser(res.user);
      setIsAuthModalOpen(false);
    }
    return res;
  }, []);

  const logout = useCallback(() => {
    const res = logoutUser();
    setUser(null);
    return res;
  }, []);

  const quickLogin = useCallback((demoEmail) => {
    const res = quickDemoLogin(demoEmail);
    if (res.ok) {
      setUser(res.user);
      setIsAuthModalOpen(false);
    }
    return res;
  }, []);

  const updateProfile = useCallback((updates) => {
    const res = updateUserProfile(updates);
    if (res.ok) {
      setUser(res.user);
    }
    return res;
  }, []);

  const value = {
    user,
    isAuthenticated: Boolean(user),
    demoUsers: DEMO_USERS,
    login,
    signup,
    logout,
    quickLogin,
    updateProfile,
    isAuthModalOpen,
    authModalTab,
    openAuthModal,
    closeAuthModal,
    setAuthModalTab,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export { AuthContext };
export default AuthProvider;
