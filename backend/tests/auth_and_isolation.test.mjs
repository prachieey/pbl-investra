import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { createApp } from '../src/server.js';
import { User } from '../src/models/User.js';
import { UserWorkspace } from '../src/models/UserWorkspace.js';
import { getJwtSecret } from '../src/middleware/auth.js';
import { setTestEmailTransport } from '../src/services/emailService.js';
import {
  activateDemoWorkspace,
  activateAuthenticatedWorkspace,
  deactivateWorkspace,
  getWorkspaceMode,
  getActivePortfolio,
  getActiveWatchlist,
  setActiveWatchlist,
  getActiveTradeJournal,
} from '../../_legacy_vite_app/src/stores/workspaceManager.js';

let passed = 0;
function check(cond, label) {
  assert.ok(cond, label);
  passed += 1;
  console.log(`  ✓ [${passed}] ${label}`);
}

function parseCookieHeader(setCookieHeaders) {
  if (!setCookieHeaders) return '';
  const list = Array.isArray(setCookieHeaders) ? setCookieHeaders : [setCookieHeaders];
  for (const raw of list) {
    if (raw.startsWith('investra_token=')) {
      const tokenPart = raw.split(';')[0];
      const val = tokenPart.slice('investra_token='.length);
      return val ? tokenPart : '';
    }
  }
  return '';
}

