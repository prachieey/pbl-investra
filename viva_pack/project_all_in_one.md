# INVESTRA AI — Complete Project Handover Pack (All-in-One)

> Compact all-in-one version combining sections 01–10 (under 60,000 characters). Generated strictly from the actual repository code, `package.json`, and configs. No secrets included.

---

# 01 — Project Overview

- **Project Name:** INVESTRA AI — Investment Intelligence & Decision Support Platform.
- **Live Frontend:** `https://pbl-investra.vercel.app` | **Live Backend API:** `https://pbl-investra-api.vercel.app` (proxied under `/api/*` by `_legacy_vite_app/vercel.json`)
- **Repository:** `prachieey/pbl-investra` (`https://github.com/prachieey/pbl-investra.git`)
- **Active App Location:** Frontend in `_legacy_vite_app/`; Backend in `backend/`. (The repo root also contains an unused default Next.js 16 scaffold `package.json` named `next-temp`; see Section 10.)
- **Purpose:** Educational, dark-theme fintech web app for Indian NSE large-cap equities. Users explore 16 NSE stocks and 4 indices with delayed/live quotes and 90-day charts, compare up to 3 stocks, run deterministic keyword sentiment analysis on sample headlines, practice virtual paper trading (₹10,00,000), and evaluate public finfluencer calls against real daily closes. Supports browser-only **Demo Mode** (`localStorage`) and real **Authenticated Accounts** (Express + MongoDB). Not a broker, not SEBI-registered, not ML.

## Main Features & Routes (`_legacy_vite_app/src/App.jsx`)

| Feature | Route(s) | Page File (`_legacy_vite_app/src/pages/`) |
|---|---|---|
| Dashboard | `/` | `Dashboard.jsx` |
| Discover & Stock Detail | `/discover`, `/discover/:symbol` | `Discover.jsx`, `StockDetail.jsx` |
| Compare | `/compare` | `Compare.jsx` |
| AI Insights | `/insights` | `Insights.jsx` |
| Paper Trading & Watchlist | `/trading`, `/portfolio` (→ `/trading`), `/watchlist` | `Trading.jsx`, `WatchlistPage.jsx` |
| Finfluencers (4 tabs) | `/finfluencers` (`?tab=profiles\|tracker\|analyzer\|method`), `/finfluencers/profile/:id`, `/finfluencers/:id` | `Finfluencers.jsx`, `ProfileDetail.jsx`, `FinfluencerDetail.jsx` |
| Auth, Verify & Profile | `/login`, `/signup`, `/register`, `/verify-email`, `/profile` | `AuthPage.jsx`, `VerifyEmailPage.jsx`, `ProfilePage.jsx` |
| Fallback | `*` | `NotFound.jsx` |

*(Protected routes via `ProtectedRoute`: `/trading`, `/portfolio`, `/watchlist`, `/profile`.)*

## Real vs Sample vs Simulated vs Rule-Based

| Area | Classification | Truth |
|---|---|---|
| 16 NSE Stocks & 4 Indices | **Real (Delayed Snapshot + Live Overlay)** | `yahoo-finance2` → `marketSnapshot.json` (`2026-11-30T06:55:17.439Z`) + 30s live overlay via `/api/market-quotes`. Deterministic fallback only if snapshot missing. |
| Paper Trading & Journal | **Simulated (Real Persistence)** | Virtual ₹10,00,000; persisted in MongoDB (`UserWorkspace`) or Demo `localStorage`. |
| Auth & Email Verification | **Real (Full-Stack)** | `bcryptjs` (12 rounds), HTTP-only JWT cookie (`investra_token`), MongoDB, Nodemailer SMTP / Resend API. |
| News & Sentiment | **Sample + Rule-Based** | 40 fictional headlines (`news.js`); deterministic keyword lexicon (`sentiment.js`). |
| Quick Take & Compare Insights | **Rule-Based** | `if/else` rules over snapshot prices, volatility, P/E, 52W high. |
| Finfluencer Profiles & Call Tracker | **User-Entered + Real Prices** | Starts empty; calls evaluated against real daily closes (`callEvaluator.js`). |
| Claim Analyzer | **Rule-Based (Backend)** | Regex/hype scanner + snapshot backtest (`backend/src/services/claimAnalyzer.js`). |
| Methodology Demo | **Fictional Sample + Rule-Based** | 8 fictional profiles + 81 synthetic calls (`finfluencers.js`), 100-pt formula (`credibility.js`). |

---

# 02 — Tech Stack & Services

