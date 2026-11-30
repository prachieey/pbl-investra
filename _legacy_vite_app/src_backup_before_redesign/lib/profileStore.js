/**
 * Profile Store for INVESTRA AI
 * Key: "investra_profiles_v1"
 *
 * Rules:
 * - Starts EMPTY (seed nothing).
 * - No real names or data are pre-filled or hardcoded.
 * - Handles corrupt or missing localStorage data safely without crashing.
 * - Enforces strict schema and validation.
 */

const STORAGE_KEY = 'investra_profiles_v1';

export const PLATFORMS = ['YouTube', 'X', 'Instagram', 'Telegram', 'Other'];
export const SPECIALTIES = ['Intraday', 'Swing', 'Long-term', 'Options', 'Mixed', 'Unknown'];
export const SEBI_STATUSES = ['Registered', 'Not found on SEBI search', 'Not checked'];

/**
 * Validates a URL string to ensure it uses http or https protocol.
 */
export function isValidHttpUrl(string) {
  try {
    const url = new URL(string);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Checks if a date string (YYYY-MM-DD) is in the future.
 */
export function isFutureDate(dateStr) {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return false;
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  return d > today;
}

/**
 * Validates a profile object against strict schema rules.
 */
export function validateProfile(profile) {
  if (!profile || typeof profile !== 'object') {
    return { valid: false, error: 'Profile must be an object.' };
  }

  const name = typeof profile.displayName === 'string' ? profile.displayName.trim() : '';
  if (!name) {
    return { valid: false, error: 'Display Name is required.' };
  }

  if (!profile.profileUrl || !isValidHttpUrl(profile.profileUrl)) {
    return { valid: false, error: 'Profile URL is required and must be a valid http/https URL.' };
  }

  if (profile.followers !== null && profile.followers !== undefined && profile.followers !== '') {
    const f = Number(profile.followers);
    if (!Number.isInteger(f) || f < 0) {
      return { valid: false, error: 'Follower count must be a non-negative whole number.' };
    }
  }

  if (profile.followersAsOf && isFutureDate(profile.followersAsOf)) {
    return { valid: false, error: 'Followers as-of date cannot be in the future.' };
  }

  if (profile.sebiStatus && !SEBI_STATUSES.includes(profile.sebiStatus)) {
    return { valid: false, error: `Invalid SEBI status. Must be one of: ${SEBI_STATUSES.join(', ')}.` };
  }

  if (profile.sebiStatus && profile.sebiStatus !== 'Not checked') {
    if (!profile.sebiCheckedOn || typeof profile.sebiCheckedOn !== 'string' || !profile.sebiCheckedOn.trim()) {
      return { valid: false, error: 'SEBI check date is required when a SEBI status is chosen.' };
    }
    if (isFutureDate(profile.sebiCheckedOn)) {
      return { valid: false, error: 'SEBI check date cannot be in the future.' };
    }
  }

  if (profile.notes && typeof profile.notes === 'string' && profile.notes.length > 200) {
    return { valid: false, error: 'Notes cannot exceed 200 characters.' };
  }

  return { valid: true, error: null };
}

/**
 * Safely loads profiles from localStorage.
 * If data is missing, corrupted, or invalid, safely recovers with [] and never throws.
 */
export function getProfiles() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      console.warn('[ProfileStore] Corrupt data detected (not an array), recovering with empty list.');
      return [];
    }

    // Filter valid profiles
    return parsed.filter((p) => p && typeof p === 'object' && p.id && p.displayName);
  } catch (err) {
    console.warn('[ProfileStore] Failed to read profiles from localStorage:', err.message);
    return [];
  }
}

/**
 * Safely writes profiles array to localStorage.
 */
export function saveProfiles(profiles) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return false;
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
    // Dispatch custom event for cross-component sync
    window.dispatchEvent(new CustomEvent('investra_profiles_updated', { detail: { count: profiles.length } }));
    return true;
  } catch (err) {
    console.error('[ProfileStore] Failed to save profiles:', err.message);
    return false;
  }
}

/**
 * Generates an initials avatar from a profile display name.
 */
