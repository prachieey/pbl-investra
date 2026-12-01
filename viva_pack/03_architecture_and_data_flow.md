# 03 — Architecture & Data Flow

## Folder Tree

```text
investra project/
├── _legacy_vite_app/                 # Active deployed React + Vite frontend
│   ├── api/market-quotes.js          # Vercel serverless GET /api/market-quotes (Yahoo Finance)
│   ├── scripts/
│   │   ├── dev.mjs                   # Starts Express backend (5001) + Vite dev server together
│   │   └── fetchMarketData.mjs       # Offline CLI fetcher -> writes src/data/marketSnapshot.json
│   ├── server/liveQuotesMiddleware.js# Local Vite dev/preview middleware for /api/market-quotes
│   ├── src/
│   │   ├── App.jsx                   # BrowserRouter, AuthProvider, ErrorBoundary, all routes
│   │   ├── main.jsx                  # React root mount + index.css
│   │   ├── context/AuthContext.jsx   # Global auth state (loading/authenticated/demo/unauthenticated)
│   │   ├── data/
│   │   │   ├── marketSnapshot.json   # Tracked real NSE snapshot (16 stocks, 4 indices, 90d history)
│   │   │   ├── snapshotLoader.js     # Loads marketSnapshot.json in both Vite and Node
│   │   │   ├── stocks.js             # Merges snapshot with deterministic fallback for 16 stocks
│   │   │   ├── indices.js            # Merges snapshot with fallback for 4 Indian indices
│   │   │   ├── news.js               # 40 fictional sample financial headlines
│   │   │   └── finfluencers.js       # 8 fictional finfluencers + 81 synthetic calls (methodology demo)
│   │   ├── hooks/                    # useAuth, useCountUp, useMarketData, usePortfolio, useWatchlist
│   │   ├── lib/
│   │   │   ├── workspaceManager.js   # Isolates authenticated (MongoDB) vs Demo (localStorage) vs guest
│   │   │   ├── apiClient.js          # Fetch wrapper with credentials:'include' & 401 expiry event
│   │   │   ├── liveMarketStore.js    # Polls /api/market-quotes every 30s and updates STOCKS/INDICES
│   │   │   ├── portfolioStore.js     # Paper trading buy/sell/reset/metrics (local + /api/portfolio/*)
│   │   │   ├── watchlistStore.js     # Star/unstar symbols (local + /api/watchlist/*)
│   │   │   ├── profileStore.js       # User-entered finfluencer profiles CRUD + JSON import/export
│   │   │   ├── callStore.js          # User-entered finfluencer calls CRUD + auto-evaluation
│   │   │   ├── callEvaluator.js      # Chronological daily-close target/stop-loss evaluator
│   │   │   ├── credibility.js        # 100-point heuristic scoring engine (fictional demo only)
│   │   │   ├── sentiment.js          # Deterministic keyword-lexicon sentiment engine
│   │   │   ├── quickTake.js          # Rule-based 4-bullet stock summary generator
│   │   │   ├── compareInsights.js    # Rule-based 2–3 stock peer comparison bullets
│   │   │   ├── stockUtils.js         # Period return, volatility, 52W position, rebased series, filters
│   │   │   ├── format.js             # INR, percent, compact Cr/L, IST date, follower formatters
│   │   │   └── *.selfcheck.js        # Standalone Node self-check suites (callEvaluator, sentiment, credibility)
│   │   ├── components/
│   │   │   ├── auth/                 # DemoModeBanner, GuestRoute, LoginRequiredModal, ProtectedRoute
│   │   │   ├── finfluencers/         # ProfilesTab, CallTrackerTab, ClaimAnalyzerTab, MethodologyTab, Modals
│   │   │   ├── layout/               # AppShell, Sidebar, Topbar, MobileNav, navItems.js
│   │   │   ├── profile/              # ExperienceDropdown
│   │   │   ├── trading/              # TradeJournalSection
│   │   │   └── ui/                   # Card, Button, Badge, Modal, Toast, DataTag, DataStatusModal, etc.
│   │   └── pages/                    # 14 page components (Dashboard, Discover, StockDetail, Compare, etc.)
│   ├── vercel.json                   # Frontend build config, /api proxy to backend, SPA fallback
│   └── vite.config.js                # Vite plugins (react, liveQuotesPlugin, ensureBackendPlugin) + proxy
├── backend/                          # Node.js + Express + MongoDB REST API
│   ├── api/index.js                  # Vercel serverless entry point
│   ├── src/
│   │   ├── server.js                 # Express app factory, CORS, security headers, route mounting
│   │   ├── config/db.js              # MongoDB connection (URI -> local mongod -> embedded mongod)
│   │   ├── middleware/auth.js        # JWT sign/verify, HTTP-only cookie helpers, IP rate limiter
│   │   ├── models/                   # User.js, UserWorkspace.js
│   │   ├── routes/                   # authRoutes, workspaceRoutes, portfolioRoutes, watchlistRoutes, journalRoutes, claimRoutes
│   │   └── services/                 # emailService.js (SMTP/Resend), claimAnalyzer.js, marketData.js
│   ├── tests/                        # auth_and_isolation.test.mjs, core_apis.test.mjs
│   └── vercel.json                   # Rewrites all routes to /api/index
├── src/ & package.json (root)        # Unused Next.js 16 default template ("next-temp")
├── README.md / DATA_SOURCES.md / VIVA_NOTES.md / AUDIT_REPORT.md
└── viva_pack/                        # This handover documentation pack
```