## Frontend (`_legacy_vite_app/package.json`)
- **Runtime:** `react` (`^19.3.1`), `react-dom` (`^19.3.1`), `react-router-dom` (`^7.18.4`), `recharts` (`^3.10.1`), `lucide-react` (`^1.61.0`), `yahoo-finance2` (`^4.0.6` — Node/serverless only), `@vercel/functions` (`^3.12.0` — `metric()` in `api/market-quotes.js`).
- **Dev:** `vite` (`^8.3.4`), `@vitejs/plugin-react` (`^6.1.2`), `tailwindcss` (`^3.4.19`), `postcss` (`^8.5.31`), `autoprefixer` (`^10.6.1`), `oxlint` (`^1.88.0`).
- **`@emailjs/browser`:** **Not present** (removed in commit `f4cb6f8`; replaced by backend Nodemailer/Resend).

## Backend (`backend/package.json`)
- **Runtime:** `express` (`^5.1.0`), `mongoose` (`^8.13.0`), `bcryptjs` (`^3.0.2`), `jsonwebtoken` (`^9.0.2`), `cookie-parser` (`^1.4.7`), `cors` (`^2.8.5`), `dotenv` (`^16.4.7`), `nodemailer` (`^10.6.2`).
- **Dev:** `mongodb-memory-server` (`^10.1.4` — local embedded MongoDB fallback + automated tests).

## Architecture Checklist
- **Backend:** **Yes** (`backend/src/server.js`, deployed to `pbl-investra-api.vercel.app`).
- **Database:** **Yes** (MongoDB via Mongoose; local dev falls back to `127.0.0.1:27017` or embedded `mongodb-memory-server` in `backend/.data/mongodb`; Demo Mode uses `localStorage`).
- **Authentication:** **Yes** (bcrypt + 7-day HTTP-only JWT cookie `investra_token` + SHA-256 24h email verification token + optional Demo Mode).
- **Server-Side Code:** **Yes** (`backend/`, `_legacy_vite_app/api/market-quotes.js`, `_legacy_vite_app/server/liveQuotesMiddleware.js`, `_legacy_vite_app/scripts/fetchMarketData.mjs`).

## External Services
- **Yahoo Finance (`yahoo-finance2`):** Delayed/live NSE quotes & 90d history. No API key. Runs in Node script, Vite middleware, and Vercel Function (never browser).
- **SMTP / Resend API:** Registration verification emails (`backend/src/services/emailService.js`). Needs `SMTP_*` or `RESEND_API_KEY` (optional in local dev).
- **MongoDB Atlas:** Production DB (`MONGODB_URI`).
- **Hosting (Vercel):** Frontend (`pbl-investra`, `_legacy_vite_app/vercel.json`) builds Vite → `dist/`, serves `/api/market-quotes`, proxies `/api/*` to `pbl-investra-api.vercel.app`, and falls back to `/index.html`. Backend (`pbl-investra-api`, `backend/vercel.json`) rewrites `/(.*)` → `/api/index`.

---

# 03 — Architecture & Data Flow

## Folder Summary
- `_legacy_vite_app/api/market-quotes.js`: Vercel serverless live-quote endpoint.
- `_legacy_vite_app/scripts/`: `dev.mjs` (starts backend + Vite), `fetchMarketData.mjs` (writes `marketSnapshot.json`).
- `_legacy_vite_app/server/liveQuotesMiddleware.js`: Local Vite middleware for `/api/market-quotes` (30s cache).
- `_legacy_vite_app/src/data/`: `marketSnapshot.json`, `snapshotLoader.js`, `stocks.js`, `indices.js`, `news.js`, `finfluencers.js`.
- `_legacy_vite_app/src/lib/`: `workspaceManager.js`, `apiClient.js`, `liveMarketStore.js`, `portfolioStore.js`, `watchlistStore.js`, `profileStore.js`, `callStore.js`, `callEvaluator.js`, `credibility.js`, `sentiment.js`, `quickTake.js`, `compareInsights.js`, `stockUtils.js`, `format.js`, `userConstants.js`, plus `*.selfcheck.js`.
- `_legacy_vite_app/src/context/AuthContext.jsx` & `hooks/`: `useAuth`, `usePortfolio`, `useWatchlist`, `useMarketData`, `useCountUp`.
- `backend/src/`: `server.js`, `config/db.js`, `middleware/auth.js`, `models/User.js`, `models/UserWorkspace.js`, `routes/` (`auth`, `workspace`, `portfolio`, `watchlist`, `journal`, `claim`), `services/` (`emailService`, `claimAnalyzer`, `marketData`).

