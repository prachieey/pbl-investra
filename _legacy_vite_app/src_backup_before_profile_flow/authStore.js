/**
 * INVESTRA AI — Authentication & User Profile Store
 * Handles client-side persistent authentication sessions, user accounts,
 * registration, login, logout, and demo credentials.
 */

const STORAGE_SESSION_KEY = 'investra_session_v1';
const STORAGE_USERS_KEY = 'investra_users_v1';

// Seed demo users (fictional demonstration profiles)
export const DEMO_USERS = [
  {
    id: 'user_alex_quant',
    name: 'Alex Chen',
    email: 'alex.quant@investra.ai',
    password: 'password123',
    role: 'Lead Quantitative Strategist',
    plan: 'Institutional Alpha',
    avatarColor: 'from-[#1558c9] to-[#3C7BEA]',
    joinedAt: '2026-01-15',
  },
  {
    id: 'user_priya_trader',
    name: 'Priya Sharma',
    email: 'priya.investor@investra.ai',
    password: 'password123',
    role: 'Active Equity Trader',
    plan: 'Pro Terminal',
    avatarColor: 'from-[#3C7BEA] to-[#6C9CF5]',
    joinedAt: '2026-03-20',
  },
  {
    id: 'user_guest_researcher',
    name: 'Guest Researcher',
    email: 'guest@investra.ai',
    password: 'password123',
    role: 'Academic Observer',
    plan: 'Research Sandbox',
    avatarColor: 'from-purple-400 to-indigo-600',
    joinedAt: '2026-06-01',
  },
];

/**
 * Safe local storage reader
 */
function safeGetItem(key) {
  try {
    return window.localStorage.getItem(key);
  } catch (err) {
    console.warn(`[Investra Auth] Failed to read localStorage key "${key}":`, err);
    return null;
  }
}

/**
 * Safe local storage writer
 */
function safeSetItem(key, value) {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch (err) {
    console.warn(`[Investra Auth] Failed to write localStorage key "${key}":`, err);
    return false;
  }
}

/**
 * Safe local storage remover
 */
function safeRemoveItem(key) {
  try {
    window.localStorage.removeItem(key);
    return true;
  } catch (err) {
    console.warn(`[Investra Auth] Failed to remove localStorage key "${key}":`, err);
    return false;
  }
}

/**
 * Emit event to notify components across the application
 */
function emitAuthChanged(user) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('investra_auth_changed', {
        detail: { user },
      })
    );
  }
}

/**
 * Retrieve registered users array, initializing with demo users if empty
 */
export function getRegisteredUsers() {
  const raw = safeGetItem(STORAGE_USERS_KEY);
  if (!raw) {
    safeSetItem(STORAGE_USERS_KEY, JSON.stringify(DEMO_USERS));
    return DEMO_USERS;
  }
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    safeSetItem(STORAGE_USERS_KEY, JSON.stringify(DEMO_USERS));
    return DEMO_USERS;
  } catch {
    safeSetItem(STORAGE_USERS_KEY, JSON.stringify(DEMO_USERS));
    return DEMO_USERS;
  }
}

/**
 * Get current authenticated user session, or null if logged out
 */
export function getCurrentUser() {
  const raw = safeGetItem(STORAGE_SESSION_KEY);
  if (!raw) return null;
  try {
    const user = JSON.parse(raw);
    if (user && user.id && user.email) {
      return user;
    }
    return null;
  } catch {
    safeRemoveItem(STORAGE_SESSION_KEY);
    return null;
  }
}

/**
 * Log in with email and password
 */
