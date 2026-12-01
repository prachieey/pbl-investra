# 05 — Features Explained

## 1. Dashboard (`/`)
- **What the user sees:** Tailored experience-level welcome tip (when signed in/demo), 4 Indian market index tiles (NIFTY 50, BSE SENSEX, BANK NIFTY, NIFTY IT) with sparklines, virtual portfolio summary card (total value with `useCountUp` animation, cash, unrealized P&L, day change), interactive Recharts AreaChart (auto-switches between 30D Holdings MTM, Post-Trade Ledger, and NIFTY 50 Benchmark), Sector Allocation Donut chart (Portfolio vs 16-stock Universe), Top 4 Gainers & Top 4 Pullbacks, 8-stock market grid, and an AI Sentiment teaser card.
- **Step-by-step flow:** Loads `STOCKS`, `INDICES`, `NEWS_HEADLINES`, and `usePortfolio()` metrics. `useMarketData()` triggers live quote polling every 30s and re-renders tiles when `marketVersion` increments. Clicking any stock navigates to `/discover/:symbol`.
- **Files & Functions:** `Dashboard.jsx`, `usePortfolio.js`, `useMarketData.js`, `useCountUp.js`, `sentiment.js` (`analyzeAll`, `marketMood`, `summarizeBySymbol`), `userConstants.js` (`getDashboardTip`).
- **Reads / Writes:** Reads `STOCKS`, `INDICES`, `NEWS_HEADLINES`, active portfolio. Writes nothing.
- **Limitations:** MTM chart assumes current share quantities were held over the entire past 30 days; sentiment teaser uses fictional sample headlines.

## 2. Discover — Equities Screener (`/discover`)
- **What the user sees:** Search bar, sort dropdown (7 sort modes: Top Gainers, Top Pullbacks, Price High/Low, Market Cap, Lowest P/E, Name A–Z), Watchlist-only toggle, Grid/Table view toggle, horizontal sector filter pills, and cards/rows for up to 16 NSE stocks with sparklines, 52W range bar, Compare shortcut, and Watchlist star button.
- **Step-by-step flow:** Every filter/sort/view change updates URL search params (`?q=&sector=&sort=&watchlist=&view=`). `filterAndSortStocks()` filters and sorts `STOCKS`. Clicking the star toggles the stock in the watchlist (or opens `LoginRequiredModal` if guest).
- **Files & Functions:** `Discover.jsx`, `stockUtils.js` (`filterAndSortStocks`, `get52WeekPosition`), `useWatchlist.js` (`toggle`, `isStarred`).
- **Reads / Writes:** Reads `STOCKS`, URL params, watchlist. Writes watchlist via `watchlistStore.js` (MongoDB `/api/watchlist` or Demo `localStorage`).
- **Limitations:** Limited to 16 curated NSE large-caps; no live NSE full-market search.

## 3. Stock Detail (`/discover/:symbol`)
- **What the user sees:** Stock hero header (price, day change, sector, watchlist star), interactive Recharts AreaChart with `1W` (7 pts), `1M` (30 pts), and `3M` (90 pts) toggles, key metrics (Day High/Low, 52W High/Low with position bar, Market Cap, P/E), 4 rule-based Quick Take bullets, user's current virtual holding (if owned) with Trade/Compare buttons, 3 peer stocks, sample news sentiment summary for that symbol, and up to 3 user-tracked finfluencer calls for that symbol.
- **Step-by-step flow:** Reads `:symbol` via `useParams()`, finds stock in `STOCKS`, slices `history` for selected range, computes `calculatePeriodChange()`, `get52WeekPosition()`, `generateQuickTake()`, and `summarizeBySymbol()`. Unknown symbols render `EmptyState`.
- **Files & Functions:** `StockDetail.jsx`, `quickTake.js` (`generateQuickTake`), `stockUtils.js`, `callStore.js` (`getEvaluatedCallsBySymbol`), `sentiment.js`.
- **Reads / Writes:** Reads `STOCKS`, `NEWS_HEADLINES`, portfolio, watchlist, calls. Writes watchlist on star click.
- **Limitations:** History is daily closes only (no intraday candlestick chart); max 90 trading days.