## Data Flow
```text
[Market] fetchMarketData.mjs --(yahoo-finance2)--> marketSnapshot.json -> snapshotLoader -> stocks.js & indices.js
         + liveMarketStore.js polls GET /api/market-quotes every 30s -> mutates STOCKS/INDICES + increments version

[State]  AuthContext (GET /api/auth/me)
           |-- authenticated -> workspaceManager -> apiClient (cookie investra_token) -> Express -> MongoDB
           |-- demo          -> workspaceManager -> localStorage["investra_demo_workspace_v2"]
           +-- guest         -> read-only public pages; ProtectedRoute renders LoginRequiredCard

[Email]  POST /api/auth/signup -> bcrypt(12) + User/Workspace + SHA-256 token (24h) -> emailService (SMTP/Resend)
         -> /verify-email?token=... -> POST /api/auth/verify-email -> isEmailVerified = true
```
- **State Management:** No Redux/Zustand. Uses `AuthContext`, pub/sub singleton stores (`Set` listeners), and URL query params (`useSearchParams`).

---

# 04 — Data Sources & Storage

- **Market Data:** Yahoo Finance (`yahoo-finance2`). Snapshot `meta.fetchedAt`: `2026-11-30T06:55:17.439Z` (16 stocks, 4 indices, `failed: []`, 90 trading days `2026-07-21` to `2026-11-30`, `TATAMOTORS` → `TMCV.NS`). Refresh via `cd _legacy_vite_app && npm run refresh-data`. Fallback: deterministic Park-Miller LCG (`createSeededRng`, anchored `2026-10-22`).
- **News (`news.js`):** 40 fictional sample headlines (`2026-10-08` to `2026-10-22`).
- **Sentiment Lexicon (`sentiment.js`):** Static dictionaries (106 positive, 125 negative, 8 single-word + 4 two-word negators, 9 intensifiers). Rule-based.
- **Finfluencers:** Real Profiles/Tracker start empty (user-entered + real daily closes). Methodology Demo (`finfluencers.js`) has 8 fictional profiles + 81 synthetic calls (`2025-11` to `2026-10`).
- **Dashboard Chart:** 30D MTM of current holdings against real closes, post-trade equity snapshots, or real 30D NIFTY 50 benchmark when 0 holdings/trades.

## All `localStorage` Keys
1. `investra_demo_mode_active_v2` (`workspaceManager.js`): `"true"` when Demo Mode is active.
2. `investra_demo_workspace_v2` (`workspaceManager.js`): JSON `{ portfolio: { cash, holdings[], transactions[], snapshots[] }, watchlist[], compareSymbols[], tradeJournal[], finfluencerProfiles[], finfluencerCalls[] }`. Pre-seeded with 20 TCS, 35 RELIANCE, 4 watchlist symbols, 2 compare symbols, 1 journal note.
3. `investra_notice_v2_dismissed` (`portfolioStore.js`): `"true"` once V2 trading reset banner is dismissed.
- **Purged Legacy Keys (10):** `investra_profile_v1`, `investra_portfolio_v1`, `investra_portfolio_v2`, `investra_watchlist_v1`, `investra_compare_v1`, `investra_profiles_v1`, `investra_calls_v1`, `investra_users_v1`, `investra_session_v1`, `investra_welcome_emails_v1`.
- **Not in `localStorage`:** JWT (`investra_token` HTTP-only cookie) and authenticated user data (MongoDB).

---

# 05 — Features Explained