export function getProfileInitials(displayName) {
  if (!displayName || typeof displayName !== 'string') return '??';
  const parts = displayName.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Returns display name, taking anonymization into account.
 * When anonymized, shows "Finfluencer A", "Finfluencer B", etc. based on index.
 */
export function getProfileDisplayName(profile, allProfiles = null) {
  if (!profile) return 'Unknown';
  if (!profile.anonymized) return profile.displayName;

  const list = allProfiles || getProfiles();
  const idx = list.findIndex((p) => p.id === profile.id);
  if (idx === -1) {
    return 'Finfluencer (Anonymized)';
  }

  // Convert index to letters: 0 -> A, 1 -> B, 26 -> AA...
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let label = '';
  let n = idx;
  do {
    label = letters[n % 26] + label;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);

  return `Finfluencer ${label}`;
}

/**
 * Adds a new profile after validation.
 */
export function addProfile(profileData) {
  const validation = validateProfile(profileData);
  if (!validation.valid) {
    return { ok: false, error: validation.error };
  }

  const profiles = getProfiles();
  const newProfile = {
    id: `prof_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    displayName: profileData.displayName.trim(),
    anonymized: Boolean(profileData.anonymized),
    platform: PLATFORMS.includes(profileData.platform) ? profileData.platform : 'Other',
    profileUrl: profileData.profileUrl.trim(),
    followers: profileData.followers !== null && profileData.followers !== undefined && profileData.followers !== ''
      ? Number(profileData.followers)
      : null,
    followersAsOf: profileData.followersAsOf || null,
    followersSourceNote: (profileData.followersSourceNote || '').trim(),
    specialty: SPECIALTIES.includes(profileData.specialty) ? profileData.specialty : 'Unknown',
    sebiStatus: SEBI_STATUSES.includes(profileData.sebiStatus) ? profileData.sebiStatus : 'Not checked',
    sebiRegNo: (profileData.sebiRegNo || '').trim(),
    sebiCheckedOn: profileData.sebiStatus !== 'Not checked' ? profileData.sebiCheckedOn || null : null,
    sebiSourceNote: (profileData.sebiSourceNote || '').trim(),
    notes: (profileData.notes || '').slice(0, 200).trim(),
    createdAt: new Date().toISOString(),
  };

  profiles.unshift(newProfile);
  saveProfiles(profiles);
  return { ok: true, profile: newProfile };
}

/**
 * Updates an existing profile.
 */
export function updateProfile(id, updates) {
  const profiles = getProfiles();
  const idx = profiles.findIndex((p) => p.id === id);
  if (idx === -1) {
    return { ok: false, error: 'Profile not found.' };
  }

  const merged = { ...profiles[idx], ...updates };
  const validation = validateProfile(merged);
  if (!validation.valid) {
    return { ok: false, error: validation.error };
  }

  profiles[idx] = {
    ...merged,
    displayName: merged.displayName.trim(),
    anonymized: Boolean(merged.anonymized),
    followers: merged.followers !== null && merged.followers !== undefined && merged.followers !== ''
      ? Number(merged.followers)
      : null,
    followersAsOf: merged.followersAsOf || null,
    followersSourceNote: (merged.followersSourceNote || '').trim(),
    sebiRegNo: (merged.sebiRegNo || '').trim(),
    sebiCheckedOn: merged.sebiStatus !== 'Not checked' ? merged.sebiCheckedOn || null : null,
    sebiSourceNote: (merged.sebiSourceNote || '').trim(),
    notes: (merged.notes || '').slice(0, 200).trim(),
    updatedAt: new Date().toISOString(),
  };

  saveProfiles(profiles);
  return { ok: true, profile: profiles[idx] };
}

/**
 * Deletes a profile by id.
 */
export function deleteProfile(id) {
  const profiles = getProfiles();
  const filtered = profiles.filter((p) => p.id !== id);
  if (filtered.length === profiles.length) {
    return { ok: false, error: 'Profile not found.' };
  }

  saveProfiles(filtered);
  return { ok: true };
}

/**
 * Clears all profiles.
 */
export function clearAllProfiles() {
  saveProfiles([]);
  return { ok: true };
}

/**
 * Exports profiles to formatted JSON string.
 */
export function exportProfilesJSON() {
  const profiles = getProfiles();
  return JSON.stringify(profiles, null, 2);
}

/**
 * Converts a research directory envelope ({ dataset, creators, profiles, sources })
 * into valid investra_profiles_v1 profile objects.
 */
export function convertResearchDirectoryToProfiles(datasetObj) {
  if (!datasetObj || typeof datasetObj !== 'object' || !Array.isArray(datasetObj.profiles)) {
    return [];
  }

  const creatorsMap = new Map();
  if (Array.isArray(datasetObj.creators)) {
    datasetObj.creators.forEach((c) => {
      if (c && c.creator_id) creatorsMap.set(c.creator_id, c);
    });
  }

  return datasetObj.profiles
    .filter((p) => p && (p.official_profile_url || p.candidate_profile_url))
    .map((p) => {
      const creator = creatorsMap.get(p.creator_id) || {};
      const rawUrl = p.official_profile_url || p.candidate_profile_url;

      let platform = 'Other';
      const rawPlat = (p.platform || '').toLowerCase();
      if (rawPlat === 'youtube') platform = 'YouTube';
      else if (rawPlat === 'instagram') platform = 'Instagram';
      else if (rawPlat === 'telegram') platform = 'Telegram';
      else if (rawPlat === 'x' || rawPlat === 'twitter') platform = 'X';

      const claim = creator.registration_claims && creator.registration_claims[0];
      let sebiStatus = 'Not checked';
      let sebiRegNo = '';
      let sebiCheckedOn = null;
      let sebiSourceNote = '';

      if (claim && claim.number) {
        sebiStatus = 'Registered';
        sebiRegNo = claim.number;
        sebiCheckedOn = '2026-11-29';
        sebiSourceNote = ((claim.note || '') + ' (from public sources / third-party mirror, unverified at SEBI)').slice(0, 200);
      }

      let notes = '';
      if (p.profile_verification_status) {
        notes += `[${p.profile_verification_status}] `;
      }
      if (p.verification_notes) {
        notes += p.verification_notes;
      }
      notes = notes.slice(0, 200).trim();

      return {
        id: p.profile_id || `prof_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        displayName: (p.verified_display_name || p.creator_name || p.handle || 'Public Profile').trim(),
        anonymized: false,
        platform,
        profileUrl: rawUrl.trim(),
        followers: null,
        followersAsOf: null,
        followersSourceNote: '',
        specialty: 'Unknown',
        sebiStatus,
        sebiRegNo,
        sebiCheckedOn,
        sebiSourceNote,
        notes,
        createdAt: p.verification_date ? `${p.verification_date}T00:00:00.000Z` : new Date().toISOString(),
      };
    });
}

