import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Users, Calendar, Award } from 'lucide-react';

import DemoBadge from '../components/ui/DemoBadge.jsx';
import { ProfilesTab } from '../components/finfluencers/ProfilesTab.jsx';
import { CallTrackerTab } from '../components/finfluencers/CallTrackerTab.jsx';
import { MethodologyTab } from '../components/finfluencers/MethodologyTab.jsx';
import { ProfileModal } from '../components/finfluencers/ProfileModal.jsx';
import { CallModal } from '../components/finfluencers/CallModal.jsx';
import { addProfile, updateProfile } from '../lib/profileStore.js';
import { addCall, updateCall } from '../lib/callStore.js';

export function Finfluencers() {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = searchParams.get('tab') || 'profiles';

  // Modal States
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [profileToEdit, setProfileToEdit] = useState(null);

  const [isCallModalOpen, setIsCallModalOpen] = useState(false);
  const [callToEdit, setCallToEdit] = useState(null);
  const [preselectedProfileId, setPreselectedProfileId] = useState(null);

  // Trigger state refresh
  const [refreshKey, setRefreshKey] = useState(0);

  const handleTabChange = (tabName) => {
    setSearchParams({ tab: tabName });
  };

  const handleOpenAddProfile = () => {
    setProfileToEdit(null);
    setIsProfileModalOpen(true);
  };

  const handleOpenEditProfile = (profile) => {
    setProfileToEdit(profile);
    setIsProfileModalOpen(true);
  };

  const handleSaveProfile = (data) => {
    if (profileToEdit) {
      updateProfile(profileToEdit.id, data);
    } else {
      addProfile(data);
    }
    setIsProfileModalOpen(false);
    setRefreshKey((k) => k + 1);
  };

  const handleOpenAddCall = (profileId = null) => {
    setCallToEdit(null);
    setPreselectedProfileId(profileId);
    setIsCallModalOpen(true);
  };

  const handleOpenEditCall = (call) => {
    setCallToEdit(call);
    setIsCallModalOpen(true);
  };

  const handleSaveCall = (data) => {
    if (callToEdit) {
      updateCall(callToEdit.id, data);
    } else {
      addCall(data);
    }
    setIsCallModalOpen(false);
    setRefreshKey((k) => k + 1);
  };

  return (
    <div className="space-y-6">
      {/* 1. PAGE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h2 className="text-xl sm:text-2xl font-bold font-heading text-slate-100">
              Finfluencer Public Tracker
            </h2>
            <DemoBadge text="User-entered • Public sources" variant="sky" />
          </div>
          <p className="text-xs sm:text-sm text-slate-400">
            Track public creator commentary with transparent, verifiable data. No subjective scores for real people.
          </p>
        </div>
      </div>

      {/* 2. TAB NAVIGATION (KEPT IN URL: ?tab=profiles | tracker | method) */}
      <div className="inline-flex items-center gap-1.5 p-1 rounded-2xl bg-black/60 border border-white/10 backdrop-blur-xl shadow-inner overflow-x-auto max-w-full">
        <button
          onClick={() => handleTabChange('profiles')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 whitespace-nowrap ${
            currentTab === 'profiles'
              ? 'bg-white text-black font-extrabold shadow-[0_2px_14px_rgba(255,255,255,0.35)] scale-[1.02]'
              : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
          }`}
        >
          <Users className={`w-4 h-4 ${currentTab === 'profiles' ? 'text-black' : 'text-[#00F2FE]'}`} />
          <span>Profiles</span>
        </button>

        <button
          onClick={() => handleTabChange('tracker')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 whitespace-nowrap ${
            currentTab === 'tracker'
              ? 'bg-white text-black font-extrabold shadow-[0_2px_14px_rgba(255,255,255,0.35)] scale-[1.02]'
              : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
          }`}
        >
          <Calendar className={`w-4 h-4 ${currentTab === 'tracker' ? 'text-black' : 'text-[#00F2FE]'}`} />
          <span>Call Tracker</span>
        </button>

        <button
          onClick={() => handleTabChange('method')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 whitespace-nowrap ${
            currentTab === 'method'
              ? 'bg-white text-black font-extrabold shadow-[0_2px_14px_rgba(255,255,255,0.35)] scale-[1.02]'
              : 'text-slate-400 hover:text-white hover:bg-white/[0.05]'
          }`}
        >
          <Award className={`w-4 h-4 ${currentTab === 'method' ? 'text-black' : 'text-[#00F2FE]'}`} />
          <span>Methodology demo</span>
          <span
            className={`px-1.5 py-0.2 rounded text-[10px] ${
              currentTab === 'method'
                ? 'bg-black/15 text-black border border-black/20 font-extrabold'
                : 'bg-white/10 text-amber-300 border border-amber-500/30'
            }`}
          >
            Fictional
          </span>
        </button>
      </div>

      {/* 3. ACTIVE TAB CONTENT */}
      <div key={refreshKey}>
        {currentTab === 'profiles' && (
          <ProfilesTab
            onOpenAddModal={handleOpenAddProfile}
            onOpenEditModal={handleOpenEditProfile}
          />
        )}

        {currentTab === 'tracker' && (
          <CallTrackerTab
            onOpenAddModal={() => handleOpenAddCall(null)}
            onOpenEditModal={handleOpenEditCall}
          />
        )}

        {currentTab === 'method' && <MethodologyTab />}
      </div>

      {/* Profile Modal */}
      <ProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        onSave={handleSaveProfile}
        profileToEdit={profileToEdit}
      />

      {/* Call Modal */}
      <CallModal
        isOpen={isCallModalOpen}
        onClose={() => setIsCallModalOpen(false)}
        onSave={handleSaveCall}
        callToEdit={callToEdit}
        preselectedProfileId={preselectedProfileId}
      />
    </div>
  );
}

export default Finfluencers;