1. **Dashboard (`/` — `Dashboard.jsx`):** 4 index tiles, animated portfolio value (`useCountUp`), 3-mode AreaChart (30D MTM / Ledger / NIFTY 50), Sector Donut (Portfolio vs Universe), Top 4 Gainers/Pullbacks, 8-stock grid, Sentiment teaser. *Limit:* MTM projects current quantities retroactively over 30 days.
2. **Discover (`/discover` — `Discover.jsx`):** Search, 7 sort modes, sector pills, Watchlist-only filter, Grid/Table toggle, URL-synced params (`filterAndSortStocks`). *Limit:* Fixed 16 NSE large-caps.
3. **Stock Detail (`/discover/:symbol` — `StockDetail.jsx`):** `1W`/`1M`/`3M` AreaChart, 52W position bar, 4-bullet Quick Take (`generateQuickTake`), user holding card, 3 peers, sample sentiment, up to 3 tracked calls. *Limit:* Daily closes only (max 90 trading days).
4. **Compare (`/compare` — `Compare.jsx`):** Up to 3 stocks, 2 presets, Base-100 rebased LineChart (`generateRebasedSeries`), comparison table with "Best" badges, 3–5 insight bullets (`generateCompareInsights`). Syncs `compareSymbols` to workspace.
5. **AI Insights (`/insights` — `Insights.jsx`):** Market Mood (`+0.21 Positive` across 40 sample headlines), distribution donut, per-stock leaderboard, filterable sample news feed, live text sentiment analyzer (`analyzeText`). *Limit:* Sample headlines + static lexicon.
6. **Paper Trading, Journal & Watchlist (`/trading`, `/watchlist` — `Trading.jsx`, `TradeJournalSection.jsx`, `WatchlistPage.jsx`):** Protected by `ProtectedRoute`. BUY/SELL ticket, confirmation modal, holdings + allocation donut, transaction ledger, portfolio reset, Trade Journal (`POST/DELETE /api/journal`). Authenticated mode validates trades on Express + MongoDB; Demo Mode uses `localStorage`. *Limit:* Virtual only; no brokerage/STT, limit orders, shorting, or fractional shares.
7. **Finfluencers (`/finfluencers` — `Finfluencers.jsx`, `ProfileDetail.jsx`, `FinfluencerDetail.jsx`):**
   - *Profiles (`?tab=profiles`):* Empty-start user directory, anonymization (`Finfluencer A/B`), SEBI status, JSON import/export; no subjective scores on real people.
   - *Call Tracker (`?tab=tracker`):* Logs BUY/SELL calls with source URL; `evaluateCall()` checks daily closes; hides hit rate until `closedCalls >= 5`.
   - *Claim Analyzer (`?tab=analyzer`):* `POST /api/claims/analyze` flags hype/missing disclosures and backtests against `marketSnapshot.json`.
   - *Methodology Demo (`?tab=method`):* 8 fictional profiles, 81 calls, 0–100 score (`credibility.js`).
8. **Auth & Profile (`/login`, `/signup`, `/verify-email`, `/profile` — `AuthPage.jsx`, `VerifyEmailPage.jsx`, `ProfilePage.jsx`):** Signup/login with password rules (8+ chars, letter + number), Demo Mode entry, 24h email verification with 30s resend cooldown, profile edit & password change. *Limit:* No forgot-password flow; verification is a badge, not a hard access gate.

---

# 06 — Algorithms, Formulas & Key Excerpts

## 1. Paper Trading (`portfolioStore.js` & `portfolioRoutes.js`)
- `INITIAL_CASH = 1,000,000` (₹10,00,000). Whole positive integers only.
- **Weighted Avg (BUY):** `newAvg = round2((oldQty * oldAvg + qty * price) / (oldQty + qty))`.
- **Realized P&L (SELL):** `realizedPnl = round2(qty * price - qty * avgPrice)`. Partial sell keeps `avgPrice`.
- **Portfolio Value:** `cash + sum(qty * currentPrice)`. **Unrealized P&L:** `holdingsValue - investedAmount`. **Day Change:** `sum(qty * (currentPrice - prevClose))`.
- **Server Price Guard:** Accepts client price only within ±15% of snapshot price.
- *Example (RELIANCE ₹1,386, prevClose ₹1,382.60):* Buy 10 @ ₹1,300, then 10 @ ₹1,386 → `avgPrice = ₹1,343`, `holdingsValue = ₹27,720`, `unrealizedPnL = +₹860 (+3.20%)`, `dayChange = +₹68`. Sell 5 @ ₹1,386 → `realizedPnl = +₹215`.

```js
// portfolioStore.js (BUY weighted average)
const totalQty = existing.qty + qty;
const newAvg = Math.round(((existing.qty * existing.avgPrice + cost) / totalQty) * 100) / 100;
updatedHoldings[existingIndex] = { symbol: stock.symbol, qty: totalQty, avgPrice: newAvg };
const newCash = Math.round((current.cash - cost) * 100) / 100;
```

## 2. Sentiment Scoring (`sentiment.js`)
- **Lexicon:** 106 positive (24 w=2, 82 w=1), 125 negative (33 w=2, 92 w=1), 8 single-word + 4 two-word negators (3-word lookback flips polarity), 9 intensifiers (2-word lookback ×1.5).
- **Formula:** `score = clamp(round2(netScore / (max(|netScore|, matchCount) + 1.5)), -1, 1)`.
- **Thresholds:** `> 0.15` Positive; `< -0.15` Negative; else Neutral. **Confidence:** `High` (`matchCount >= 3` or `matchCount >= 2 && |score| >= 0.35`), `Medium` (`matchCount >= 1 && |score| >= 0.25`), else `Low`.
- **Market Mood:** Mean of 40 headlines = `+0.21` (`Positive`: 24 pos, 5 neu, 11 neg).
- *Example (`news-2`):* "INFY **beats**(+2) ... **stellar**(+2) ... **growth**(+1)" → `netScore = 5`, `denom = max(5,3) + 1.5 = 6.5` → `score = +0.77` (`Positive`, `High`).

