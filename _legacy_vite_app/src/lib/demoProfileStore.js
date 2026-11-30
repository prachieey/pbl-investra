/**
 * INVESTRA AI — Local Demo Profile Store
 * Stores a lightweight, password-free learner profile in localStorage under
 * "investra_profile_v1". No authentication, no backend, and no credentials.
 */

export const PROFILE_STORAGE_KEY = 'investra_profile_v1';

// Legacy keys from an earlier unused auth prototype — purged automatically
const LEGACY_KEYS = ['investra_users_v1', 'investra_session_v1', 'investra_welcome_emails_v1'];

export const EXPERIENCE_LEVELS = [
  {
    value: 'Beginner',
    label: 'Beginner',
    helper: 'I am just starting to learn about investing.',
    tip: 'New here? Start with Discover, then try a paper trade with virtual money.',
  },
  {
    value: 'Learner',
    label: 'Learner',
    helper: 'I know the basics and want to practise.',
    tip: 'Ready to practise? Compare two large-cap stocks side by side, then test a thesis in Paper Trading.',
  },
  {
    value: 'Student / Project',
    label: 'Student / Project',
    helper: 'I am using this for study or a college project.',
    tip: 'Exploring for study? Click the Snapshot chip in the topbar to inspect data sources and rule-based models.',
  },
  {
    value: 'Experienced',
    label: 'Experienced',
    helper: 'I already invest and want to explore tools.',
    tip: 'Jump into Compare for rebased 90-day curves, or inspect deterministic lexicon scoring in Insights.',
  },
];

const VALID_LEVEL_VALUES = new Set(EXPERIENCE_LEVELS.map((item) => item.value));

function hasWindowStorage() {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function emitProfileChanged(profile) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('investra_demo_profile_changed', {
        detail: { profile },
      })
    );
  }
}

/**
 * Remove any legacy keys from localStorage so no old credentials remain.
 */
export function purgeLegacyProfileKeys() {
  if (!hasWindowStorage()) return;
  for (const key of LEGACY_KEYS) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore storage errors
    }
  }
}

/**
 * Validate demo profile form fields.
 */
export function validateDemoProfile({
  name,
  email,
  experienceLevel,
  acceptedDisclaimer = true,
  requireDisclaimer = true,
}) {
  const errors = {};
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  const trimmedEmail = typeof email === 'string' ? email.trim() : '';

  if (!trimmedName) {
    errors.name = 'Full name is required.';
  } else if (trimmedName.length < 2) {
    errors.name = 'Full name must be at least 2 characters.';
  } else if (trimmedName.length > 60) {
    errors.name = 'Full name must be 60 characters or fewer.';
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!trimmedEmail) {
    errors.email = 'Email address is required.';
  } else if (!emailRegex.test(trimmedEmail)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!experienceLevel || !VALID_LEVEL_VALUES.has(experienceLevel)) {
    errors.experienceLevel = 'Please select your experience level.';
  }

  if (requireDisclaimer && !acceptedDisclaimer) {
    errors.acceptedDisclaimer = 'Please confirm you understand this is an educational demo.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Safely read the saved demo profile from localStorage.
 * Returns null if missing or corrupt (and cleans up corrupt JSON).
 */
export function getDemoProfile() {
  if (!hasWindowStorage()) return null;
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof parsed.name === 'string' &&
      parsed.name.trim().length >= 2 &&
      typeof parsed.email === 'string' &&
      parsed.email.includes('@') &&
      VALID_LEVEL_VALUES.has(parsed.experienceLevel)
    ) {
      return {
        name: parsed.name.trim(),
        email: parsed.email.trim(),
        experienceLevel: parsed.experienceLevel,
        createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
      };
    }
    window.localStorage.removeItem(PROFILE_STORAGE_KEY);
    return null;
  } catch {
    try {
      window.localStorage.removeItem(PROFILE_STORAGE_KEY);
    } catch {
      // ignore
    }
    return null;
  }
}

/**
 * Save or update the demo profile under "investra_profile_v1".
 */
export function saveDemoProfile({ name, email, experienceLevel, acceptedDisclaimer = true, requireDisclaimer = true }) {
  const check = validateDemoProfile({
    name,
    email,
    experienceLevel,
    acceptedDisclaimer,
    requireDisclaimer,
  });

  if (!check.valid) {
    return { ok: false, errors: check.errors };
  }

  const existing = getDemoProfile();
  const profile = {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    experienceLevel,
    createdAt: existing?.createdAt || new Date().toISOString(),
  };

  if (hasWindowStorage()) {
    try {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      return { ok: false, errors: { form: 'Could not save profile in browser storage.' } };
    }
  }

  emitProfileChanged(profile);
  return { ok: true, profile };
}

/**
 * Clear ONLY the demo profile from localStorage.
 * Leaves portfolio, watchlist, compare list, and finfluencer calls untouched.
 */
export function clearDemoProfile() {
  if (hasWindowStorage()) {
    try {
      window.localStorage.removeItem(PROFILE_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  emitProfileChanged(null);
  return { ok: true };
}

/**
 * Get the tailored one-line Dashboard welcome tip for an experience level.
 */
export function getDashboardTip(experienceLevel) {
  const match = EXPERIENCE_LEVELS.find((item) => item.value === experienceLevel);
  return match ? match.tip : null;
}

/**
 * Compute 1-2 letter avatar initials from a full name.
 */
export function getProfileInitials(name) {
  if (!name || typeof name !== 'string') return 'IN';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'IN';
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
