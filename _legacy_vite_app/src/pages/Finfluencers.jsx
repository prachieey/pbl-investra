/**
 * Finfluencers Hub Page (`src/pages/Finfluencers.jsx`) — Route: `/finfluencers`
 *
 * Purpose:
 *   Tabbed accountability & claim-verification workspace with 4 tabs (`?tab=...`):
 *   1. Profiles (`ProfilesTab`): User-entered creator directory (starts empty; no scraped data)
 *   2. Call Tracker (`CallTrackerTab`): Logs creator calls & backtests them against real NSE closes (`utils/callEvaluator.js`)
 *   3. Claim Analyzer (`ClaimAnalyzerTab`): Calls `POST /api/claims/analyze` to flag hype & missing disclosures
 *   4. Methodology Demo (`MethodologyTab`): Fictional sample profiles showing the heuristic credibility formula (`utils/credibility.js`)
 */

import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Users, Calendar, Award, ShieldAlert } from 'lucide-react';

import { DataTag } from '../components/ui/DataTag.jsx';
import { ProfilesTab } from '../components/finfluencers/ProfilesTab.jsx';
import { CallTrackerTab } from '../components/finfluencers/CallTrackerTab.jsx';
import { MethodologyTab } from '../components/finfluencers/MethodologyTab.jsx';
import { ClaimAnalyzerTab } from '../components/finfluencers/ClaimAnalyzerTab.jsx';
import { ProfileModal } from '../components/finfluencers/ProfileModal.jsx';
import { CallModal } from '../components/finfluencers/CallModal.jsx';
import { addProfile, updateProfile } from '../stores/profileStore.js';
import { addCall, updateCall } from '../stores/callStore.js';
import { useAuth } from '../hooks/useAuth.js';

export function Finfluencers() {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = searchParams.get('tab') || 'profiles';
  const { hasAccess, openLoginPrompt } = useAuth();

  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [profileToEdit, setProfileToEdit] = useState(null);

  const [isCallModalOpen, setIsCallModalOpen] = useState(false);
  const [callToEdit, setCallToEdit] = useState(null);
  const [preselectedProfileId, setPreselectedProfileId] = useState(null);

  const [refreshKey, setRefreshKey] = useState(0);

  const handleTabChange = (tabName) => {
    setSearchParams({ tab: tabName });
  };

  const guardUserSave = (featureLabel) => {
    if (!hasAccess) {
      openLoginPrompt({
        featureName: featureLabel,
        redirectTo: `/finfluencers?tab=${currentTab}`,
      });
      return false;
    }
    return true;
  };

  const handleOpenAddProfile = () => {
    if (!guardUserSave('Save Finfluencer Profile')) return;
    setProfileToEdit(null);
    setIsProfileModalOpen(true);
  };

  const handleOpenEditProfile = (profile) => {
    if (!guardUserSave('Edit Finfluencer Profile')) return;
    setProfileToEdit(profile);
    setIsProfileModalOpen(true);
  };

  const handleSaveProfile = (data) => {
    if (!guardUserSave('Save Finfluencer Profile')) return;
    if (profileToEdit) {
      updateProfile(profileToEdit.id, data);
    } else {
      addProfile(data);
    }
    setIsProfileModalOpen(false);
    setRefreshKey((k) => k + 1);
  };

  const handleOpenAddCall = (profileId = null) => {
    if (!guardUserSave('Record Tracked Call')) return;
    setCallToEdit(null);
    setPreselectedProfileId(profileId);
    setIsCallModalOpen(true);
  };

  const handleOpenEditCall = (call) => {
    if (!guardUserSave('Edit Tracked Call')) return;
    setCallToEdit(call);
    setIsCallModalOpen(true);
  };

  const handleSaveCall = (data) => {
    if (!guardUserSave('Record Tracked Call')) return;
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
          <div className="flex items-center gap-3 mb-1 flex-wrap">
            <h1 className="font-serif text-2xl sm:text-3xl text-[#F2F5FB]">
              Finfluencer Public Tracker
            </h1>
            <DataTag type="sample" label="User-entered · Public sources" />
          </div>
          <p className="text-xs text-[#A3ADC2]">
            Track public creator commentary with transparent, verifiable data. No subjective scores for real individuals.
          </p>
        </div>
      </div>

      {/* 2. TAB NAVIGATION (KEPT IN URL: ?tab=profiles | tracker | method) */}
      <div className="inline-flex items-center gap-1 p-1 rounded-xl glass-1 border border-white/[0.08] overflow-x-auto max-w-full">
        <button
          onClick={() => handleTabChange('profiles')}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
            currentTab === 'profiles'
              ? 'bg-[#1558c9]/22 text-[#F2F5FB] border border-[#3C7BEA]/35 shadow-sm'
              : 'text-[#A3ADC2] hover:text-[#F2F5FB] border border-transparent'
          }`}
        >
          <Users className={`w-3.5 h-3.5 ${currentTab === 'profiles' ? 'text-[#6C9CF5]' : ''}`} strokeWidth={1.5} />
          <span>Profiles</span>
        </button>

        <button
          onClick={() => handleTabChange('tracker')}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
            currentTab === 'tracker'
              ? 'bg-[#1558c9]/22 text-[#F2F5FB] border border-[#3C7BEA]/35 shadow-sm'
              : 'text-[#A3ADC2] hover:text-[#F2F5FB] border border-transparent'
          }`}
        >
          <Calendar className={`w-3.5 h-3.5 ${currentTab === 'tracker' ? 'text-[#6C9CF5]' : ''}`} strokeWidth={1.5} />
          <span>Call Tracker</span>
        </button>

        <button
          onClick={() => handleTabChange('analyzer')}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
            currentTab === 'analyzer'
              ? 'bg-[#1558c9]/22 text-[#F2F5FB] border border-[#3C7BEA]/35 shadow-sm'
              : 'text-[#A3ADC2] hover:text-[#F2F5FB] border border-transparent'
          }`}
        >
          <ShieldAlert className={`w-3.5 h-3.5 ${currentTab === 'analyzer' ? 'text-[#6C9CF5]' : ''}`} strokeWidth={1.5} />
          <span>Claim Analyzer</span>
        </button>

        <button
          onClick={() => handleTabChange('method')}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
            currentTab === 'method'
              ? 'bg-[#1558c9]/22 text-[#F2F5FB] border border-[#3C7BEA]/35 shadow-sm'
              : 'text-[#A3ADC2] hover:text-[#F2F5FB] border border-transparent'
          }`}
        >
          <Award className={`w-3.5 h-3.5 ${currentTab === 'method' ? 'text-[#6C9CF5]' : ''}`} strokeWidth={1.5} />
          <span>Methodology Demo</span>
          <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-[#F5B84B]/12 text-[#F5B84B] border border-[#F5B84B]/25">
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

        {currentTab === 'analyzer' && <ClaimAnalyzerTab />}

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
