# 10 — Problems Found & Accuracy Verification

An honest audit of inconsistencies, bugs, risks, and unfinished items found while reading the actual codebase — so nothing surprises you during a viva.

## Issues & Inconsistencies Found

### High Priority (Could Come Up in Viva)
1. **Truthiness Bug in Credibility Scoring (`_legacy_vite_app/src/lib/credibility.js`, line 221):**
   `const regPts = profile?.registeredAdvisorClaim ? 5 : 0;`
   In `finfluencers.js`, every fictional profile sets `registeredAdvisorClaim` to either `'Claims SEBI registration'` or `'No registration claimed'`. Because `'No registration claimed'` is a non-empty string, it is truthy in JavaScript — so **all 8 profiles receive +5 transparency points**, including `viral-vikram` and `rajesh-rockets`.
2. **Unused Next.js Template in Repo Root (`package.json`, `src/app/page.tsx`):**
   The root directory contains an untouched `create-next-app` scaffold (`"name": "next-temp"`, Next.js `16.4.6`) with empty route folders (`src/app/dashboard`, etc.), while the real INVESTRA AI frontend sits inside `_legacy_vite_app/`. An examiner opening the root `package.json` first could be confused unless you explain this immediately.
3. **Backend Relative Path to `marketSnapshot.json` (`backend/src/services/marketData.js`, lines 6–9):**
   `SNAPSHOT_PATH` resolves `../../../_legacy_vite_app/src/data/marketSnapshot.json`. Locally this works, but if `backend/` is deployed standalone to Vercel (`pbl-investra-api`), `_legacy_vite_app/` may not be present in the Vercel function bundle — which would make `/api/portfolio/buy|sell` and `/api/claims/analyze` unable to find stock prices. *(Status on live Vercel: **Unverified** — app was not executed during this read-only audit.)*
4. **No "Forgot Password" Flow:**
   Users can change passwords while signed in (`POST /api/auth/change-password`), but there is no forgot-password / reset-token flow if a user forgets their password.
5. **In-Memory Rate Limiter on Serverless (`backend/src/middleware/auth.js`, lines 91–114):**
   `attemptsByIp` is a JavaScript `Map` in process memory. On Vercel serverless functions, cold starts or multiple instances reset this counter.

### Medium Priority (Docs / Wording Mismatches)
6. **Stale EmailJS References (`_legacy_vite_app/.env.example` & `README.md`):**
   `@emailjs/browser` was removed in commit `f4cb6f8`, and actual emails are sent by `backend/src/services/emailService.js` (Nodemailer/Resend). However, `_legacy_vite_app/.env.example` and `README.md` still document `VITE_EMAILJS_SERVICE_ID`, `VITE_EMAILJS_TEMPLATE_ID`, and `VITE_EMAILJS_PUBLIC_KEY`.
7. **Backend Env Var Name Mismatch in `README.md`:**
   `README.md` (line 78) mentions `FRONTEND_URL`, whereas the actual backend code (`emailService.js`, `server.js`, `backend/.env.example`) uses `APP_BASE_URL` and `CLIENT_ORIGINS`.
8. **Outdated "Simulated Sessions" Copy (`quickTake.js` line 31, `compareInsights.js` line 52):**
   Both files still output `"across simulated sessions"` even when real Yahoo Finance snapshot data is loaded.
9. **Stale JSDoc Storage Keys (`profileStore.js` line 3, `callStore.js` line 3):**
   Comments still say `Key: "investra_profiles_v1"` and `Key: "investra_calls_v1"`, even though `workspaceManager.js` actively deletes those legacy keys and stores profiles/calls inside `investra_demo_workspace_v2` or MongoDB.
10. **Inconsistent `EmptyState` Prop in `FinfluencerDetail.jsx` (line 72):**
    Passes `actionLabel="← Return to Methodology Demo"`, whereas `StockDetail.jsx` and `ProfileDetail.jsx` pass `actionText`. *(Whether `EmptyState.jsx` accepts `actionLabel` was not verified — marked **Unverified**.)*

### Low Priority (Hard-Coded Dates & Minor Quirks)
11. **Hard-Coded Dates in Static/Fallback Files:**
    - `stocks.js` line 34: fallback history anchored to `'2026-10-22T00:00:00Z'`.
    - `news.js`: sample headlines dated `2026-10-08` to `2026-10-22`.
    - `finfluencers.js`: sample calls dated `2025-11` to `2026-10`.
    - `profileStore.js` line 286: `sebiCheckedOn = '2026-11-29'` hard-coded in research-directory importer.
    - `ClaimAnalyzerTab.jsx` lines 22 & 28: sample claims hard-coded to `2026-08-10` (falls outside the 90-day window once the snapshot moves past ~Dec 2026).
12. **Unverified Users Not Blocked From Protected Routes:**
    `ProtectedRoute.jsx` checks `hasAccess` (`authenticated` or `demo`), not `user.isEmailVerified`. Email verification acts as a status badge rather than an access gate.

---

## Accuracy Verification Spot-Check (25 Verified Items)

All items below were directly read and confirmed in the repository files (without modifying or running the app):