```js
// sentiment.js (score normalization)
const multiplier = hasIntensifier ? 1.5 : 1.0;
netScore += (isNegated ? -basePolarity : basePolarity) * weight * multiplier;
const clampedScore = Math.max(-1, Math.min(1, Math.round((netScore / (Math.max(Math.abs(netScore), matchedTerms.length) + 1.5)) * 100) / 100));
```

## 3. Compare Metrics (`stockUtils.js` & `Compare.jsx`)
- **Period Return:** `(endPrice - startPrice) / startPrice × 100` (7/30/90 bars).
- **Rebased Series:** `round2((p_t / p_0) * 100)`.
- **Annualized Volatility:** `round1(sqrt(sum((r_i - mean)^2) / (N - 1)) * sqrt(252) * 100)`.
- **52W Position:** `clamp(round1((price - low52) / (high52 - low52) * 100), 0, 100)`. **Dist from High:** `max(0, round2((high52 - price) / high52 * 100))`.
- **"Best" Rules:** Higher wins for Day Change, 1M/3M Return, Market Cap, Sentiment; Lower wins for Volatility, P/E, Dist from 52W High.
- *Example (RELIANCE):* 1M `+14.07%` (1215→1386), Volatility `27.9%`, 52W Pos `50.9%`, Dist from High `14.01%`.

## 4. Quick Take Rules (`quickTake.js`)
- 30D: `>=4%` Strong / `>=0%` Constructive / `>=-4%` Mild / `<-4%` Pullback.
- 52W Dist: `<=5%` Peak / `<=15%` Upper-quartile / `>15%` Discount.
- Vol: `<15%` Low / `<=24%` Moderate / `>24%` Dynamic. P/E: `<16` Attractive / `<=35` Balanced / `>35` Premium.
- *Example (RELIANCE):* `+14.07%` (Strong), `14.0%` (Upper-quartile), `27.9%` (Dynamic), `22.84x` (Balanced).

## 5. Call Evaluator (`callEvaluator.js`)
- Validates BUY (`target > entry > stopLoss`) or SELL (`target < entry < stopLoss`) and date within snapshot window. Loops `i = startIndex + 1` over daily `close`. BUY: `close >= target` → `Target hit`; `close <= stopLoss` → `Stop-loss hit`; else `Open`. Single daily close prevents same-day target/SL ambiguity. Return %: BUY `(exit - entry)/entry × 100`, SELL `(entry - exit)/entry × 100`. Hit rate hidden if `closedCalls < 5`.
- *Example:* RELIANCE BUY `2026-07-21` (entry ₹1,303.70, target ₹1,400, SL ₹1,250) → hits SL on `2026-09-15` at ₹1,235.30 (day 39, `-5.25%`).

```js
// callEvaluator.js (BUY daily-close loop)
for (let i = startIndex + 1; i < history.length; i++) {
  const { close } = history[i];
  if (close >= target) return { status: 'Target hit', exitPrice: close, returnPercent: Number((((close - entry) / entry) * 100).toFixed(2)) };
  if (close <= stopLoss) return { status: 'Stop-loss hit', exitPrice: close, returnPercent: Number((((close - entry) / entry) * 100).toFixed(2)) };
}
```

## 6. Credibility Score — Fictional Demo (`credibility.js`)
- Base 100 pts: Hit Rate `30` (`hitRate/100 × 30`), Avg Return `20` (`clamp(10 + avgReturn × 0.67, 0, 20)`), Risk Discipline `20` (`stopLossRatio × 20`), Track Record `15` (`min(10, calls/12 × 10) + min(5, yearsActive)`), Transparency `15` (`discloses ? 10 : 0` + `registeredAdvisorClaim ? 5 : 0` *[truthiness bug; see Sec 10]*).
- Penalties: Guaranteed returns `-20`, Undisclosed promos `-10`, `<10` calls `-5`. Labels: `>=75` Strong, `50–74` Mixed, `<50` Weak.
- *Example (`aarav-trades`):* `21.8 + 12.6 + 20.0 + 13.2 + 15.0 = 82.6`, 0 penalties → **83 (`Strong signals`)**.

