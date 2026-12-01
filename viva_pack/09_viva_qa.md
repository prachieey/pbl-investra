# 09 — Viva Q&A (30 Likely Questions + 10 Tricky Gotchas)

## Part A: 30 Most Likely Viva Questions

1. **What is INVESTRA AI in one sentence?**
   An educational Indian-equity decision-support and paper-trading web app built with React, Vite, Express, and MongoDB that combines delayed/live NSE market data with transparent rule-based analytics.
2. **Is the stock market data real or fake?**
   Real delayed/end-of-day NSE data for 16 large-cap stocks and 4 indices fetched from Yahoo Finance via `yahoo-finance2` into `marketSnapshot.json` (`2026-11-30`), plus a 30-second live quote overlay from `/api/market-quotes`. Synthetic fallback data is used only if the snapshot file is missing.
3. **Why did you use `yahoo-finance2` instead of an official NSE API?**
   Official NSE/BSE commercial feeds require paid licenses and IP whitelisting. `yahoo-finance2` is free, requires no API key, and runs server-side so there are no browser CORS issues.
4. **Why is there both `marketSnapshot.json` AND `/api/market-quotes`?**
   `marketSnapshot.json` guarantees fast initial load, offline resilience, and 90-day daily close history. `/api/market-quotes` overlays fresh prices every 30 seconds without storing 90-day histories on every request.
5. **Why does `TATAMOTORS` map to `TMCV.NS`?**
   Following Tata Motors' NSE corporate demerger into `TMCV.NS` and `TMPV.NS`, `TATAMOTORS.NS` stopped returning valid quotes, so `fetchMarketData.mjs` maps it to `TMCV.NS` and documents this in `meta.replaced`.
6. **Is your "AI Insights" using ChatGPT, an LLM, or Machine Learning?**
   No. It is a deterministic, rule-based financial lexicon engine (`sentiment.js`) with 106 positive terms, 125 negative terms, 12 negators, and 9 intensifiers. We label it clearly as "Rule-based NLP · Not machine learning."
7. **Why use a rule-based lexicon instead of an ML model?**
   It runs in <1 ms in the browser with zero API cost, is 100% deterministic and reproducible, and can explain every score by listing the exact matched keywords, negations, and intensifiers.
8. **Are the news headlines on `/insights` real?**
   No. `src/data/news.js` contains 40 hand-written fictional sample headlines clearly tagged with `Sample` badges so the sentiment engine can be demonstrated safely offline.
9. **Do you have a backend and a database?**
   Yes. `backend/` is a Node.js + Express 5 + Mongoose 8 REST API connected to MongoDB (`User` and `UserWorkspace` collections), deployed on Vercel at `pbl-investra-api.vercel.app`.
10. **What happens if someone doesn't want to create an account?**
    They can browse public pages (Dashboard, Discover, Stock Detail, Compare, Insights, Finfluencers) as a guest, or click **Demo Mode** to get an isolated, pre-seeded browser sandbox stored in `localStorage`.
11. **How do you prevent Demo Mode data from mixing with real user accounts?**
    `workspaceManager.js` strictly separates `'authenticated'` (MongoDB), `'demo'` (`investra_demo_workspace_v2`), and `'guest'` (empty in-memory state), and purges 10 legacy v1 `localStorage` keys on startup.
12. **How is authentication secured?**
    Passwords are hashed with `bcryptjs` (12 rounds). Login/signup sets a 7-day JWT in an `httpOnly`, `sameSite: 'lax'` cookie (`investra_token`) so JavaScript cannot read it via XSS.
13. **How does email verification work? Do you use EmailJS?**
    No, `@emailjs/browser` was removed. The backend generates a 32-byte random token, stores its SHA-256 hash in MongoDB with a 24-hour expiry, and sends the link via Nodemailer (SMTP) or Resend API (`emailService.js`).