export function loginUser({ email, password }) {
  if (!email || !password) {
    return { ok: false, error: 'Email and password are required.' };
  }

  const cleanEmail = email.trim().toLowerCase();
  const users = getRegisteredUsers();
  const matchedUser = users.find(
    (u) => u.email.toLowerCase() === cleanEmail
  );

  if (!matchedUser) {
    return { ok: false, error: 'No account found with this email address.' };
  }

  if (matchedUser.password !== password) {
    return { ok: false, error: 'Incorrect password. Please try again.' };
  }

  // Create sanitized session object (exclude password)
  const sessionUser = {
    id: matchedUser.id,
    name: matchedUser.name,
    email: matchedUser.email,
    role: matchedUser.role || 'Market Trader',
    plan: matchedUser.plan || 'Pro Terminal',
    avatarColor: matchedUser.avatarColor || 'from-[#1558c9] to-[#3C7BEA]',
    joinedAt: matchedUser.joinedAt || new Date().toISOString().split('T')[0],
    lastLoginAt: new Date().toISOString(),
  };

  safeSetItem(STORAGE_SESSION_KEY, JSON.stringify(sessionUser));
  emitAuthChanged(sessionUser);
  return { ok: true, user: sessionUser };
}

/**
 * Register a new user account
 */
export function signupUser({ name, email, password, role = 'Active Equity Trader' }) {
  if (!name || !name.trim()) {
    return { ok: false, error: 'Full name is required.' };
  }
  if (!email || !email.trim()) {
    return { ok: false, error: 'Email address is required.' };
  }

  const cleanEmail = email.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(cleanEmail)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }

  if (!password || password.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters.' };
  }

  const users = getRegisteredUsers();
  const existingUser = users.find((u) => u.email.toLowerCase() === cleanEmail);
  if (existingUser) {
    return { ok: false, error: 'An account with this email already exists. Try signing in.' };
  }

  const newUser = {
    id: `user_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    name: name.trim(),
    email: cleanEmail,
    password: password,
    role: role.trim() || 'Active Equity Trader',
    plan: 'Pro Terminal',
    avatarColor: 'from-[#1558c9] to-[#6C9CF5]',
    joinedAt: new Date().toISOString().split('T')[0],
  };

  const updatedUsers = [...users, newUser];
  safeSetItem(STORAGE_USERS_KEY, JSON.stringify(updatedUsers));

  // Automatically log in newly created user
  const sessionUser = {
    id: newUser.id,
    name: newUser.name,
    email: newUser.email,
    role: newUser.role,
    plan: newUser.plan,
    avatarColor: newUser.avatarColor,
    joinedAt: newUser.joinedAt,
    lastLoginAt: new Date().toISOString(),
  };

  safeSetItem(STORAGE_SESSION_KEY, JSON.stringify(sessionUser));
  emitAuthChanged(sessionUser);
  return { ok: true, user: sessionUser };
}

/**
 * Fast 1-click login using a preset demo account
 */
export function quickDemoLogin(demoEmail) {
  const users = getRegisteredUsers();
  const demo = users.find((u) => u.email.toLowerCase() === demoEmail.toLowerCase()) || DEMO_USERS[0];
  return loginUser({ email: demo.email, password: demo.password });
}

/**
 * Log out current user
 */
export function logoutUser() {
  safeRemoveItem(STORAGE_SESSION_KEY);
  emitAuthChanged(null);
  return { ok: true };
}

/**
 * Update current user profile details
 */
export function updateUserProfile(updates) {
  const current = getCurrentUser();
  if (!current) {
    return { ok: false, error: 'No user is currently signed in.' };
  }

  const updated = {
    ...current,
    ...updates,
  };

  // Update session
  safeSetItem(STORAGE_SESSION_KEY, JSON.stringify(updated));

  // Update registered users array
  const users = getRegisteredUsers();
  const newUsers = users.map((u) => (u.id === current.id ? { ...u, ...updates } : u));
  safeSetItem(STORAGE_USERS_KEY, JSON.stringify(newUsers));

  emitAuthChanged(updated);
  return { ok: true, user: updated };
}

/**
 * Helper to compute user initials
 */
export function getUserInitials(name) {
  if (!name || typeof name !== 'string') return 'IN';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'IN';
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