## 7. Market Fetch Script (`scripts/fetchMarketData.mjs`)
```js
chartRes = await fetchWithRetry(() => yf.chart(activeTicker, { period1: startDate, period2: today, interval: '1d' }), `Chart ${symbol}`);
const history = (chartRes?.quotes || []).filter((q) => typeof q?.close === 'number' && q.close > 0).slice(-90).map((q) => ({
  date: new Date(q.date).toISOString().slice(0, 10), close: Math.round(q.close * 100) / 100,
  open: Math.round((q.open || q.close) * 100) / 100, high: Math.round((q.high || q.close) * 100) / 100, low: Math.round((q.low || q.close) * 100) / 100,
}));
```

---

# 07 — How to Run, Test & Deploy

- **Prereqs:** Node.js `>= 22.0.0`, npm.
- **Install:** `cd _legacy_vite_app && npm install` and `cd ../backend && npm install`.
- **Commands (inside `_legacy_vite_app/`):**
  - `npm run dev` (starts backend 5001 + Vite via `scripts/dev.mjs`)
  - `npm run dev:client` (Vite only; `vite.config.js` auto-starts backend unless `VITE_DISABLE_AUTO_BACKEND=1`)
  - `npm run dev:server` (Express only), `npm run build`, `npm run preview`, `npm run lint` (`oxlint`)
  - `npm run fetch-data`, `npm run refresh-data` (backs up snapshot then fetches)
- **Tests:**
  - `node _legacy_vite_app/src/lib/callEvaluator.selfcheck.js` / `sentiment.selfcheck.js` / `credibility.selfcheck.js`
  - `cd backend && npm run test:all`
- **Env Var Names Only:**
  - *Backend (`backend/.env`):* `PORT`, `NODE_ENV`, `APP_BASE_URL`, `MONGODB_URI`, `MONGODB_DB_NAME`, `JWT_SECRET` (**required**, 32+ chars), `CLIENT_ORIGINS`, `EMAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `RESEND_API_KEY`.
  - *Frontend (`_legacy_vite_app/.env`):* Optional `BACKEND_PORT`, `VITE_BACKEND_ORIGIN`, `VITE_DISABLE_AUTO_BACKEND`. (Legacy `VITE_EMAILJS_*` in `.env.example` are unused.)
- **Vercel Config:** `_legacy_vite_app/vercel.json` builds `dist/`, routes `/api/market-quotes` locally, proxies `/api/(.*)` to `https://pbl-investra-api.vercel.app/api/$1`, and rewrites SPA routes to `/index.html`. `backend/vercel.json` rewrites `/(.*)` to `/api/index`.
- **Refresh & Redeploy:** Run `cd _legacy_vite_app && npm run refresh-data`, verify `failed: []` and `meta.fetchedAt`, run `npm run build`, commit `marketSnapshot.json`, and `git push`.

---

# 08 — Security, Privacy, Limitations & Future Scope

- **Stored:** Bcrypt password hashes (12 rounds), SHA-256 verification token hashes (24h TTL), and per-user workspaces in MongoDB (`User`, `UserWorkspace`). 7-day JWT in HTTP-only `investra_token` cookie. Demo sandbox in `localStorage["investra_demo_workspace_v2"]`.
- **NOT Stored:** Plaintext passwords, JWTs in `localStorage`, KYC/bank/payment data, or EmailJS keys.
- **Third-Party Data:** MongoDB Atlas receives account + virtual workspace data; SMTP/Resend receives `email`, `name`, verification URL; Yahoo Finance receives only NSE tickers (no user data).
- **Controls:** Security headers (`nosniff`, `DENY`, `Referrer-Policy`), strict CORS allowlist, 512 KB body limit, IP auth rate limiter (30/15m), ±15% server price band on paper trades, HTML escaping in emails.
- **Limitations:** Educational prototype only (not SEBI-registered, not financial advice); virtual capital only; 16-stock universe; unofficial Yahoo Finance feed; rule-based heuristics (no ML); fictional news & demo finfluencers; no forgot-password flow; in-memory rate limiter resets on serverless cold starts.
- **Future Scope:** Licensed real-time NSE WebSockets, live news + FinBERT/LLM pipeline, forgot-password + Redis rate limiting, limit/stop-loss paper orders with fee simulation.

---

# 09 — Viva Q&A (30 Likely + 10 Tricky Gotchas)