## Data Flow Diagrams

### 1. Market Data Pipeline
```text
[Offline Refresh]
  npm run fetch-data -> scripts/fetchMarketData.mjs --(yahoo-finance2)--> src/data/marketSnapshot.json
                                                                                 |
  snapshotLoader.js (import.meta.glob in Vite / fs in Node) <--------------------+
          |
          v
  src/data/stocks.js & src/data/indices.js (merge snapshot + deterministic fallback)
          |
          +--> [Live Overlay every 30s]
          |    useMarketData() -> liveMarketStore.js -> GET /api/market-quotes
          |      (local: liveQuotesMiddleware.js | Vercel: api/market-quotes.js)
          |      -> mutates STOCKS & INDICES in place + increments state.version
          v
  Pages (Dashboard, Discover, StockDetail, Compare, Trading, WatchlistPage, Topbar)
```

### 2. User State & Isolated Workspace Flow
```text
AuthContext.jsx (GET /api/auth/me on mount)
   |
   +--> Mode: 'authenticated' (MongoDB)
   |      Stores (portfolioStore, watchlistStore, profileStore, callStore, TradeJournalSection)
   |        -> workspaceManager.js (in-memory activeWorkspace)
   |        -> apiClient.js (fetch with credentials:'include', HTTP-only cookie investra_token)
   |        -> Express Backend (/api/portfolio/*, /api/watchlist/*, /api/journal/*, /api/workspace/*)
   |        -> MongoDB (User & UserWorkspace collections)
   |
   +--> Mode: 'demo' (Browser Sandbox)
   |      Stores -> workspaceManager.js -> localStorage["investra_demo_workspace_v2"]
   |      Flag stored in localStorage["investra_demo_mode_active_v2"] = "true"
   |
   +--> Mode: 'guest' (Logged Out)
          Public pages work read-only; ProtectedRoute shows LoginRequiredCard; writes blocked.
```

### 3. Registration & Email Verification Flow (Note: EmailJS is Not Present)
```text
AuthPage.jsx (/signup)
  -> POST /api/auth/signup -> authRoutes.js
  -> hashes password (bcrypt, 12 rounds), creates User + UserWorkspace in MongoDB
  -> sets HTTP-only cookie investra_token
  -> generates 32-byte random token, stores SHA-256 hash (24h expiry)
  -> emailService.js -> SMTP (Nodemailer) OR Resend API (or dev-mode console/UI link)
  -> User clicks /verify-email?token=... -> VerifyEmailPage.jsx -> POST /api/auth/verify-email
  -> Marks user.isEmailVerified = true, clears token hash
```

## State Management Approach
- **No Redux or Zustand.** State is managed with:
  1. **React Context (`AuthContext.jsx`)** for session status, user object, and login prompt modal.
  2. **Lightweight Pub/Sub Singleton Stores** (`workspaceManager.js`, `portfolioStore.js`, `watchlistStore.js`, `liveMarketStore.js`) backed by `Set` listeners and wrapped in custom hooks (`usePortfolio`, `useWatchlist`, `useMarketData`).
  3. **URL Search Params (`useSearchParams`)** for shareable filter/tab state on `Discover`, `Compare`, `Insights`, and `Finfluencers`.

## Routing Structure
- `BrowserRouter` in `_legacy_vite_app/src/App.jsx`.
- Standalone routes (`/login`, `/signup`, `/register`, `/verify-email`) render without `AppShell`.
- All main routes render inside `AppShell` (`Sidebar` + `Topbar` + `DemoModeBanner` + `MobileNav` + `<Outlet />`).
- Private routes (`/trading`, `/portfolio`, `/watchlist`, `/profile`) are wrapped in `ProtectedRoute`.

## Build & Deployment Pipeline
- **Frontend:** `cd _legacy_vite_app && npm run build` runs Vite 8 to bundle React/Tailwind into `dist/`. On Vercel (`pbl-investra`), `vercel.json` serves static assets from `dist/`, runs `api/market-quotes.js` as a serverless function, proxies `/api/*` to `pbl-investra-api.vercel.app`, and falls back all other routes to `/index.html`.
- **Backend:** Deployed as a separate Vercel project (`pbl-investra-api`) using `backend/vercel.json` → `backend/api/index.js`, connecting to MongoDB Atlas via `MONGODB_URI`.