1. `_legacy_vite_app/package.json` — verified exact versions: `react ^19.3.1`, `vite ^8.3.4`, `tailwindcss ^3.4.19`, `recharts ^3.10.1`, `lucide-react ^1.61.0`, `react-router-dom ^7.18.4`, `yahoo-finance2 ^4.0.6`, `@vercel/functions ^3.12.0`, `@emailjs/browser` absent.
2. `backend/package.json` — verified exact versions: `express ^5.1.0`, `mongoose ^8.13.0`, `bcryptjs ^3.0.2`, `jsonwebtoken ^9.0.2`, `cookie-parser ^1.4.7`, `cors ^2.8.5`, `dotenv ^16.4.7`, `nodemailer ^10.6.2`, `mongodb-memory-server ^10.1.4`.
3. Root `package.json` — verified `"name": "next-temp"`, `next 16.4.6` (unused scaffold).
4. `_legacy_vite_app/src/data/marketSnapshot.json` — verified `meta.fetchedAt = "2026-11-30T06:55:17.439Z"`, `stockCount: 16`, `indexCount: 4`, `failed: []`, `TATAMOTORS -> TMCV.NS`.
5. `_legacy_vite_app/src/App.jsx` — verified all 14 page routes, `GuestRoute`, `ProtectedRoute`, `/portfolio` redirect to `/trading`.
6. `_legacy_vite_app/vercel.json` — verified `/api/market-quotes` self-route, `/api/(.*)` proxy to `https://pbl-investra-api.vercel.app/api/$1`, SPA fallback to `/index.html`.
7. `backend/vercel.json` & `backend/api/index.js` — verified rewrite `/(.*)` → `/api/index`.
8. `_legacy_vite_app/src/lib/workspaceManager.js` — verified `DEMO_ACTIVE_KEY = 'investra_demo_mode_active_v2'`, `DEMO_WORKSPACE_KEY = 'investra_demo_workspace_v2'`, `INITIAL_CASH = 1000000`, and 10 `LEGACY_MIXED_KEYS`.
9. `_legacy_vite_app/src/lib/portfolioStore.js` — verified `NOTICE_KEY = 'investra_notice_v2_dismissed'`, `buyStock`, `sellStock`, `buyStockAsync`, `sellStockAsync`, `computePortfolioMetrics`.
10. `_legacy_vite_app/src/lib/sentiment.js` — verified 106 `POSITIVE_TERMS`, 125 `NEGATIVE_TERMS`, 8 `NEGATORS`, 4 `TWO_WORD_NEGATORS`, 9 `INTENSIFIERS`, thresholds `±0.15`, `scaleDenominator`, `analyzeText`, `marketMood`.
11. `_legacy_vite_app/src/lib/stockUtils.js` — verified `calculatePeriodChange`, `calculateVolatility` (`N-1`, `Math.sqrt(252)`), `get52WeekPosition`, `getDistanceFromHigh`, `generateRebasedSeries`, `filterAndSortStocks`.
12. `_legacy_vite_app/src/lib/quickTake.js` — verified `generateQuickTake` thresholds (`4.0`, `0`, `-4.0`; `5.0`, `15.0`; `15.0`, `24.0`; `16.0`, `35.0`).
13. `_legacy_vite_app/src/lib/compareInsights.js` — verified `generateCompareInsights` 5-bullet rules and `"across simulated sessions"` wording.
14. `_legacy_vite_app/src/lib/callEvaluator.js` — verified `validateCallPrices`, `evaluateCall`, `calculateCallStats`, and `canShowHitRate: closedCalls >= 5`.
15. `_legacy_vite_app/src/lib/credibility.js` — verified `SCORE_WEIGHTS`, `PENALTY_VALUES`, `computeFinfluencerStats`, and line 221 `registeredAdvisorClaim` truthiness bug.
16. `_legacy_vite_app/src/data/news.js` — verified 40 fictional headlines (`news-1` to `news-40`).
17. `_legacy_vite_app/src/data/finfluencers.js` — verified 8 fictional profiles and 81 recommendations.
18. `_legacy_vite_app/scripts/fetchMarketData.mjs` — verified `STOCK_METADATA`, `YAHOO_TICKER_MAP`, `INDEX_DEFINITIONS`, 90-day slice.
19. `_legacy_vite_app/api/market-quotes.js` & `server/liveQuotesMiddleware.js` — verified `/api/market-quotes` GET handler, 30s cache TTL, `@vercel/functions` `metric()`.
20. `_legacy_vite_app/src/lib/liveMarketStore.js` — verified `startLiveMarketPolling(30_000)` and in-place mutation of `STOCKS`/`INDICES`.
21. `backend/src/middleware/auth.js` — verified `AUTH_COOKIE_NAME = 'investra_token'`, 7-day JWT, `rateLimitAuth` (30/15m).
22. `backend/src/routes/authRoutes.js` — verified `BCRYPT_ROUNDS = 12`, SHA-256 verification token, 24h TTL, 30s resend cooldown.
23. `backend/src/routes/portfolioRoutes.js` — verified `resolveExecutionPrice` ±15% band, `/buy`, `/sell`, `/reset`, `/transactions`.
24. `backend/src/services/emailService.js` — verified SMTP (Nodemailer), Resend HTTP API, and dev-mode unconfigured fallback.
25. `backend/src/services/claimAnalyzer.js` — verified `analyzeFinfluencerClaim` hype lists, deduction weights, and `0–100` risk bands (`<45` High, `<75` Medium, else Low).