## 30 Likely Questions
1. **What is INVESTRA AI?** Educational NSE equity decision-support and paper-trading app (React, Vite, Express, MongoDB) combining delayed/live NSE data with transparent rule-based analytics.
2. **Real or fake market data?** Real delayed/EOD NSE data via `yahoo-finance2` (`2026-11-30`) + 30s live overlay (`/api/market-quotes`); synthetic fallback only if snapshot missing.
3. **Why `yahoo-finance2`?** Free, no API key, runs server-side (no CORS); official NSE feeds require commercial licenses.
4. **Why both snapshot JSON and `/api/market-quotes`?** Snapshot gives fast offline-safe load + 90-day history; `/api/market-quotes` overlays fresh prices every 30s.
5. **Why `TATAMOTORS` → `TMCV.NS`?** Tata Motors NSE demerger (`TMCV.NS`/`TMPV.NS`); documented in `meta.replaced`.
6. **Real AI/ML in AI Insights?** No — deterministic keyword lexicon (`sentiment.js`), transparently labeled.
7. **Why rule-based instead of ML?** <1 ms browser execution, zero API cost, 100% deterministic, fully explainable matched keywords.
8. **Are headlines real?** No — 40 fictional sample headlines in `news.js`.
9. **Backend & database?** Yes — Express 5 + Mongoose 8 + MongoDB (`backend/`), deployed at `pbl-investra-api.vercel.app`.
10. **Guest / no-login usage?** Public pages work read-only; Demo Mode gives an isolated `localStorage` sandbox.
11. **How is Demo Mode isolated?** `workspaceManager.js` separates `'authenticated'`, `'demo'`, and `'guest'`, and purges 10 legacy v1 keys on boot.
12. **Auth security?** `bcryptjs` (12 rounds) + 7-day `httpOnly` `SameSite=Lax` JWT cookie (`investra_token`).
13. **Email verification / EmailJS?** `@emailjs/browser` was removed; backend uses SHA-256 24h tokens + Nodemailer SMTP or Resend API.
14. **Weighted average BUY formula?** `(oldQty * oldAvg + qty * price) / (oldQty + qty)`.
15. **Realized P&L formula?** `sellQty * sellPrice - sellQty * avgPrice` (partial sell keeps `avgPrice`).
16. **Can users spoof trade prices?** No — `resolveExecutionPrice()` enforces a ±15% band around the server's snapshot price.
17. **Why Base-100 rebasing on Compare?** Fair percentage comparison across stocks with very different rupee prices.
18. **Annualized Volatility formula?** Sample std dev ($N-1$) of daily returns × $\sqrt{252}$.
19. **How does Call Tracker evaluate?** Loops chronologically over daily closes after `callDate` checking target vs stop-loss.
20. **Why no scores for real finfluencers?** Avoids bias/defamation; real profiles show only neutral facts (hit rate hidden if `<5` closed calls).
21. **What does Claim Analyzer do?** `POST /api/claims/analyze` flags hype/missing disclosures and backtests against `marketSnapshot.json`.
22. **Why React + Vite + Tailwind?** Fast HMR, clean SPA bundling, rapid dark-glass UI, native Recharts integration.
23. **Why no Redux?** Only 3 small state domains; React Context + pub/sub stores avoid boilerplate.
24. **How does SPA routing work on Vercel?** `_legacy_vite_app/vercel.json` rewrites non-API/asset routes to `/index.html`.
25. **How are cookies kept same-origin on Vercel?** Frontend `vercel.json` proxies `/api/*` to `pbl-investra-api.vercel.app`.
26. **How did you test?** 3 frontend self-check scripts (`callEvaluator`, `sentiment`, `credibility`) + 2 backend integration suites (`mongodb-memory-server`).
27. **Why NIFTY 50 on Dashboard for new users?** Honest UX — avoids fake portfolio gains before any trades exist.
28. **How does Dashboard MTM chart work?** Multiplies current holdings by real 30-day daily closes + current cash; also offers Post-Trade Ledger view.
29. **What if Yahoo Finance fails during demo?** `liveMarketStore.js` catches errors and seamlessly keeps serving `marketSnapshot.json`.
30. **Next production step?** Licensed NSE WebSockets, live news + FinBERT, forgot-password flow, Redis rate limiting.