## 4. Compare (`/compare`)
- **What the user sees:** Stock selector dropdown (up to 3 stocks), 2 quick preset buttons (`TCS vs INFY vs WIPRO`, `HDFCBANK vs ICICIBANK vs SBIN`), rebased performance Recharts LineChart (Base = 100 across `1W`/`1M`/`3M`), side-by-side metric table with "Best" winner badges (Day Change, 1M/3M Return, Volatility, P/E, Market Cap, 52W Distance, Sample Sentiment), and 3–5 rule-based comparison insight bullets.
- **Step-by-step flow:** Reads `?symbols=` or `?add=` from URL, syncs selection to active workspace (`setActiveCompareSymbols`). When ≥ 2 stocks are selected, computes `generateRebasedSeries()` and `generateCompareInsights()`.
- **Files & Functions:** `Compare.jsx`, `stockUtils.js` (`generateRebasedSeries`, `calculateVolatility`, `calculatePeriodChange`, `getDistanceFromHigh`, `get52WeekPosition`), `compareInsights.js` (`generateCompareInsights`), `workspaceManager.js`.
- **Reads / Writes:** Reads `STOCKS`, `NEWS_HEADLINES`, workspace `compareSymbols`. Writes `compareSymbols` to Demo `localStorage` or MongoDB (`PUT /api/workspace/compare`).
- **Limitations:** Maximum 3 stocks; requires identical history length (`>= sliceCount`).

## 5. AI Insights (`/insights`)
- **What the user sees:** Simulated Market Mood Index card (`+0.21 Positive` across 40 sample headlines) with segmented gauge and Donut chart, stock-by-stock sentiment leaderboard, filterable sample news feed (by sentiment, symbol, topic, search query), and an interactive **Live Text Sentiment Analyzer** where the user types any headline and sees real-time score, label, confidence, matched keywords, negation/intensifier flags, and a "How it works" explainer.
- **Step-by-step flow:** Runs `analyzeAll(NEWS_HEADLINES)` once on mount, aggregates via `marketMood()` and `summarizeBySymbol()`, and runs `analyzeText(analyzerText)` synchronously on every keystroke.
- **Files & Functions:** `Insights.jsx`, `sentiment.js` (`analyzeText`, `analyzeAll`, `marketMood`, `summarizeBySymbol`), `news.js`.
- **Reads / Writes:** Reads `NEWS_HEADLINES`, `STOCKS`. Writes URL filter params only.
- **Limitations:** Uses 40 fictional headlines and a static keyword dictionary; cannot understand sarcasm, complex syntax, or live news feeds.

## 6. Paper Trading, Watchlist & Trade Journal (`/trading`, `/watchlist`)
- **What the user sees:** Protected behind `ProtectedRoute`. Portfolio stat tiles (Total Value, Virtual Cash, Holdings Value, Unrealized P&L, Realized P&L), BUY/SELL order ticket (stock selector, quantity input, quick buttons, Max button, live validation, confirmation modal), Holdings table with quick-sell action, Allocation Donut chart, Transaction Ledger (All/Buy/Sell filter), Reset Portfolio button, and the **Trade Journal** (`TradeJournalSection`) to log Bullish/Neutral/Bearish trade theses. `/watchlist` displays starred stocks with sparklines and Trade/Compare shortcuts.
- **Step-by-step flow:**
  - *Demo Mode:* `buyStock()` / `sellStock()` / `resetPortfolio()` validate inputs, update holdings (weighted average cost on BUY, realized P&L on SELL), append a snapshot, and save to `localStorage["investra_demo_workspace_v2"]`.
  - *Authenticated Mode:* `buyStockAsync()` / `sellStockAsync()` / `resetPortfolioAsync()` call `POST /api/portfolio/buy|sell|reset`; the Express server validates prices (±15% band of snapshot price to prevent tampering), updates MongoDB, and returns the updated portfolio. Trade Journal calls `/api/journal` (`POST`/`DELETE`).