14. **How is weighted average buy price calculated in Paper Trading?**
    $\text{newAvg} = \text{round}_2((\text{oldQty} \times \text{oldAvg} + \text{newQty} \times \text{buyPrice}) / (\text{oldQty} + \text{newQty}))$.
15. **How is realized P&L calculated on a SELL order?**
    $\text{realizedPnl} = \text{round}_2(\text{sellQty} \times \text{sellPrice} - \text{sellQty} \times \text{avgPrice})$. A partial sell reduces `qty` and keeps `avgPrice` unchanged.
16. **Can a user cheat Paper Trading by sending a fake ₹1 price in the request body?**
    No. `resolveExecutionPrice()` in `backend/src/routes/portfolioRoutes.js` rejects any client price outside ±15% of the server's snapshot reference price and falls back to the snapshot price.
17. **Why do you use Rebased Series (Base = 100) on the Compare page?**
    Stock prices differ wildly (e.g., ITC ~₹309 vs MARUTI ~₹13,787). Rebasing every stock to 100 at $t_0$ (`(price / basePrice) × 100`) lets you compare percentage performance fairly on one chart.
18. **How do you calculate Annualized Volatility?**
    Sample standard deviation ($N - 1$ denominator) of daily percentage returns over the 90-day history, multiplied by $\sqrt{252}$ (252 NSE trading days per year).
19. **How does the Finfluencer Call Tracker evaluate calls?**
    `callEvaluator.js` loops chronologically through daily closing prices after `callDate`. For a BUY call, if `close >= target` it marks `Target hit`; if `close <= stopLoss` it marks `Stop-loss hit`; otherwise `Open`.
20. **Why don't you give credibility scores to real finfluencers?**
    Scoring real individuals without a verified audit risks defamation and bias. Real user-entered profiles only show neutral measured facts (and hide hit rate if `< 5` closed calls). The 0–100 score exists ONLY on the clearly labeled Fictional Methodology Demo tab.
21. **What does the Claim Analyzer tab do?**
    It sends pasted social-media text to `POST /api/claims/analyze`, where `claimAnalyzer.js` extracts tickers, action, prices, and return promises, penalizes hype words and missing stop-loss/disclaimers, and backtests against `marketSnapshot.json`.
22. **Why did you choose React + Vite + Tailwind instead of another stack?**
    Vite gives sub-second HMR and clean ESM bundling; React 19 handles interactive dashboards well; Tailwind CSS v3 enables rapid dark-theme glassmorphism styling; Recharts integrates natively with React.
23. **Why didn't you use Redux?**
    The app has only a few well-defined state domains (Auth, Workspace/Portfolio/Watchlist, Live Market). React Context + lightweight pub/sub stores (`Set` listeners) avoid boilerplate and keep bundle size small.
24. **How does SPA routing work on Vercel without 404 errors on refresh?**
    `_legacy_vite_app/vercel.json` rewrites all non-API, non-asset paths to `/index.html`, letting `BrowserRouter` handle the route client-side.
25. **How does the frontend talk to the backend in production without cross-domain cookie issues?**
    `_legacy_vite_app/vercel.json` proxies `/api/(.*)` to `https://pbl-investra-api.vercel.app/api/$1`, keeping API calls same-origin from the browser's perspective.
26. **How did you test your algorithms and backend?**
    Three standalone Node self-check suites (`callEvaluator.selfcheck.js`, `sentiment.selfcheck.js`, `credibility.selfcheck.js`) plus two backend integration test suites (`auth_and_isolation.test.mjs`, `core_apis.test.mjs`) using `mongodb-memory-server`.
27. **Why does the Dashboard show NIFTY 50 instead of a portfolio chart for new users?**
    To stay honest — a brand-new user with ₹10,00,000 cash and zero trades has no performance history, so showing a fake upward curve would be misleading.
28. **How does the Dashboard MTM chart work once you buy a stock?**
    It takes your current holdings and multiplies them by each stock's real 30-day closing history plus current cash (`holdingsMtmSeries`), and also lets you toggle to post-trade ledger snapshots.
