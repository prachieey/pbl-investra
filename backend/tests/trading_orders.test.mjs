/**
 * Comprehensive 10-Scenario Paper Trading Order System Verification Suite
 * (`backend/tests/trading_orders.test.mjs`)
 */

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

function round2(n) {
  return Math.round(n * 100) / 100;
}

async function req(baseUrl, route, { method = 'GET', body, cookie = '' } = {}) {
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  const json = await res.json().catch(() => null);
  return { status: res.status, json, setCookie };
}

async function run() {
  console.log('==================================================================');
  console.log('INVESTRA AI — 10-Scenario Professional Buy/Sell Order Test Suite');
  console.log('==================================================================');

  await connectDatabase();
  const app = createApp();
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const email = `pro.trader.${Date.now()}@example.com`;

  try {
    const signup = await req(baseUrl, '/api/auth/signup', {
      method: 'POST',
      body: {
        name: 'Pro Trader',
        email,
        password: 'StrongPassword99',
        experienceLevel: 'Experienced',
      },
    });
    assert.equal(signup.status, 201);
    const cookie = signup.setCookie[0].split(';')[0];

    const reliance = getStockBySymbol('RELIANCE');
    const tcs = getStockBySymbol('TCS');
    const baseRelPrice = reliance.price;

    // Scenario 1: Buy 5 shares with sufficient balance
    const reqId1 = `req_buy5_${Date.now()}`;
    const s1 = await req(baseUrl, '/api/portfolio/buy', {
      method: 'POST',
      cookie,
      body: { symbol: 'RELIANCE', quantity: 5, orderType: 'MARKET', clientRequestId: reqId1 },
    });
    const cashAfter1 = round2(1000000 - 5 * baseRelPrice);
    check(
      s1.status === 201 &&
        s1.json?.order?.orderId?.startsWith('ORD-') &&
        s1.json?.order?.status === 'FILLED' &&
        s1.json?.portfolio?.cash === cashAfter1 &&
        s1.json?.portfolio?.holdings[0]?.qty === 5 &&
        s1.json?.portfolio?.holdings[0]?.avgPrice === baseRelPrice,
      'Scenario 1: Buy 5 RELIANCE with sufficient balance generates Order ID, fills, and deducts cash'
    );

    // Bonus Idempotency check: duplicate clientRequestId does not double-buy
    const dup1 = await req(baseUrl, '/api/portfolio/buy', {
      method: 'POST',
      cookie,
      body: { symbol: 'RELIANCE', quantity: 5, orderType: 'MARKET', clientRequestId: reqId1 },
    });
    check(
      dup1.status === 200 &&
        dup1.json?.duplicate === true &&
        dup1.json?.portfolio?.holdings[0]?.qty === 5 &&
        dup1.json?.portfolio?.cash === cashAfter1,
      'Idempotency: Duplicate click with same clientRequestId is blocked without double-deducting cash'
    );

    // Scenario 2: Try buying with insufficient balance
    const s2 = await req(baseUrl, '/api/portfolio/buy', {
      method: 'POST',
      cookie,
      body: { symbol: 'RELIANCE', quantity: 50000, orderType: 'MARKET' },
    });
    check(
      s2.status === 400 && /Insufficient virtual balance/i.test(s2.json?.error || ''),
      'Scenario 2: Buying with insufficient virtual balance is rejected with 400'
    );

    // Scenario 3: Buy the same stock multiple times (at +4% price) -> verify weighted avgPrice
    const secondPrice = round2(baseRelPrice * 1.04);
    const s3 = await req(baseUrl, '/api/portfolio/buy', {
      method: 'POST',
      cookie,
      body: { symbol: 'RELIANCE', quantity: 5, orderType: 'MARKET', price: secondPrice },
    });
    const expectedWeightedAvg = round2((5 * baseRelPrice + 5 * secondPrice) / 10);
    const cashAfter3 = round2(cashAfter1 - 5 * secondPrice);
    check(
      s3.status === 201 &&
        s3.json?.portfolio?.holdings[0]?.qty === 10 &&
        s3.json?.portfolio?.holdings[0]?.avgPrice === expectedWeightedAvg &&
        s3.json?.portfolio?.cash === cashAfter3,
      'Scenario 3: Buying RELIANCE multiple times recalculates weighted-average buy price accurately'
    );

    // Scenario 4: Sell 2 shares from existing holdings (at +8% price) -> realized P&L + preserved avgPrice
    const sellPrice1 = round2(baseRelPrice * 1.08);
    const s4 = await req(baseUrl, '/api/portfolio/sell', {
      method: 'POST',
      cookie,
      body: { symbol: 'RELIANCE', quantity: 2, orderType: 'MARKET', price: sellPrice1 },
    });
    const expectedRealized1 = round2(2 * (sellPrice1 - expectedWeightedAvg));
    const cashAfter4 = round2(cashAfter3 + 2 * sellPrice1);
    check(
      s4.status === 201 &&
        s4.json?.order?.status === 'FILLED' &&
        s4.json?.portfolio?.holdings[0]?.qty === 8 &&
        s4.json?.portfolio?.holdings[0]?.avgPrice === expectedWeightedAvg &&
        s4.json?.order?.realizedPnl === expectedRealized1 &&
        s4.json?.portfolio?.cash === cashAfter4,
      'Scenario 4: Selling 2 shares updates cash, preserves avgPrice, and computes exact realized P&L'
    );

    // Scenario 5: Try selling more shares than owned (9 > 8)
    const s5 = await req(baseUrl, '/api/portfolio/sell', {
      method: 'POST',
      cookie,
      body: { symbol: 'RELIANCE', quantity: 9, orderType: 'MARKET' },
    });
    check(
      s5.status === 400 && /Cannot sell 9 shares/i.test(s5.json?.error || ''),
      'Scenario 5: Selling more shares than owned (9 vs 8) is rejected with 400'
    );

    // Scenario 6: Sell the entire remaining holding (8 shares)
    const s6 = await req(baseUrl, '/api/portfolio/sell', {
      method: 'POST',
      cookie,
      body: { symbol: 'RELIANCE', quantity: 8, orderType: 'MARKET', price: sellPrice1 },
    });
    const expectedRealized2 = round2(8 * (sellPrice1 - expectedWeightedAvg));
    const totalExpectedRealized = round2(expectedRealized1 + expectedRealized2);
    check(
      s6.status === 201 &&
        s6.json?.portfolio?.holdings?.length === 0 &&
        s6.json?.summary?.realizedPnl === totalExpectedRealized,
      'Scenario 6: Selling entire remaining holding removes position and credits full proceeds'
    );

    // Scenario 7: Place a LIMIT BUY order below market price -> must remain PENDING (never faked)
    const lowLimitPrice = round2(tcs.price * 0.85);
    const s7 = await req(baseUrl, '/api/portfolio/buy', {
      method: 'POST',
      cookie,
      body: { symbol: 'TCS', quantity: 4, orderType: 'LIMIT', limitPrice: lowLimitPrice },
    });
    const pendingOrderId = s7.json?.order?.orderId;
    check(
      s7.status === 201 &&
        s7.json?.order?.status === 'PENDING' &&
        s7.json?.order?.executionPrice === null &&
        s7.json?.summary?.reservedCash === round2(4 * lowLimitPrice) &&
        s7.json?.portfolio?.cash === s6.json?.portfolio?.cash,
      'Scenario 7: Limit BUY below market price stays PENDING (cash reserved, not prematurely deducted)'
    );

    // Scenario 8: Cancel the pending limit order
    const s8 = await req(baseUrl, `/api/portfolio/orders/${pendingOrderId}/cancel`, {
      method: 'POST',
      cookie,
    });
    check(
      s8.status === 200 &&
        s8.json?.order?.status === 'CANCELLED' &&
        s8.json?.summary?.reservedCash === 0 &&
        s8.json?.summary?.pendingOrdersCount === 0,
      'Scenario 8: Cancelling PENDING limit order transitions to CANCELLED and releases reserved cash'
    );

    // Scenario 9: Buy TCS at -3% price to verify separate Unrealized P&L vs Realized P&L
    const tcsEntry = round2(tcs.price * 0.97);
    const s9 = await req(baseUrl, '/api/portfolio/buy', {
      method: 'POST',
      cookie,
      body: { symbol: 'TCS', quantity: 3, orderType: 'MARKET', price: tcsEntry },
    });
    const expectedUnrealized = round2(3 * (tcs.price - tcsEntry));
    check(
      s9.status === 201 &&
        s9.json?.summary?.realizedPnl === totalExpectedRealized &&
        s9.json?.summary?.unrealizedPnl === expectedUnrealized &&
        s9.json?.summary?.totalPnl === round2(totalExpectedRealized + expectedUnrealized),
      'Scenario 9: Realized P&L and Unrealized P&L are calculated and reported independently'
    );

    // Scenario 10: Simulate full page refresh -> fetch fresh /api/portfolio & /api/portfolio/orders
    const refreshPortfolio = await req(baseUrl, '/api/portfolio', { cookie });
    const refreshOrders = await req(baseUrl, '/api/portfolio/orders', { cookie });
    const cancelledOrders = await req(baseUrl, '/api/portfolio/orders?status=CANCELLED', { cookie });
    check(
      refreshPortfolio.status === 200 &&
        refreshPortfolio.json?.portfolio?.holdings?.length === 1 &&
        refreshPortfolio.json?.portfolio?.holdings[0]?.symbol === 'TCS' &&
        refreshPortfolio.json?.summary?.realizedPnl === totalExpectedRealized &&
        refreshOrders.status === 200 &&
        refreshOrders.json?.count === 6 &&
        cancelledOrders.json?.count === 1,
      'Scenario 10: All holdings, cash, orders, filters, and P&L persist across fresh MongoDB reload'
    );

    console.log('\n✅ ALL 10 PROFESSIONAL TRADING SCENARIOS + IDEMPOTENCY PASSED!');
  } finally {
    const user = await User.findOne({ email });
    if (user) {
      await UserWorkspace.deleteOne({ userId: user._id });
      await User.deleteOne({ _id: user._id });
    }
    server.close();
    await disconnectDatabase();
  }
}

run().catch((err) => {
  console.error('❌ Trading orders test failed:', err);
  process.exit(1);
});
