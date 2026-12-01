import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { createApp } from '../src/server.js';
import { User } from '../src/models/User.js';
import { UserWorkspace } from '../src/models/UserWorkspace.js';
import { getStockBySymbol } from '../src/services/marketData.js';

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

async function request(baseUrl, routePath, { method = 'GET', body, cookie = '' } = {}) {
  const res = await fetch(`${baseUrl}${routePath}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const setCookie = res.headers.getSetCookie
    ? res.headers.getSetCookie()
    : res.headers.get('set-cookie');
  const json = await res.json().catch(() => null);
  return { status: res.status, json, setCookie };
}

async function run() {
  console.log('==================================================================');
  console.log('INVESTRA AI — Phases 3, 4 & 5 Core Backend API Verification Suite');
  console.log('==================================================================');

  await connectDatabase();
  const app = createApp();
  const server = http.createServer(app);

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const suffix = Date.now();
  const userAEmail = `trader.a.${suffix}@example.com`;
  const userBEmail = `trader.b.${suffix}@example.com`;

  try {
    // 1. Health check
    const health = await request(baseUrl, '/api/health');
    check(
      health.status === 200 && health.json?.ok === true && health.json?.db?.connected === true,
      'Phase 1: /api/health returns 200 with connected MongoDB status'
    );

    // 2. Auth protection on Phase 3 & 4 routes
    const unauthPortfolio = await request(baseUrl, '/api/portfolio');
    const unauthWatchlist = await request(baseUrl, '/api/watchlist');
    const unauthJournal = await request(baseUrl, '/api/journal');
    check(
      unauthPortfolio.status === 401 &&
        unauthWatchlist.status === 401 &&
        unauthJournal.status === 401,
      'Phase 2: Protected portfolio, watchlist, and journal endpoints reject unauthenticated calls (401)'
    );

    // Sign up User A and User B
    const signupA = await request(baseUrl, '/api/auth/signup', {
      method: 'POST',
      body: {
        name: 'Trader Alpha',
        email: userAEmail,
        password: 'AlphaPassword99',
        experienceLevel: 'Experienced',
      },
    });
    const cookieA = parseCookieHeader(signupA.setCookie);
    check(signupA.status === 201 && cookieA.startsWith('investra_token='), 'User A signed up');

    const signupB = await request(baseUrl, '/api/auth/signup', {
      method: 'POST',
      body: {
        name: 'Trader Beta',
        email: userBEmail,
        password: 'BetaPassword99',
        experienceLevel: 'Beginner',
      },
    });
    const cookieB = parseCookieHeader(signupB.setCookie);
    check(signupB.status === 201 && cookieB.startsWith('investra_token='), 'User B signed up');

    // 3. Phase 3 — Paper Trading & Portfolio
    const reliance = getStockBySymbol('RELIANCE');
    assert.ok(reliance && reliance.price > 0, 'RELIANCE exists in marketSnapshot.json');

    const badQty = await request(baseUrl, '/api/portfolio/buy', {
      method: 'POST',
      cookie: cookieA,
      body: { symbol: 'RELIANCE', quantity: -5 },
    });
    check(badQty.status === 400, 'Phase 3a: Negative buy quantity rejected with 400');

    const overBudget = await request(baseUrl, '/api/portfolio/buy', {
      method: 'POST',
      cookie: cookieA,
      body: { symbol: 'RELIANCE', quantity: 50000 },
    });
    check(
      overBudget.status === 400 && /Insufficient virtual balance/i.test(overBudget.json?.error || ''),
      'Phase 3b: Buying beyond virtual balance is rejected with 400'
    );

    const buy1 = await request(baseUrl, '/api/portfolio/buy', {
      method: 'POST',
      cookie: cookieA,
      body: { symbol: 'RELIANCE', quantity: 10 },
    });
    check(
      buy1.status === 201 &&
        buy1.json?.portfolio?.holdings?.length === 1 &&
        buy1.json?.portfolio?.holdings[0].qty === 10 &&
        buy1.json?.portfolio?.cash === Math.round((1000000 - 10 * reliance.price) * 100) / 100,
      'Phase 3c: Buy 10 RELIANCE deducts cash accurately and records holding + transaction'
    );

    // Second buy at slightly higher valid price (+2%) to verify weighted avgPrice
    const higherPrice = Math.round(reliance.price * 1.02 * 100) / 100;
    const buy2 = await request(baseUrl, '/api/portfolio/buy', {
      method: 'POST',
      cookie: cookieA,
      body: { symbol: 'RELIANCE', quantity: 10, price: higherPrice },
    });
    const expectedAvg = Math.round(((10 * reliance.price + 10 * higherPrice) / 20) * 100) / 100;
    check(
      buy2.status === 201 &&
        buy2.json?.portfolio?.holdings[0].qty === 20 &&
        buy2.json?.portfolio?.holdings[0].avgPrice === expectedAvg,
      'Phase 3d: Additional buy recalculates weighted average purchase price accurately'
    );

    // Oversell rejected
    const overSell = await request(baseUrl, '/api/portfolio/sell', {
      method: 'POST',
      cookie: cookieA,
      body: { symbol: 'RELIANCE', quantity: 25 },
    });
    check(overSell.status === 400, 'Phase 3e: Selling more shares than owned rejected with 400');

    // Partial sell with realized P&L
    const sellPrice = Math.round(reliance.price * 1.05 * 100) / 100;
    const sell1 = await request(baseUrl, '/api/portfolio/sell', {
      method: 'POST',
      cookie: cookieA,
      body: { symbol: 'RELIANCE', quantity: 5, price: sellPrice },
    });
    const expectedRealized = Math.round(5 * (sellPrice - expectedAvg) * 100) / 100;
    check(
      sell1.status === 201 &&
        sell1.json?.portfolio?.holdings[0].qty === 15 &&
        sell1.json?.transaction?.realizedPnl === expectedRealized &&
        sell1.json?.summary?.realizedPnl === expectedRealized,
      'Phase 3f: Partial sell computes realized P&L accurately and preserves remaining holding'
    );

    // Transaction history filter
    const txRes = await request(baseUrl, '/api/portfolio/transactions?type=SELL', {
      cookie: cookieA,
    });
    check(
      txRes.status === 200 && txRes.json?.count === 1 && txRes.json?.transactions[0].type === 'SELL',
      'Phase 3g: GET /api/portfolio/transactions supports filtering by type'
    );

    // Multi-user isolation check
    const portfolioB = await request(baseUrl, '/api/portfolio', { cookie: cookieB });
    check(
      portfolioB.status === 200 &&
        portfolioB.json?.portfolio?.cash === 1000000 &&
        portfolioB.json?.portfolio?.holdings?.length === 0,
      'Phase 3h: User B portfolio is strictly isolated from User A trades'
    );

    // Portfolio reset
    const resetA = await request(baseUrl, '/api/portfolio/reset', {
      method: 'POST',
      cookie: cookieA,
    });
    check(
      resetA.status === 200 &&
        resetA.json?.portfolio?.cash === 1000000 &&
        resetA.json?.portfolio?.holdings?.length === 0 &&
        resetA.json?.portfolio?.transactions?.length === 0,
      'Phase 3i: POST /api/portfolio/reset restores ₹10,00,000 clean state'
    );

    // 4. Phase 4 — Watchlist & Trade Journal
    const addWl = await request(baseUrl, '/api/watchlist', {
      method: 'POST',
      cookie: cookieA,
      body: { symbol: 'TCS' },
    });
    check(
      addWl.status === 201 && addWl.json?.watchlist?.includes('TCS'),
      'Phase 4a: POST /api/watchlist adds stock symbol for authenticated user'
    );

    const invalidWl = await request(baseUrl, '/api/watchlist', {
      method: 'POST',
      cookie: cookieA,
      body: { symbol: 'NONEXISTENTXYZ' },
    });
    check(invalidWl.status === 404, 'Phase 4b: Unknown stock symbol rejected with 404');

    const delWl = await request(baseUrl, '/api/watchlist/TCS', {
      method: 'DELETE',
      cookie: cookieA,
    });
    check(
      delWl.status === 200 && !delWl.json?.watchlist?.includes('TCS'),
      'Phase 4c: DELETE /api/watchlist/:symbol removes stock cleanly'
    );

    const addJournal = await request(baseUrl, '/api/journal', {
      method: 'POST',
      cookie: cookieA,
      body: {
        symbol: 'INFY',
        sentiment: 'Bullish',
        tradeType: 'BUY',
        notes: 'Strong Q3 deal pipeline and steady operating margin guidance.',
      },
    });
    const entryId = addJournal.json?.entry?.id;
    check(
      addJournal.status === 201 && Boolean(entryId) && addJournal.json?.entries?.length === 1,
      'Phase 4d: POST /api/journal saves trade rationale in MongoDB'
    );

    const listJournalB = await request(baseUrl, '/api/journal', { cookie: cookieB });
    check(
      listJournalB.status === 200 && listJournalB.json?.count === 0,
      'Phase 4e: User B cannot read User A journal entries'
    );

    const delJournal = await request(baseUrl, `/api/journal/${encodeURIComponent(entryId)}`, {
      method: 'DELETE',
      cookie: cookieA,
    });
    check(
      delJournal.status === 200 && delJournal.json?.entries?.length === 0,
      'Phase 4f: DELETE /api/journal/:id deletes user journal entry'
    );

    // 5. Phase 5 — Finfluencer Claim Analyzer
    const emptyClaim = await request(baseUrl, '/api/claims/analyze', {
      method: 'POST',
      body: { text: '' },
    });
    check(emptyClaim.status === 400, 'Phase 5a: Empty claim rejected with 400');

    const hypeClaim = await request(baseUrl, '/api/claims/analyze', {
      method: 'POST',
      body: {
        text: 'URGENT!! Guaranteed multibagger! Buy RELIANCE at 1300, target 2200 in 2 weeks! 100% sure jackpot, do not miss!',
        callDate: '2026-08-10',
      },
    });
    const hypeAnalysis = hypeClaim.json?.analysis;
    check(
      hypeClaim.status === 200 &&
        hypeAnalysis?.riskLevel === 'High' &&
        hypeAnalysis?.extracted?.primarySymbol === 'RELIANCE' &&
        hypeAnalysis?.extracted?.action === 'BUY' &&
        hypeAnalysis?.extracted?.targetPrice === 2200 &&
        hypeAnalysis?.signals?.hypeWords?.length >= 3 &&
        hypeAnalysis?.signals?.hasStopLoss === false &&
        hypeAnalysis?.signals?.hasRiskDisclosure === false,
      'Phase 5b: High-risk hype claim extracts symbol/prices, flags hype words & missing risk disclosures'
    );

    check(
      hypeAnalysis?.marketContext?.available === true &&
        hypeAnalysis?.marketContext?.historicalCheck?.evaluable === true &&
        typeof hypeAnalysis?.marketContext?.historicalCheck?.actualReturnPercent === 'number',
      'Phase 5c: Claim Analyzer evaluates claim against real historical marketSnapshot.json prices'
    );

    const transparentClaim = await request(baseUrl, '/api/claims/analyze', {
      method: 'POST',
      body: {
        text: 'Educational purpose only (SEBI disclaimer: subject to market risk). Watching TCS for a swing buy around 3850 with target 4150 and strict stop loss at 3700 over 3 months.',
      },
    });
    const cleanAnalysis = transparentClaim.json?.analysis;
    check(
      transparentClaim.status === 200 &&
        cleanAnalysis?.riskLevel === 'Low' &&
        cleanAnalysis?.signals?.hasStopLoss === true &&
        cleanAnalysis?.signals?.hasRiskDisclosure === true &&
        cleanAnalysis?.signals?.hypeWords?.length === 0,
      'Phase 5d: Transparent educational claim with stop-loss and SEBI disclosure scores Low risk'
    );
  } finally {
    const emails = [userAEmail, userBEmail];
    const users = await User.find({ email: { $in: emails } }).select('_id');
    await UserWorkspace.deleteMany({ userId: { $in: users.map((u) => u._id) } });
    await User.deleteMany({ email: { $in: emails } });
    server.close();
    await disconnectDatabase();
  }

  console.log(`\n✅ ALL ${passed} CORE BACKEND API CHECKS PASSED!\n`);
}

run().catch((err) => {
  console.error('❌ Core API test suite failed:', err);
  process.exit(1);
});