## 10 Tricky "Gotcha" Questions
1. **"Where is the AI in INVESTRA AI?"** Branding for automated decision support; current capstone uses transparent rule-based heuristics (explicitly labeled in UI).
2. **"Why is the app in `_legacy_vite_app/` with Next.js in root?"** Unused `next-temp` scaffold left in root; real deployed app is `_legacy_vite_app/` + `backend/`.
3. **"Can sarcasm fool your sentiment analyzer?"** Yes — 3-word lookback lexicon cannot parse sarcasm or complex clauses (documented limitation).
4. **"Why does Vikram 10x Picks get 5 transparency pts?"** Known bug in `credibility.js:221` — `'No registration claimed'` is a truthy string; should check `=== 'Claims SEBI registration'`.
5. **"What if intraday price hit stop-loss then bounced to target?"** Daily-close evaluation cannot see intraday order; documented limitation.
6. **"Isn't 30D MTM misleading for a brand-new buy?"** It's a retroactive holdings view; Post-Trade Ledger toggle shows actual trade equity.
7. **"Does `backend/src/services/marketData.js` work standalone on Vercel?"** Known risk: its relative path `../../../_legacy_vite_app/...` may be missing if `backend/` deploys isolated (unverified on live Vercel).
8. **"Can attackers brute-force login on Vercel?"** `rateLimitAuth` resets on serverless cold starts; production needs Redis.
9. **"Why do Quick Take/Compare still say 'simulated sessions'?"** Legacy copy from before real Yahoo Finance snapshots were integrated.
10. **"Where is Forgot Password?"** Scoped to future work; signed-in password change is implemented.

---

# 10 — Problems Found & Verification Spot-Check

## Issues Found
1. **Bug (`credibility.js:221`):** `profile?.registeredAdvisorClaim ? 5 : 0` awards +5 pts even for `'No registration claimed'`.
2. **Unused Root Next.js Scaffold:** Root `package.json` (`next-temp`, Next 16.4.6) is untouched; real app is in `_legacy_vite_app/` + `backend/`.
3. **Standalone Vercel Path Risk (`backend/src/services/marketData.js:6-9`):** Relative path to `_legacy_vite_app/src/data/marketSnapshot.json` may fail if `backend/` deploys isolated (**Unverified** on live Vercel).
4. **No Forgot-Password Flow:** Only signed-in password change exists.
5. **In-Memory Rate Limiter (`backend/src/middleware/auth.js:91`):** Resets on Vercel serverless cold starts.
6. **Stale EmailJS Docs:** `_legacy_vite_app/.env.example` & `README.md` still list `VITE_EMAILJS_*` after `@emailjs/browser` was removed.
7. **Env Var Name Mismatch:** `README.md` says `FRONTEND_URL`; backend uses `APP_BASE_URL` and `CLIENT_ORIGINS`.
8. **Outdated Copy:** `quickTake.js:31` & `compareInsights.js:52` say `"across simulated sessions"` on real snapshot data.
9. **Stale JSDoc Keys:** `profileStore.js:3` & `callStore.js:3` still mention purged v1 keys.
10. **Prop Mismatch (`FinfluencerDetail.jsx:72`):** Passes `actionLabel` to `EmptyState` instead of `actionText` (**Unverified**).
11. **Hard-Coded Dates:** `stocks.js:34` (`2026-10-22`), `news.js`, `finfluencers.js`, `profileStore.js:286` (`2026-11-29`), `ClaimAnalyzerTab.jsx:22,28` (`2026-08-10`).
12. **Verification Not a Hard Gate:** `ProtectedRoute.jsx` checks `hasAccess`, not `isEmailVerified`.

## Accuracy Verification Spot-Check (25 Confirmed Items)
Confirmed directly in repo files: (1) `_legacy_vite_app/package.json` exact versions & no `@emailjs/browser`; (2) `backend/package.json` exact versions; (3) root `package.json` (`next-temp`); (4) `marketSnapshot.json` `meta.fetchedAt` `2026-11-30T06:55:17.439Z`, 16 stocks, 4 indices, `TMCV.NS`; (5) `App.jsx` routes & guards; (6) `_legacy_vite_app/vercel.json` proxy & SPA rewrite; (7) `backend/vercel.json` & `api/index.js`; (8) `workspaceManager.js` active & 10 purged keys; (9) `portfolioStore.js` `NOTICE_KEY` & trade math; (10) `sentiment.js` lexicon counts (106/125/8+4/9) & `±0.15` thresholds; (11) `stockUtils.js` volatility & rebasing; (12) `quickTake.js` thresholds; (13) `compareInsights.js` rules; (14) `callEvaluator.js` daily-close loop & `closedCalls >= 5`; (15) `credibility.js` weights, penalties & line 221 bug; (16) `news.js` 40 headlines; (17) `finfluencers.js` 8 profiles / 81 calls; (18) `fetchMarketData.mjs` 90-day slice; (19) `api/market-quotes.js` & `liveQuotesMiddleware.js`; (20) `liveMarketStore.js` 30s polling; (21) `auth.js` `investra_token` & `rateLimitAuth`; (22) `authRoutes.js` bcrypt 12, SHA-256 24h token, 30s cooldown; (23) `portfolioRoutes.js` ±15% price band; (24) `emailService.js` SMTP/Resend/dev fallback; (25) `claimAnalyzer.js` hype rules & `0–100` risk bands.
