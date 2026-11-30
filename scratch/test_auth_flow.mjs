/**
 * scratch/test_auth_flow.mjs
 * End-to-end authentication and endpoint verification suite
 */

import {
  getRegisteredUsers,
  getCurrentUser,
  loginUser,
  signupUser,
  logoutUser,
  quickDemoLogin,
  updateUserProfile,
  getUserInitials,
  DEMO_USERS,
} from '../_legacy_vite_app/src/lib/authStore.js';

// Polyfill minimal localStorage in node environment
if (typeof window === 'undefined' || !window.localStorage) {
  const store = {};
  global.window = {
    localStorage: {
      getItem: (k) => store[k] || null,
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
      clear: () => { for (const k in store) delete store[k]; },
    },
    dispatchEvent: () => {},
  };
}

console.log('====================================================');
console.log('🧪 TESTING AUTH SYSTEM & ENDPOINTS');
console.log('====================================================');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`✅ PASS: ${message}`);
    passed++;
  } else {
    console.error(`❌ FAIL: ${message}`);
    failed++;
  }
}

// 1. Initial State
logoutUser();
assert(getCurrentUser() === null, 'Session starts empty upon logout');

// 2. Demo User Login
const demo1 = DEMO_USERS[0];
const loginRes = loginUser({ email: demo1.email, password: demo1.password });
assert(loginRes.ok === true, 'Demo user Alex Chen logs in successfully');
assert(loginRes.user.name === 'Alex Chen', 'User name is Alex Chen');
assert(loginRes.user.role === 'Lead Quantitative Strategist', 'User role is Lead Quantitative Strategist');
assert(getCurrentUser()?.email === demo1.email, 'Current user persisted in session');

// 3. User initials calculation
assert(getUserInitials(loginRes.user.name) === 'AC', 'Initials for Alex Chen are AC');
assert(getUserInitials('Priya Sharma') === 'PS', 'Initials for Priya Sharma are PS');
assert(getUserInitials('Single') === 'SI', 'Initials for single name are first 2 chars');

// 4. Quick Demo Login switch
const quickRes = quickDemoLogin('priya.investor@investra.ai');
assert(quickRes.ok === true && getCurrentUser()?.name === 'Priya Sharma', 'Quick 1-click switch to Priya Sharma succeeds');

// 5. Profile Update
const updateRes = updateUserProfile({ role: 'Chief Risk Officer', plan: 'Institutional Alpha' });
assert(updateRes.ok === true, 'Profile updates successfully');
assert(getCurrentUser()?.role === 'Chief Risk Officer', 'Updated role reflected in session');
assert(getCurrentUser()?.plan === 'Institutional Alpha', 'Updated plan reflected in session');

// 6. Sign up new user
const uniqueEmail = `trader_${Date.now()}@investra.ai`;
const signupRes = signupUser({
  name: 'Kavita Rao',
  email: uniqueEmail,
  password: 'mypassword2026',
  role: 'Algorithmic Portfolio Manager',
});
assert(signupRes.ok === true, 'New account registration succeeds');
assert(signupRes.user.email === uniqueEmail, 'Registered email matches');
assert(getCurrentUser()?.email === uniqueEmail, 'New user automatically logged in');

// 7. Input validation edge cases
const shortPass = signupUser({ name: 'Short', email: 'short@test.ai', password: '123' });
assert(shortPass.ok === false, 'Password < 6 chars rejected');

const badEmail = signupUser({ name: 'Bad', email: 'not-an-email', password: 'password123' });
assert(badEmail.ok === false, 'Invalid email pattern rejected');

const dupEmail = signupUser({ name: 'Dup', email: uniqueEmail, password: 'password123' });
assert(dupEmail.ok === false, 'Duplicate email registration blocked');

// 8. Logout
const logoutRes = logoutUser();
assert(logoutRes.ok === true && getCurrentUser() === null, 'Logout clears active session');

// 9. HTTP Endpoint probe on Vite dev server (port 5175)
async function probeEndpoints() {
  console.log('\n--- Checking Dev Server Endpoints (port 5175) ---');
  const routes = [
    '/',
    '/login',
    '/signin',
    '/signup',
    '/register',
    '/auth',
    '/profile',
    '/trading',
    '/discover',
    '/compare',
    '/insights',
    '/finfluencers',
  ];

  for (const route of routes) {
    try {
      const res = await fetch(`http://localhost:5175${route}`);
      assert(res.status === 200, `Endpoint http://localhost:5175${route} returned 200 OK`);
    } catch (err) {
      assert(false, `Endpoint http://localhost:5175${route} error: ${err.message}`);
    }
  }

  console.log('====================================================');
  console.log(`Results: ${passed} PASSED, ${failed} FAILED.`);
  console.log('====================================================');
  if (failed > 0) process.exit(1);
}

probeEndpoints();
