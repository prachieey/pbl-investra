/**
 * Self-check test suite for authStore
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
} from './authStore.js';

// Polyfill minimal localStorage in node environment if needed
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
console.log('🧪 RUNNING AUTH STORE SELF-CHECK SUITE');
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
assert(getCurrentUser() === null, 'Initial state: no user logged in after logout');

// 2. Demo users seeding
const users = getRegisteredUsers();
assert(users.length >= 3, `Demo users initialized (${users.length} users)`);

// 3. Login with valid demo credentials
const loginRes = loginUser({ email: DEMO_USERS[0].email, password: DEMO_USERS[0].password });
assert(loginRes.ok === true && loginRes.user.email === DEMO_USERS[0].email, 'Login with valid credentials succeeds');
assert(getCurrentUser()?.email === DEMO_USERS[0].email, 'getCurrentUser returns logged-in user');

// 4. Login with invalid password
const badPassRes = loginUser({ email: DEMO_USERS[0].email, password: 'wrongpassword' });
assert(badPassRes.ok === false, 'Login with incorrect password rejected');

// 5. Login with non-existent email
const badEmailRes = loginUser({ email: 'nobody@nowhere.com', password: 'password123' });
assert(badEmailRes.ok === false, 'Login with unknown email rejected');

// 6. Sign up new user
const testEmail = `newuser_${Date.now()}@test.ai`;
const signupRes = signupUser({
  name: 'Dev Tester',
  email: testEmail,
  password: 'secretpassword123',
  role: 'Algorithmic Trader',
});
assert(signupRes.ok === true && signupRes.user.name === 'Dev Tester', 'Sign up new user account succeeds');
assert(getCurrentUser()?.email === testEmail, 'Sign up automatically engages user session');

// 7. Duplicate signup rejected
const dupRes = signupUser({
  name: 'Dev Tester',
  email: testEmail,
  password: 'secretpassword123',
});
assert(dupRes.ok === false, 'Duplicate email registration rejected');

// 8. Update profile
const updateRes = updateUserProfile({ name: 'Dev Master Trader' });
assert(updateRes.ok === true && getCurrentUser()?.name === 'Dev Master Trader', 'Profile update modifies current user');

// 9. Quick Demo Login
const quickRes = quickDemoLogin('priya.investor@investra.ai');
assert(quickRes.ok === true && getCurrentUser()?.name === 'Priya Sharma', 'Quick Demo Login switches account smoothly');

// 10. Initials Helper
assert(getUserInitials('Alex Chen') === 'AC', 'getUserInitials computes correct initials');
assert(getUserInitials('Priya') === 'PR', 'getUserInitials handles single name');

// 11. Logout cleans up
logoutUser();
assert(getCurrentUser() === null, 'Logout clears user session');

console.log('====================================================');
console.log(`Results: ${passed} PASSED, ${failed} FAILED.`);
console.log('====================================================');

if (failed > 0) {
  process.exit(1);
} else {
  console.log('🎉 ALL AUTH STORE SELF-CHECK TESTS PASSED!');
}
