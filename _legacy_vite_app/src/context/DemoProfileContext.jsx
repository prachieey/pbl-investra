import React, { createContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  getDemoProfile,
  saveDemoProfile,
  clearDemoProfile,
  purgeLegacyProfileKeys,
} from '../lib/demoProfileStore.js';

const DemoProfileContext = createContext(null);

export function DemoProfileProvider({ children }) {
  const [profile, setProfile] = useState(() => {
    purgeLegacyProfileKeys();
    return getDemoProfile();
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('create'); // 'create' | 'edit'

  useEffect(() => {
    const syncProfile = () => {
      setProfile(getDemoProfile());
    };
    window.addEventListener('investra_demo_profile_changed', syncProfile);
    window.addEventListener('storage', syncProfile);
    return () => {
      window.removeEventListener('investra_demo_profile_changed', syncProfile);
      window.removeEventListener('storage', syncProfile);
    };
  }, []);

  const openProfileModal = useCallback((mode = 'create') => {
    setModalMode(mode);
    setIsModalOpen(true);
  }, []);

  const closeProfileModal = useCallback(() => {
    setIsModalOpen(false);
  }, []);

  const saveProfile = useCallback((data) => {
    const res = saveDemoProfile(data);
    if (res.ok) {
      setProfile(res.profile);
    }
    return res;
  }, []);

  const clearProfile = useCallback(() => {
    clearDemoProfile();
    setProfile(null);
  }, []);

  const value = useMemo(
    () => ({
      profile,
      hasProfile: Boolean(profile),
      isModalOpen,
      modalMode,
      openProfileModal,
      closeProfileModal,
      saveProfile,
      clearProfile,
    }),
    [profile, isModalOpen, modalMode, openProfileModal, closeProfileModal, saveProfile, clearProfile]
  );

  return (
    <DemoProfileContext.Provider value={value}>
      {children}
    </DemoProfileContext.Provider>
  );
}

export { DemoProfileContext };
export default DemoProfileProvider;
