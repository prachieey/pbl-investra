import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Users, Calendar, Award } from 'lucide-react';

import { DataTag } from '../components/ui/DataTag.jsx';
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
    <div className="space-y-6 animate-fade-up">
      {/* 1. PAGE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="font-serif text-2xl sm:text-3xl text-[#EDEFE9]">
              Finfluencer Public Tracker
            </h1>
            <DataTag type="sample" label="User-entered · Public sources" />
          </div>
          <p className="text-xs text-[#9AA59E]">
            Track public creator commentary with transparent, verifiable data. No subjective scores for real individuals.
          </p>
        </div>
      </div>

      {/* 2. TAB NAVIGATION (KEPT IN URL: ?tab=profiles | tracker | method) */}
      <div className="inline-flex items-center gap-1 p-1 rounded-xl glass-1 border border-white/[0.06] overflow-x-auto max-w-full">
        <button
          onClick={() => handleTabChange('profiles')}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
            currentTab === 'profiles'
              ? 'bg-white/[0.08] text-[#EDEFE9] shadow-sm'
              : 'text-[#9AA59E] hover:text-[#EDEFE9]'
          }`}
        >
          <Users className="w-3.5 h-3.5" strokeWidth={1.5} />
          <span>Profiles</span>
        </button>

        <button
          onClick={() => handleTabChange('tracker')}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
            currentTab === 'tracker'
              ? 'bg-white/[0.08] text-[#EDEFE9] shadow-sm'
              : 'text-[#9AA59E] hover:text-[#EDEFE9]'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" strokeWidth={1.5} />
          <span>Call Tracker</span>
        </button>

        <button
          onClick={() => handleTabChange('method')}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
            currentTab === 'method'
              ? 'bg-white/[0.08] text-[#EDEFE9] shadow-sm'
              : 'text-[#9AA59E] hover:text-[#EDEFE9]'
          }`}
        >
          <Award className="w-3.5 h-3.5" strokeWidth={1.5} />
          <span>Methodology Demo</span>
          <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-[#D6B98A]/15 text-[#D6B98A] border border-[#D6B98A]/25">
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