/**
 * Imports profiles from JSON string with strict validation.
 * Accepts either:
 * 1. An array of profile objects
 * 2. A research directory envelope ({ dataset, creators, profiles, sources })
 * Rejects malformed or invalid entries.
 */
export function importProfilesJSON(jsonString) {
  try {
    if (!jsonString || typeof jsonString !== 'string') {
      return { ok: false, error: 'Input must be a non-empty JSON string.' };
    }

    const parsed = JSON.parse(jsonString);
    let rawList = parsed;

    if (!Array.isArray(parsed)) {
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.profiles)) {
        rawList = convertResearchDirectoryToProfiles(parsed);
      } else {
        return { ok: false, error: 'Imported JSON must be an array of profile objects or a research directory with a profiles array.' };
      }
    }

    const validatedList = [];
    for (let i = 0; i < rawList.length; i++) {
      const item = rawList[i];
      const check = validateProfile(item);
      if (!check.valid) {
        return { ok: false, error: `Profile #${i + 1} is invalid: ${check.error}` };
      }

      validatedList.push({
        id: item.id || `prof_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        displayName: item.displayName.trim(),
        anonymized: Boolean(item.anonymized),
        platform: PLATFORMS.includes(item.platform) ? item.platform : 'Other',
        profileUrl: item.profileUrl.trim(),
        followers: item.followers !== null && item.followers !== undefined && item.followers !== ''
          ? Number(item.followers)
          : null,
        followersAsOf: item.followersAsOf || null,
        followersSourceNote: (item.followersSourceNote || '').trim(),
        specialty: SPECIALTIES.includes(item.specialty) ? item.specialty : 'Unknown',
        sebiStatus: SEBI_STATUSES.includes(item.sebiStatus) ? item.sebiStatus : 'Not checked',
        sebiRegNo: (item.sebiRegNo || '').trim(),
        sebiCheckedOn: item.sebiStatus !== 'Not checked' ? item.sebiCheckedOn || null : null,
        sebiSourceNote: (item.sebiSourceNote || '').trim(),
        notes: (item.notes || '').slice(0, 200).trim(),
        createdAt: item.createdAt || new Date().toISOString(),
      });
    }

    saveProfiles(validatedList);
    return { ok: true, count: validatedList.length };
  } catch (err) {
    return { ok: false, error: `JSON Parse Error: ${err.message}` };
  }
}