- **Files & Functions:** `Trading.jsx`, `TradeJournalSection.jsx`, `WatchlistPage.jsx`, `portfolioStore.js`, `watchlistStore.js`, `backend/src/routes/portfolioRoutes.js`, `watchlistRoutes.js`, `journalRoutes.js`.
- **Reads / Writes:** Reads `STOCKS`, active workspace. Writes portfolio, transactions, snapshots, watchlist, journal to MongoDB or Demo `localStorage`.
- **Limitations:** Virtual money only; no brokerage/STT/slippage fees; no limit orders, short selling, or fractional shares; max 200 stored transactions and 60 equity snapshots.

## 7. Finfluencers (`/finfluencers` — 4 Tabs)
- **Tab 1 — Profiles (`?tab=profiles`, `ProfilesTab.jsx`, `ProfileDetail.jsx`):** User-entered directory of public creators (starts empty). Supports Add/Edit/Delete, Anonymize toggle (`Finfluencer A`, `B`, ...), SEBI status tracking, and JSON Import/Export. Clicking a profile opens `/finfluencers/profile/:id` showing factual call stats (never a subjective score).
- **Tab 2 — Call Tracker (`?tab=tracker`, `CallTrackerTab.jsx`):** Users log public BUY/SELL calls with entry, target, stop-loss, call date, and mandatory source URL. `evaluateCall()` checks subsequent daily closes in `marketSnapshot.json` and labels each call `Target hit`, `Stop-loss hit`, `Open`, or `Not evaluable`. Aggregate hit rate is hidden until at least 5 closed calls exist (`canShowHitRate: closedCalls >= 5`).
- **Tab 3 — Claim Analyzer (`?tab=analyzer`, `ClaimAnalyzerTab.jsx`):** User pastes a finfluencer post/tip (or clicks 2 sample claims) and submits to `POST /api/claims/analyze`. `backend/src/services/claimAnalyzer.js` extracts symbols, action, prices, claimed returns, and timeframe, flags hype words and missing stop-loss/disclaimers, computes a 0–100 transparency score (`Low`/`Medium`/`High` risk), and backtests against `marketSnapshot.json` if a call date is provided.
- **Tab 4 — Methodology Demo (`?tab=method`, `MethodologyTab.jsx`, `FinfluencerDetail.jsx`):** Displays 8 fictional finfluencers and 81 synthetic calls scored by `credibility.js` (`0–100`, `Strong`/`Mixed`/`Weak signals`) with full point breakdown and Recharts cumulative return chart on `/finfluencers/:id`.
- **Reads / Writes:** Profiles & Calls read/write active workspace (`PUT /api/workspace/finfluencers` or Demo `localStorage`). Claim Analyzer calls `POST /api/claims/analyze` (stateless). Methodology Demo is read-only.
- **Limitations:** No automated social media scraping; Call Tracker uses daily closing prices (not intraday highs/lows) within the 90-day snapshot window; Claim Analyzer requires the backend to be reachable.

## 8. Auth, Registration, Email Verification & Profile (`/login`, `/signup`, `/verify-email`, `/profile`)
- **What the user sees:** Sign In / Create Account forms with password strength rules (8+ chars, letter + number), experience level selector, educational disclaimer checkbox, and a "Continue in Demo Mode" button. After signup, shows a confirmation card with email delivery status (and a clickable local verification link in dev mode if SMTP/Resend is unconfigured) plus a 30-second cooldown Resend button. `/verify-email?token=...` validates the token and marks the account verified. `/profile` lets authenticated users edit name/experience level, change password, resend verification, or log out; in Demo Mode, it offers "Reset Demo Data" and blocks account edits.
- **Files & Functions:** `AuthPage.jsx`, `VerifyEmailPage.jsx`, `ProfilePage.jsx`, `AuthContext.jsx`, `backend/src/routes/authRoutes.js`, `backend/src/services/emailService.js`.
- **Reads / Writes:** Reads/writes MongoDB `User` and `UserWorkspace` collections and HTTP-only cookie `investra_token`.
- **Limitations:** No "Forgot Password" reset flow; unverified users can still log in and use features (verification is a badge, not a hard gate); rate limiter is in-memory per server instance.