29. **What happens if Yahoo Finance fails during a live demo?**
    `liveMarketStore.js` catches fetch errors silently and keeps serving the bundled `marketSnapshot.json` prices so the UI never crashes.
30. **What would you add next if this became a real product?**
    Licensed real-time NSE WebSocket feeds, live news ingestion with FinBERT/LLM analysis, password reset flow, Redis-backed rate limiting, and limit/stop-loss paper orders with simulated brokerage/STT.

---

## Part B: 10 Tricky "Gotcha" Questions & Safe Honest Answers

1. **"Your project is called INVESTRA AI — where is the actual AI?"**
   *Safe answer:* "AI" is part of the platform concept and branding for automated decision support, but in this capstone version all analytics (sentiment, quick take, claim analyzer, credibility demo) are transparent, deterministic rule-based heuristics — not a trained neural network or LLM. We state this explicitly in the UI and code comments.
2. **"Why is your React app inside a folder called `_legacy_vite_app/` while the root has a Next.js `package.json`?"**
   *Safe answer:* An experimental Next.js template (`next-temp`) was initialized in the root during exploration, but the complete, tested, deployed application lives in `_legacy_vite_app/` paired with `backend/`. Cleaning up the unused root scaffold is a tracked cleanup item.
3. **"Your sentiment analyzer gave 'no decline' a neutral/positive flip — what if I write 'not a bad stock, though profits fell'?"**
   *Safe answer:* Because it uses a 3-word lookback window without syntactic parsing, complex multi-clause sentences or sarcasm can fool it. That is a known limitation of lexicon-based NLP.
4. **"In `credibility.js`, why does Vikram 10x Picks get 5 transparency points even though he says 'No registration claimed'?"**
   *Safe answer:* Good catch — that is a real bug we identified in `credibility.js` line 221 (`profile?.registeredAdvisorClaim ? 5 : 0`), where the non-empty string `'No registration claimed'` evaluates as truthy. It should check `=== 'Claims SEBI registration'`.
5. **"Your Call Tracker uses daily closing prices — what if a stock hit stop-loss intraday and bounced back to target by close?"**
   *Safe answer:* Correct — daily close evaluation cannot capture intraday wicks or ordering. We deliberately chose daily closes for simplicity and transparency, and document intraday OHLC granularity as a limitation.
6. **"Your Dashboard 30D MTM chart shows movement for the past 30 days even if I just bought a stock 10 seconds ago — isn't that misleading?"**
   *Safe answer:* It is a retroactive "what-if" mark-to-market view of your current holdings over the last 30 trading days; we also provide a **Post-Trade Ledger** view (`ledgerSeries`) that plots only actual recorded equity after each trade.
7. **"What if your Vercel backend (`pbl-investra-api`) tries to read `marketSnapshot.json` from `../../../_legacy_vite_app/...`?"**
   *Safe answer:* That relative path works in a monorepo checkout locally, but if `backend/` is deployed in isolation on Vercel without `_legacy_vite_app/` bundled, `marketData.js` could return an empty snapshot. Bundling a copy inside `backend/` is a known deployment risk to fix.
8. **"Can someone brute-force your login endpoint on Vercel?"**
   *Safe answer:* We have `rateLimitAuth` (30 requests per 15 min per IP) and 12-round bcrypt hashing, but because the rate limiter uses an in-memory `Map`, it resets on serverless cold starts. Production hardening would move rate limiting to Redis/Upstash.
9. **"Why do your Quick Take and Compare Insights still say 'across simulated sessions' when you have real Yahoo Finance data?"**
   *Safe answer:* Those text templates were written during the earlier simulated-data phase and were not updated after real Yahoo Finance snapshots were integrated — a minor copy inconsistency we noted.
10. **"Why is there no Forgot Password button?"**
    *Safe answer:* We implemented signup, login, email verification, and logged-in password change, and scoped password-reset recovery to future work due to capstone timeline constraints.