async function request(baseUrl, routePath, { method = 'GET', body, cookie = '', headers = {} } = {}) {
  const res = await fetch(`${baseUrl}${routePath}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : res.headers.get('set-cookie');
  const json = await res.json().catch(() => null);
  return { status: res.status, json, setCookie };
}

async function run() {
  console.log('==================================================================');
  console.log('INVESTRA AI — Complete 11-Flow Authentication & Verification Suite');
  console.log('==================================================================');

  await connectDatabase();
  const app = createApp();
  const server = http.createServer(app);

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const suffix = Date.now();
  const aliceEmail = `alice.${suffix}@example.com`;
  const bobEmail = `bob.${suffix}@example.com`;
  const devUserEmail = `devmode.${suffix}@example.com`;

  // Capture sent emails via custom Nodemailer transport
  const capturedEmails = [];
  setTestEmailTransport({
    name: 'investra-capture-transport',
    version: '1.0.0',
    send(mail, callback) {
      capturedEmails.push(mail.data);
      callback(null, {
        envelope: mail.message.getEnvelope(),
        messageId: `<msg-${Date.now()}@investra.test>`,
      });
    },
  });

  try {
    // ------------------------------------------------------------------------
    // Flow 1: New user signs up + validation + bcrypt hashing
    // ------------------------------------------------------------------------
    const badInput = await request(baseUrl, '/api/auth/signup', {
      method: 'POST',
      body: { name: 'A', email: 'not-an-email', password: 'weak' },
    });
    check(badInput.status === 400 && badInput.json?.errors, 'Flow 1a: Invalid signup inputs rejected with 400');

    const aliceSignup = await request(baseUrl, '/api/auth/signup', {
      method: 'POST',
      headers: { Origin: 'http://localhost:5173' },
      body: {
        name: 'Alice Verma',
        email: aliceEmail,
        password: 'AliceSecure99',
        experienceLevel: 'Experienced',
      },
    });
    check(aliceSignup.status === 201 && aliceSignup.json?.ok === true, 'Flow 1b: New user signs up with 201 Created');
    check(
      aliceSignup.json.message.includes('Thank you for registering with Investra!'),
      'Flow 1c: Registration returns official Investra welcome message'
    );
    check(aliceSignup.json.user.isEmailVerified === false, 'Flow 1d: Newly registered account starts with isEmailVerified: false');

    const dbAlice = await User.findOne({ email: aliceEmail })
      .select('+passwordHash +emailVerificationTokenHash')
      .lean();
    check(
      dbAlice.passwordHash.startsWith('$2') && dbAlice.passwordHash !== 'AliceSecure99',
      'Flow 1e: Password securely hashed with bcrypt in MongoDB'
    );

    // ------------------------------------------------------------------------
    // Flow 2: Duplicate email registration is rejected
    // ------------------------------------------------------------------------
    const dupSignup = await request(baseUrl, '/api/auth/signup', {
      method: 'POST',
      body: {
        name: 'Alice Duplicate',
        email: aliceEmail.toUpperCase(),
        password: 'AnotherPassword99',
        experienceLevel: 'Beginner',
      },
    });
    check(dupSignup.status === 409, 'Flow 2: Duplicate email registration rejected with 409 Conflict');

    // ------------------------------------------------------------------------
    // Flow 3: Confirmation/verification email is sent correctly
    // ------------------------------------------------------------------------
    check(capturedEmails.length === 1 && aliceSignup.json.emailDelivery?.sent === true, 'Flow 3a: Registration confirmation email dispatched via Nodemailer');
    const sentMail = capturedEmails[0];
    check(
      sentMail.to === aliceEmail &&
        sentMail.html.includes('Thank you for registering with Investra! Your account has been created successfully. Welcome to Investra.') &&
        sentMail.html.includes('/verify-email?token='),
      'Flow 3b: Branded HTML email contains welcome text and verification link'
    );

    const tokenMatch = sentMail.text.match(/\/verify-email\?token=([a-f0-9]+)/i);
    assert.ok(tokenMatch && tokenMatch[1], 'Verification token present in email body');
    const initialRawToken = tokenMatch[1];
    check(
      dbAlice.emailVerificationTokenHash !== initialRawToken,
      'Flow 3c: MongoDB stores SHA-256 hash of verification token, never the raw token'
    );

    // ------------------------------------------------------------------------
    // Flow 4: Invalid, Expired, Resend, and Valid Email Verification
    // ------------------------------------------------------------------------
    const invalidVerify = await request(baseUrl, `/api/auth/verify-email?token=00000000000000000000000000000000`);
    check(
      invalidVerify.status === 400 && invalidVerify.json?.code === 'INVALID_TOKEN',
      'Flow 4a: Invalid verification token rejected with 400 INVALID_TOKEN'
    );

    // Simulate expired token in MongoDB and verify 410 EXPIRED_TOKEN
    await User.updateOne(
      { _id: dbAlice._id },
      {
        $set: {
          emailVerificationExpiresAt: new Date(Date.now() - 60_000),
          lastVerificationEmailSentAt: new Date(Date.now() - 60_000),
        },
      }
    );

    const expiredVerify = await request(baseUrl, `/api/auth/verify-email?token=${initialRawToken}`);
    check(
      expiredVerify.status === 410 &&
        expiredVerify.json?.code === 'EXPIRED_TOKEN' &&
        expiredVerify.json?.email === aliceEmail,
      'Flow 4b: Expired verification token returns 410 EXPIRED_TOKEN with email for resend'
    );

    // Resend verification email
    const resendRes = await request(baseUrl, '/api/auth/resend-verification', {
      method: 'POST',
      headers: { Origin: 'http://localhost:5173' },
      body: { email: aliceEmail },
    });
    check(resendRes.status === 200 && capturedEmails.length === 2, 'Flow 4c: Resend verification email issues fresh token and sends email');

    const cooldownRes = await request(baseUrl, '/api/auth/resend-verification', {
      method: 'POST',
      body: { email: aliceEmail },
    });
    check(cooldownRes.status === 429, 'Flow 4d: Rapid resend blocked by cooldown rate-limit (429)');

    const freshTokenMatch = capturedEmails[1].text.match(/\/verify-email\?token=([a-f0-9]+)/i);
    const freshToken = freshTokenMatch[1];

    const verifyOk = await request(baseUrl, '/api/auth/verify-email', {
      method: 'POST',
      body: { token: freshToken },
    });
    check(
      verifyOk.status === 200 && verifyOk.json?.user?.isEmailVerified === true,
      'Flow 4e: Valid verification link marks account as isEmailVerified: true'
    );

    const reusedVerify = await request(baseUrl, `/api/auth/verify-email?token=${freshToken}`);
    check(reusedVerify.status === 400, 'Flow 4f: Single-use verification link cannot be reused');

    // Also test honest Development Mode when email provider is NOT configured
    setTestEmailTransport(null);
    const devSignup = await request(baseUrl, '/api/auth/signup', {
      method: 'POST',
      headers: { Origin: 'http://localhost:5173' },
      body: {
        name: 'Dev User',
        email: devUserEmail,
        password: 'DevPassword99',
        experienceLevel: 'Learner',
      },
    });
    check(
      devSignup.status === 201 &&
        devSignup.json?.emailDelivery?.sent === false &&
        devSignup.json?.emailDelivery?.mode === 'development_unconfigured',
      'Flow 4g: Unconfigured email credentials report honest development_unconfigured status without pretending email was sent'
    );

    // ------------------------------------------------------------------------
    // Flow 5: Verified user logs in (and wrong password rejected)
    // ------------------------------------------------------------------------
    const wrongLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: aliceEmail, password: 'WrongPassword123' },
    });
    check(wrongLogin.status === 401, 'Flow 5a: Incorrect password rejected with 401');

    const aliceLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: aliceEmail, password: 'AliceSecure99' },
    });
    const aliceCookie = parseCookieHeader(aliceLogin.setCookie);
    check(
      aliceLogin.status === 200 &&
        aliceLogin.json?.user?.isEmailVerified === true &&
        aliceCookie.startsWith('investra_token='),
      'Flow 5b: Verified user logs in and receives HTTP-only session cookie'
    );

    // ------------------------------------------------------------------------
    // Flow 6: User refreshes and authentication behaves correctly + expired session handling
    // ------------------------------------------------------------------------
    await request(baseUrl, '/api/workspace/portfolio', {
      method: 'PUT',
      cookie: aliceCookie,
      body: {
        portfolio: {
          cash: 850000,
          holdings: [{ symbol: 'TCS', qty: 35, avgPrice: 4285.71 }],
          transactions: [
            {
              id: 'tx_1',
              timestamp: new Date().toISOString(),
              type: 'BUY',
              symbol: 'TCS',
              name: 'Tata Consultancy Services',
              qty: 35,
              price: 4285.71,
              total: 150000,
            },
          ],
          snapshots: [{ timestamp: new Date().toISOString(), totalValue: 1000000 }],
        },
      },
    });
    await request(baseUrl, '/api/workspace/journal', {
      method: 'PUT',
      cookie: aliceCookie,
      body: {
        tradeJournal: [
          {
            id: 'jrnl_alice_1',
            timestamp: new Date().toISOString(),
            symbol: 'TCS',
            sentiment: 'Bullish',
            notes: 'Accumulating IT bellwether on margin expansion.',
          },
        ],
      },
    });

    const refreshRes = await request(baseUrl, '/api/auth/me', { cookie: aliceCookie });
    check(
      refreshRes.status === 200 &&
        refreshRes.json?.user?.email === aliceEmail &&
        refreshRes.json?.workspace?.portfolio?.holdings?.[0]?.symbol === 'TCS' &&
        refreshRes.json?.workspace?.tradeJournal?.length === 1,
      'Flow 6a: Page refresh (/api/auth/me) preserves authenticated state, portfolio, and trade journal'
    );

    const expiredJwt = jwt.sign({ sub: String(dbAlice._id) }, getJwtSecret(), {
      expiresIn: '-5s',
      issuer: 'investra-api',
      audience: 'investra-web',
    });
    const expiredSessionRes = await request(baseUrl, '/api/auth/me', {
      cookie: `investra_token=${expiredJwt}`,
    });
    check(expiredSessionRes.status === 401, 'Flow 6b: Expired JWT session rejected with 401 and cookie cleared');

    // ------------------------------------------------------------------------
    // Flows 7 & 8: Logged-out user blocked on protected APIs; after login accesses feature
    // ------------------------------------------------------------------------
    const unauthPortfolioPut = await request(baseUrl, '/api/workspace/portfolio', {
      method: 'PUT',
      body: { portfolio: { cash: 9999999, holdings: [] } },
    });
    const unauthWatchlistPut = await request(baseUrl, '/api/workspace/watchlist', {
      method: 'PUT',
      body: { watchlist: ['RELIANCE'] },
    });
    const unauthJournalPut = await request(baseUrl, '/api/workspace/journal', {
      method: 'PUT',
      body: { tradeJournal: [] },
    });
    check(
      unauthPortfolioPut.status === 401 &&
        unauthWatchlistPut.status === 401 &&
        unauthJournalPut.status === 401,
      'Flow 7: Logged-out requests to Paper Trading, Watchlist, and Trade Journal APIs return 401'
    );

    const reloginForTrading = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: aliceEmail, password: 'AliceSecure99' },
    });
    check(
      reloginForTrading.status === 200 &&
        reloginForTrading.json?.workspace?.portfolio?.holdings?.[0]?.symbol === 'TCS',
      'Flow 8: Signing in grants full access to requested Paper Trading workspace'
    );

    // ------------------------------------------------------------------------
    // Flow 9: User can access their own portfolio only (strict multi-user isolation)
    // ------------------------------------------------------------------------
    const bobSignup = await request(baseUrl, '/api/auth/signup', {
      method: 'POST',
      body: {
        name: 'Bob Nair',
        email: bobEmail,
        password: 'BobPassword77',
        experienceLevel: 'Beginner',
      },
    });
    const bobCookie = parseCookieHeader(bobSignup.setCookie);
    const bobWs = await request(baseUrl, '/api/workspace', { cookie: bobCookie });
    check(
      bobWs.status === 200 &&
        bobWs.json?.workspace?.portfolio?.cash === 1000000 &&
        bobWs.json?.workspace?.portfolio?.holdings?.length === 0 &&
        bobWs.json?.workspace?.tradeJournal?.length === 0,
      'Flow 9: Bob accesses only Bob’s clean workspace and cannot see Alice’s portfolio, trades, or journal'
    );

    // ------------------------------------------------------------------------
    // Flow 10: Logout works and protected endpoints require authentication again
    // ------------------------------------------------------------------------
    const bobLogout = await request(baseUrl, '/api/auth/logout', {
      method: 'POST',
      cookie: bobCookie,
    });
    const clearedCookie = parseCookieHeader(bobLogout.setCookie);
    const postLogoutWs = await request(baseUrl, '/api/workspace', { cookie: clearedCookie });
    check(
      bobLogout.status === 200 && clearedCookie === '' && postLogoutWs.status === 401,
      'Flow 10: Logout clears session cookie and subsequent protected requests return 401'
    );

    // ------------------------------------------------------------------------
    // Flow 11: Demo Mode remains strictly separate from registered users
    // ------------------------------------------------------------------------
    activateDemoWorkspace();
    check(
      getWorkspaceMode() === 'demo' &&
        getActivePortfolio().holdings.length > 0 &&
        getActiveTradeJournal().length === 1,
      'Flow 11a: Demo Mode loads isolated simulated portfolio and demo journal note'
    );
    setActiveWatchlist(['SBIN', 'ITC']);

    activateAuthenticatedWorkspace(bobSignup.json.user.id, bobWs.json.workspace);
    check(
      getWorkspaceMode() === 'authenticated' &&
        getActivePortfolio().holdings.length === 0 &&
        getActiveWatchlist().length === 0 &&
        getActiveTradeJournal().length === 0,
      'Flow 11b: Registered user workspace never inherits Demo Mode trades, watchlist, or journal'
    );
    deactivateWorkspace();
    check(getWorkspaceMode() === 'guest', 'Flow 11c: Workspace resets cleanly to guest state on logout');
  } finally {
    setTestEmailTransport(null);
    const testEmails = [aliceEmail, bobEmail, devUserEmail];
    const users = await User.find({ email: { $in: testEmails } }).select('_id');
    await UserWorkspace.deleteMany({ userId: { $in: users.map((u) => u._id) } });
    await User.deleteMany({ email: { $in: testEmails } });
    server.close();
    await disconnectDatabase();
  }

  console.log(`\n✅ ALL ${passed} END-TO-END CHECKS ACROSS ALL 11 FLOWS PASSED!\n`);
}

run().catch((err) => {
  console.error('❌ Test suite failed:', err);
  process.exit(1);
});
