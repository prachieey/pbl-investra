# INVESTRA AI — Complete Project Guide (PBL Viva Handbook)

Welcome to the **INVESTRA AI** project guide. This document is written in simple, beginner-friendly English so you can understand every folder, file, API, database model, and feature before and during your college PBL viva.

> **Important Note About Folder Names:**
> The active React + Vite frontend lives inside `_legacy_vite_app/`, and the Express + MongoDB backend lives inside `backend/`.
> We intentionally kept `_legacy_vite_app/` with that name because the live Vercel production deployment (`pbl-investra`) uses `_legacy_vite_app` as its Root Directory. The root-level `src/app/page.tsx` and `next.config.ts` are an unused default Next.js starter template and are not part of the deployed app.

---

## 1. Complete Folder Structure

```text
investra project/
├── _legacy_vite_app/                 # ACTIVE FRONTEND (React 19 + Vite 8 + Tailwind CSS v3 + Recharts)
│   ├── api/
│   │   └── market-quotes.js          # Vercel serverless API: GET /api/market-quotes (Yahoo Finance)
│   ├── public/                       # Static assets (favicon.svg, icons.svg)
│   ├── scripts/
│   │   ├── dev.mjs                   # Starts Vite frontend + Express backend together
│   │   └── fetchMarketData.mjs       # Downloads 90-day NSE stock & index history into marketSnapshot.json
│   ├── server/
│   │   └── liveQuotesMiddleware.js   # Local Vite dev middleware for /api/market-quotes
│   ├── src/
│   │   ├── App.jsx                   # All client-side routes (public + protected)
│   │   ├── main.jsx                  # React entry point (mounts <App /> into #root)
│   │   ├── index.css                 # Tailwind CSS + dark fintech theme tokens
│   │   ├── components/
│   │   │   ├── auth/                 # DemoModeBanner, GuestRoute, LoginRequiredModal, ProtectedRoute
│   │   │   ├── finfluencers/         # ProfilesTab, CallTrackerTab, ClaimAnalyzerTab, MethodologyTab, ProfileModal, CallModal
│   │   │   ├── layout/               # AppShell, Sidebar, Topbar, MobileNav, navItems
│   │   │   ├── profile/              # ExperienceDropdown
│   │   │   ├── trading/              # TradeJournalSection
│   │   │   └── ui/                   # Reusable UI primitives (Card, Button, Badge, Modal, Sparkline, StatTile, Toast, etc.)
│   │   ├── context/
│   │   │   ├── AuthContext.jsx       # Global auth state (login, signup, logout, demo mode, session hydration)
│   │   │   └── authContextValue.js   # React Context object for AuthContext
│   │   ├── data/
│   │   │   ├── marketSnapshot.json   # Offline NSE snapshot (16 stocks + 4 indices + 90-day daily closes)
│   │   │   ├── snapshotLoader.js     # Safe loader for marketSnapshot.json (works in Vite & Node)
│   │   │   ├── stocks.js             # 16 NSE stock records merged with snapshot data
│   │   │   ├── indices.js            # 4 Indian market indices (NIFTY 50, SENSEX, BANK NIFTY, NIFTY IT)
│   │   │   ├── news.js               # Sample financial news headlines for Sentiment Analysis
│   │   │   └── finfluencers.js       # 8 fictional creator profiles for the Methodology Demo tab
│   │   ├── hooks/
│   │   │   ├── useAuth.js            # Shortcut hook to read AuthContext
│   │   │   ├── useMarketData.js      # Subscribes components to live/snapshot stock & index prices
│   │   │   ├── usePortfolio.js       # Subscribes components to paper-trading portfolio & P&L metrics
│   │   │   ├── useWatchlist.js       # Subscribes components to user's starred stocks
│   │   │   └── useCountUp.js         # Smooth number count-up animation hook
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx         # Main overview (/)
│   │   │   ├── Discover.jsx          # 16-stock explorer (/discover)
│   │   │   ├── StockDetail.jsx       # Single stock deep dive (/discover/:symbol)
│   │   │   ├── Compare.jsx           # Compare up to 3 stocks (/compare)
│   │   │   ├── Insights.jsx          # Market mood & Sentiment Analyzer (/insights)
│   │   │   ├── Trading.jsx           # Paper Trading & Portfolio (/trading, /portfolio)
│   │   │   ├── WatchlistPage.jsx     # Starred stocks (/watchlist)
│   │   │   ├── Finfluencers.jsx      # Finfluencer hub with 4 tabs (/finfluencers)
│   │   │   ├── ProfileDetail.jsx     # User-entered creator profile detail (/finfluencers/profile/:id)
│   │   │   ├── FinfluencerDetail.jsx # Fictional methodology demo detail (/finfluencers/:id)
│   │   │   ├── AuthPage.jsx          # Login & Signup (/login, /signup, /register)
│   │   │   ├── VerifyEmailPage.jsx   # Email verification landing page (/verify-email)
│   │   │   ├── ProfilePage.jsx       # User profile & password settings (/profile)
│   │   │   └── NotFound.jsx          # 404 fallback page
│   │   ├── services/
│   │   │   └── apiClient.js          # Central fetch() wrapper sending HTTP-only cookies to backend
│   │   ├── stores/
│   │   │   ├── workspaceManager.js   # Isolates Guest vs Demo Mode (localStorage) vs Authenticated (MongoDB)
│   │   │   ├── portfolioStore.js     # Buy/Sell/Reset paper trading + P&L computation
│   │   │   ├── watchlistStore.js     # Watchlist state + backend API sync
│   │   │   ├── liveMarketStore.js    # Live quote polling (/api/market-quotes) overlaid on snapshot
│   │   │   ├── profileStore.js       # User-entered finfluencer profiles store
│   │   │   └── callStore.js          # User-logged finfluencer calls store
│   │   └── utils/
│   │       ├── format.js             # Indian currency (₹), lakhs/crores, percentages, IST dates
│   │       ├── stockUtils.js         # Filtering, sorting, 52W range position, volatility math
│   │       ├── userConstants.js      # Experience levels, initials, dashboard tips
│   │       ├── sentiment.js          # Rule-based financial sentiment engine (+ sentiment.selfcheck.js)
│   │       ├── callEvaluator.js      # Chronological call backtester (+ callEvaluator.selfcheck.js)
│   │       ├── credibility.js        # Heuristic credibility scoring demo (+ credibility.selfcheck.js)
│   │       ├── compareInsights.js    # Automated stock comparison takeaways
│   │       └── quickTake.js          # Automated single-stock quick-take bullets
│   ├── vercel.json                   # Vercel SPA rewrites + /api/* proxy to backend
│   └── vite.config.js                # Local dev proxy (/api/* -> localhost:5001) + auto-start backend
│
├── backend/                          # ACTIVE BACKEND (Node.js + Express 5 + MongoDB/Mongoose)
│   ├── api/
│   │   └── index.js                  # Vercel serverless entry point wrapping Express app
│   ├── src/
│   │   ├── server.js                 # Express app setup, security headers, CORS, routes, startup
│   │   ├── config/
│   │   │   └── db.js                 # MongoDB connection (Atlas URI -> local mongod -> embedded mongod)
│   │   ├── middleware/
│   │   │   └── auth.js               # JWT signing/verification, HTTP-only cookie helpers, rate limiter
│   │   ├── models/
│   │   │   ├── User.js               # MongoDB schema for registered user accounts
│   │   │   └── UserWorkspace.js      # MongoDB schema for isolated per-user portfolio/watchlist/journal/calls
│   │   ├── routes/
│   │   │   ├── authRoutes.js         # /api/auth/* route definitions
│   │   │   ├── portfolioRoutes.js    # /api/portfolio/* route definitions
│   │   │   ├── watchlistRoutes.js    # /api/watchlist/* route definitions
│   │   │   ├── journalRoutes.js      # /api/journal/* route definitions
│   │   │   ├── claimRoutes.js        # /api/claims/* route definitions
│   │   │   └── workspaceRoutes.js    # /api/workspace/* route definitions
│   │   ├── controllers/
│   │   │   ├── authController.js     # Signup, login, logout, verify-email, profile, change-password logic
│   │   │   ├── portfolioController.js# Buy/Sell validation, weighted-avg cost, P&L summary, reset logic
│   │   │   ├── watchlistController.js# Add/remove/list watchlist symbols
│   │   │   ├── journalController.js  # Create/list/delete trade journal entries
│   │   │   ├── claimController.js    # Input validation for claim analysis
│   │   │   └── workspaceController.js# Full-slice workspace sync endpoints
│   │   └── services/
│   │       ├── claimAnalyzer.js      # Deterministic finfluencer claim & hype scanner + backtest
│   │       ├── emailService.js       # Nodemailer (SMTP) / Resend / Dev Mode verification email sender
│   │       └── marketData.js         # Reads & caches marketSnapshot.json on the backend
│   ├── tests/
│   │   ├── auth_and_isolation.test.mjs # 27 E2E tests across 11 auth & user-isolation flows
│   │   └── core_apis.test.mjs        # Portfolio, watchlist, journal & claim analyzer API tests
│   ├── .env.example                  # Template of backend environment variables (safe to commit)
│   └── vercel.json                   # Routes all backend Vercel traffic to api/index.js
│
├── PROJECT_GUIDE.md                  # This complete viva handbook
├── CODE_MAP.md                       # Quick-lookup table (Feature -> File -> Purpose)
├── README.md                         # Project overview & quick commands
├── DATA_SOURCES.md                   # Market data provenance & disclaimer details
└── VIVA_NOTES.md                     # Extra Q&A notes for presentation
```

---

## 2. Explanation of Every Major Folder

### Frontend (`_legacy_vite_app/`)
- **`src/pages/`**: One file per screen/route (Dashboard, Discover, StockDetail, Trading, etc.).
- **`src/components/`**: Reusable building blocks grouped by feature (`auth/`, `finfluencers/`, `layout/`, `profile/`, `trading/`, `ui/`).
- **`src/context/`**: React Context (`AuthContext`) that shares the logged-in user and auth actions across all pages.
- **`src/hooks/`**: Custom React hooks (`useAuth`, `useMarketData`, `usePortfolio`, `useWatchlist`) that connect UI components to stores cleanly.
- **`src/services/`**: Network layer (`apiClient.js`) that talks to the Express backend over HTTP with cookies.
- **`src/stores/`**: Client-side state managers (`workspaceManager`, `portfolioStore`, `watchlistStore`, `liveMarketStore`, `profileStore`, `callStore`) that keep React screens in sync with either MongoDB (signed-in users) or `localStorage` (Demo Mode).
- **`src/utils/`**: Pure JavaScript helper functions and rule-based analytics engines (`sentiment.js`, `callEvaluator.js`, `credibility.js`, `quickTake.js`, `compareInsights.js`, `format.js`, `stockUtils.js`).
- **`src/data/`**: Offline market snapshot (`marketSnapshot.json`) and curated sample datasets (`news.js`, `finfluencers.js`).
- **`api/` & `server/`**: Endpoints for fetching live NSE quotes from Yahoo Finance (serverless on Vercel, Vite middleware locally).

### Backend (`backend/`)
- **`src/config/`**: Database connection setup (`db.js`).
- **`src/models/`**: Mongoose schemas defining MongoDB collections (`User`, `UserWorkspace`).
- **`src/middleware/`**: Express middleware that runs before controllers (`requireAuth` JWT check and `rateLimitAuth` brute-force protection).
- **`src/routes/`**: Clean URL-to-controller maps (easy to read every endpoint in seconds).
- **`src/controllers/`**: Request handlers containing validation, business logic, and HTTP responses.
- **`src/services/`**: Reusable backend engines (`claimAnalyzer.js`, `emailService.js`, `marketData.js`).
- **`tests/`**: Automated end-to-end API tests.

---

## 3. File-by-File Explanation of Important Files

### Backend Core Files
| File | What It Does |
|---|---|
| `backend/src/server.js` | Creates the Express app, configures CORS & security headers, mounts all `/api/*` routes, and starts listening on port `5001` locally (or exports a Vercel handler). |
| `backend/src/config/db.js` | Connects Mongoose to MongoDB: uses `MONGODB_URI` if provided, otherwise tries local `mongod` on port 27017, otherwise starts an embedded MongoDB in `backend/.data/mongodb`. |
| `backend/src/middleware/auth.js` | Signs 7-day JWTs, sets/clears the `investra_token` HTTP-only cookie, verifies JWTs on protected routes (`requireAuth`), and rate-limits `/login` & `/signup`. |
| `backend/src/models/User.js` | Stores user `name`, `email`, bcrypt `passwordHash`, `experienceLevel`, and email verification status/token hash. Strips secrets via `toPublicJSON()`. |
| `backend/src/models/UserWorkspace.js` | Stores one isolated workspace per user (`userId`): paper-trading `portfolio` (cash, holdings, transactions, snapshots), `watchlist`, `compareSymbols`, `tradeJournal`, `finfluencerProfiles`, and `finfluencerCalls`. |
| `backend/src/controllers/authController.js` | Implements signup, login, logout, email verification, resend verification (with 30s cooldown), `/me` session restore, profile editing, and password change. |
| `backend/src/controllers/portfolioController.js` | Implements virtual BUY/SELL order validation, weighted-average cost basis calculation, realized & unrealized P&L computation, transaction filtering, and portfolio reset. |
| `backend/src/services/claimAnalyzer.js` | Scans pasted finfluencer claims for hype words, missing stop-loss, missing SEBI/risk disclaimer, unrealistic return promises, and checks target price against real NSE history. |
| `backend/src/services/marketData.js` | Loads and caches `marketSnapshot.json` so backend controllers can validate NSE symbols, verify trade prices, and backtest claims. |
| `backend/src/services/emailService.js` | Sends HTML + text verification emails via SMTP (Nodemailer) or Resend API; falls back transparently to Dev Mode console logging if credentials are not configured. |

### Frontend Core Files
| File | What It Does |
|---|---|
| `_legacy_vite_app/src/App.jsx` | Defines all React Router routes and separates public pages from `<ProtectedRoute>` pages. |
| `_legacy_vite_app/src/context/AuthContext.jsx` | Holds global `user` and `status` (`loading`, `authenticated`, `demo`, `unauthenticated`) and exposes `login`, `signup`, `logout`, `enterDemoMode`, etc. |
| `_legacy_vite_app/src/services/apiClient.js` | Wraps `fetch()` with `credentials: 'include'` (so HTTP-only cookies are sent automatically) and dispatches `investra_session_expired` if any private API returns 401. |
| `_legacy_vite_app/src/stores/workspaceManager.js` | Keeps **Authenticated MongoDB data**, **Demo Mode `localStorage` data**, and **Guest state** strictly separated so they can never mix. |
| `_legacy_vite_app/src/stores/portfolioStore.js` | Executes paper trades via `/api/portfolio/*` (authenticated) or locally (Demo Mode) and computes live P&L metrics. |
| `_legacy_vite_app/src/stores/liveMarketStore.js` | Overlays live Yahoo Finance quotes (`/api/market-quotes`) on top of the offline `marketSnapshot.json` and refreshes automatically. |
| `_legacy_vite_app/src/utils/sentiment.js` | Deterministic financial lexicon sentiment analyzer with negation handling (e.g., *"no decline"* -> Positive) and intensifiers. |
| `_legacy_vite_app/src/utils/callEvaluator.js` | Evaluates logged finfluencer BUY/SELL calls chronologically against real daily closing prices (`Target hit`, `Stop-loss hit`, `Open`, `Not evaluable`). |
| `_legacy_vite_app/src/utils/credibility.js` | Transparent heuristic formula (Hit Rate, Avg Return, Risk Discipline, Penalties) powering the fictional Methodology Demo tab. |

---

## 4. Frontend & Backend Architecture

```text
┌──────────────────────────────────────────────────────────────────────┐
│                       BROWSER (React 19 + Vite)                      │
│  Pages (Dashboard, Discover, Trading, Finfluencers, Insights, Auth)  │
│        │                          │                         │        │
│   Custom Hooks               AuthContext              Pure Utils     │
│  (usePortfolio,            (session state)       (sentiment.js,      │
│   useWatchlist,                   │               callEvaluator.js,  │
│   useMarketData)            workspaceManager      credibility.js)    │
│        │                          │                                  │
│   Stores (portfolioStore, watchlistStore, liveMarketStore)           │
│        │                                                             │
│   apiClient.js  ── fetch(..., { credentials: 'include' }) ──────────┐│
└─────────────────────────────────────────────────────────────────────┼┘
                                                                      │
          Local dev: Vite proxy (/api/* -> localhost:5001)            │
          Production: Vercel rewrite (/api/* -> pbl-investra-api)     │
                                                                      ▼
┌──────────────────────────────────────────────────────────────────────┐
│                 EXPRESS BACKEND (Node.js + Express 5)                │
│  server.js -> Middleware (CORS, cookieParser, requireAuth, rateLimit)│
│            -> Routes (/api/auth, /api/portfolio, /api/watchlist,     │
│                       /api/journal, /api/claims, /api/workspace)     │
│            -> Controllers -> Services (claimAnalyzer, emailService,  │
│                              marketData)                             │
│            -> Mongoose Models (User, UserWorkspace)                  │
└──────────────────────────────────┬───────────────────────────────────┘
                                   ▼
                         MongoDB (Atlas or Local)
```

---

## 5. API Routes Reference

### Health & Market Quotes
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Returns backend service status and MongoDB connection mode. |
| `GET` | `/api/market-quotes` | Public | Fetches fresh NSE stock & index quotes from Yahoo Finance (served by `_legacy_vite_app/api/market-quotes.js`). |

### Authentication (`/api/auth`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/signup` | Public (rate-limited) | Registers a new user, hashes password with bcrypt, creates an empty workspace, sets JWT cookie, sends verification email. |
| `POST` | `/api/auth/login` | Public (rate-limited) | Checks email & bcrypt password, sets HTTP-only JWT cookie, returns user + workspace. |
| `POST` | `/api/auth/logout` | Public | Clears the HTTP-only JWT cookie. |
| `GET` / `POST` | `/api/auth/verify-email` | Public | Verifies a 24-hour single-use email token and marks `isEmailVerified: true`. |
| `POST` | `/api/auth/resend-verification` | Public (rate-limited) | Sends a fresh verification link (30-second cooldown). |
| `GET` | `/api/auth/me` | Protected (JWT) | Restores the active session on page refresh and returns user + workspace. |
| `PATCH` | `/api/auth/profile` | Protected (JWT) | Updates user's display name and investing experience level. |
| `POST` | `/api/auth/change-password` | Protected (JWT) | Verifies current password and saves new bcrypt password hash. |

### Paper Trading & Portfolio (`/api/portfolio`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/portfolio` | Protected (JWT) | Returns virtual cash, holdings, transactions, snapshots, and computed P&L summary. |
| `GET` | `/api/portfolio/transactions` | Protected (JWT) | Returns trade ledger (supports `?type=BUY|SELL` and `?symbol=TCS`). |
| `POST` | `/api/portfolio/buy` | Protected (JWT) | Executes a validated virtual BUY order and recalculates weighted-average cost basis. |
| `POST` | `/api/portfolio/sell` | Protected (JWT) | Executes a validated virtual SELL order and records realized P&L. |
| `POST` | `/api/portfolio/reset` | Protected (JWT) | Resets virtual portfolio back to ₹10,00,000 cash and 0 holdings. |

### Watchlist (`/api/watchlist`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/watchlist` | Protected (JWT) | Returns the user's starred NSE symbols. |
| `POST` | `/api/watchlist` | Protected (JWT) | Adds a validated NSE symbol to the watchlist (max 50). |
| `DELETE` | `/api/watchlist/:symbol` | Protected (JWT) | Removes a symbol from the watchlist. |

### Trade Journal (`/api/journal`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/journal` | Protected (JWT) | Lists the user's trade journal entries (optional `?symbol=TCS`). |
| `POST` | `/api/journal` | Protected (JWT) | Creates a new trade rationale / observation note (max 600 chars). |
| `DELETE` | `/api/journal/:id` | Protected (JWT) | Deletes a journal entry by ID. |

### Claim Analyzer (`/api/claims`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/claims/analyze` | Public | Runs the rule-based claim analyzer on pasted text + optional symbol & call date. |

### Workspace Sync (`/api/workspace`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/workspace` | Protected (JWT) | Fetches the user's full `UserWorkspace` document. |
| `PUT` | `/api/workspace/portfolio` | Protected (JWT) | Syncs portfolio state to MongoDB. |
| `PUT` | `/api/workspace/watchlist` | Protected (JWT) | Syncs watchlist array to MongoDB. |
| `PUT` | `/api/workspace/compare` | Protected (JWT) | Syncs up to 3 compared stock symbols to MongoDB. |
| `PUT` | `/api/workspace/finfluencers` | Protected (JWT) | Syncs user-entered finfluencer profiles and calls to MongoDB. |
| `PUT` | `/api/workspace/journal` | Protected (JWT) | Syncs trade journal entries to MongoDB. |

---

## 6. Database Models (MongoDB / Mongoose)

### 1. `User` (`backend/src/models/User.js`)
Stores registered account information:
- `name` (String, 2–60 chars)
- `email` (String, unique, lowercase, indexed)
- `passwordHash` (String, bcrypt 12 rounds, hidden by default with `select: false`)
- `experienceLevel` (`Beginner` | `Learner` | `Student / Project` | `Experienced`)
- `isEmailVerified` (Boolean), `emailVerifiedAt` (Date)
- `emailVerificationTokenHash` (SHA-256 hash, hidden), `emailVerificationExpiresAt` (Date, hidden), `lastVerificationEmailSentAt` (Date, hidden)
- `lastLoginAt`, `createdAt`, `updatedAt`

### 2. `UserWorkspace` (`backend/src/models/UserWorkspace.js`)
Linked 1-to-1 with `User` via `userId` (unique index):
- `portfolio`:
  - `cash` (Number, starts at `1000000` = ₹10,00,000)
  - `holdings`: Array of `{ symbol, qty, avgPrice }`
  - `transactions`: Array of `{ id, timestamp, type ('BUY'|'SELL'), symbol, name, qty, price, total, realizedPnl }`
  - `snapshots`: Array of `{ timestamp, totalValue }` (powers the equity curve chart)
- `watchlist`: Array of NSE stock symbol strings (e.g. `['TCS', 'RELIANCE']`)
- `compareSymbols`: Array of up to 3 stock symbols
- `tradeJournal`: Array of `{ id, timestamp, symbol, sentiment, tradeType, notes }`
- `finfluencerProfiles`: Array of user-entered creator profile objects
- `finfluencerCalls`: Array of user-logged stock call objects

---

## 7. Authentication & Isolation Flow

1. **Signup (`POST /api/auth/signup`)**:
   - Validates name, email, and password strength (min 8 chars, letter + number).
   - Hashes the password with `bcryptjs` (12 salt rounds).
   - Creates the `User` and an empty `UserWorkspace` (₹10,00,000 virtual cash).
   - Generates a random email verification token, stores only its SHA-256 hash in MongoDB, and sends the verification email.
   - Signs a 7-day JWT (`{ sub: user._id }`) and stores it in an **HTTP-only cookie** (`investra_token`).
2. **Session Persistence on Refresh (`GET /api/auth/me`)**:
   - When the app loads, `AuthContext.jsx` calls `GET /api/auth/me` with `credentials: 'include'`.
   - The browser automatically attaches the `investra_token` cookie.
   - `requireAuth` middleware verifies the JWT signature and sets `req.userId`.
   - The backend returns the user + their isolated MongoDB workspace.
3. **Demo Mode Isolation**:
   - Visitors who click **"Explore Demo Mode"** get a pre-seeded sandbox stored strictly in `localStorage` under `investra_demo_workspace_v2`.
   - Real registered users NEVER inherit Demo Mode trades, watchlist, or journal notes.
4. **Logout (`POST /api/auth/logout`)**:
   - Clears the HTTP-only cookie and resets frontend state back to Guest mode.

---

## 8. Market Data Flow

INVESTRA AI uses a **two-layer hybrid market data architecture** so the app never breaks offline or during a viva:

1. **Layer 1 — Offline Tracked Snapshot (`marketSnapshot.json`)**:
   - Generated by running `npm run refresh-data` (`_legacy_vite_app/scripts/fetchMarketData.mjs`), which calls `yahoo-finance2` to download delayed NSE prices and 90 days of daily OHLC history for 16 large-cap stocks and 4 indices.
   - Loaded safely at startup by `src/data/snapshotLoader.js` (frontend) and `backend/src/services/marketData.js` (backend).
2. **Layer 2 — Auto-Refreshing Live Quote Overlay (`/api/market-quotes`)**:
   - `AppShell.jsx` starts `liveMarketStore.js`, which periodically calls `GET /api/market-quotes`.
   - Locally, Vite's `server/liveQuotesMiddleware.js` handles it; on Vercel, `api/market-quotes.js` handles it.
   - Fresh prices are merged over the snapshot in memory, and React components update automatically via `useMarketData()`.
   - If Yahoo Finance is temporarily unreachable, the app seamlessly stays on the last known snapshot without crashing.

---

## 9. Important Dependencies & Why They Are Used

### Frontend (`_legacy_vite_app/package.json`)
- **`react` & `react-dom` (v19)**: Builds the interactive single-page UI.
- **`react-router-dom` (v7)**: Client-side routing (`/`, `/discover/:symbol`, `/trading`, `/finfluencers`, etc.).
- **`vite` (v8)**: Fast local dev server, API proxy to port 5001, and production bundler.
- **`tailwindcss` (v3.4)**: Utility-first CSS framework for the dark fintech terminal theme.
- **`recharts` (v3)**: Renders all interactive charts (stock price AreaCharts, Compare LineCharts, Sentiment PieCharts, Portfolio Equity Curve).
- **`lucide-react`**: Clean SVG icon library used across navigation and cards.
- **`yahoo-finance2`**: Fetches delayed NSE quotes and 90-day historical closes.

### Backend (`backend/package.json`)
- **`express` (v5)**: Web framework for REST APIs, routing, and middleware.
- **`mongoose` (v8)**: MongoDB ODM for defining schemas (`User`, `UserWorkspace`) and running queries.
- **`bcryptjs`**: Secure one-way password hashing (never stores plain-text passwords).
- **`jsonwebtoken`**: Signs and verifies JWT session tokens.
- **`cookie-parser`**: Parses incoming HTTP-only cookies on API requests.
- **`cors`**: Allows the frontend origin (`localhost:5173` / `pbl-investra.vercel.app`) to call the API with cookies (`credentials: true`).
- **`nodemailer`**: Sends HTML + text verification emails over SMTP.
- **`dotenv`**: Loads environment variables from `backend/.env`.
- **`mongodb-memory-server`** (devDependency): Automatically spins up a local embedded MongoDB if you don't have `mongod` or Atlas configured.

---

## 10. How to Run Locally

### Prerequisites
- Node.js `>= 22.0.0` and `npm`

### Step 1: Configure Backend Environment
```bash
cd backend
cp .env.example .env
# Edit backend/.env and set JWT_SECRET to any random string of 32+ characters.
# Leave MONGODB_URI blank to automatically use local/embedded MongoDB!
```

### Step 2: Install Dependencies
```bash
# Install backend packages
cd backend && npm install

# Install frontend packages
cd ../_legacy_vite_app && npm install
```

### Step 3: Start Frontend + Backend Together
```bash
cd "_legacy_vite_app"
npm run dev
```
- Frontend runs at `http://localhost:5173`
- Backend runs at `http://127.0.0.1:5001` (automatically proxied under `/api/*`)

### Step 4: Run Tests & Verification
```bash
# Frontend build
cd "_legacy_vite_app" && npm run build

# Frontend rule-engine self-checks
node _legacy_vite_app/src/utils/callEvaluator.selfcheck.js
node _legacy_vite_app/src/utils/sentiment.selfcheck.js
node _legacy_vite_app/src/utils/credibility.selfcheck.js

# Backend automated API tests
cd backend && npm run test:all
```

---

## 11. Environment Variables & Their Purpose

> **Security Rule:** Never commit `.env` files or paste real secrets into code or documentation. `.env` and `.env.*` are ignored in `.gitignore`.

### Backend (`backend/.env` — see `backend/.env.example`)
| Variable | Required? | Purpose |
|---|---|---|
| `PORT` | Optional (default `5001`) | Port for the local Express server. |
| `NODE_ENV` | Optional (`development` / `production`) | Controls secure cookie flags and dev-mode verification links. |
| `JWT_SECRET` | **Required** (min 32 chars) | Secret key used to sign and verify JWT session cookies. |
| `MONGODB_URI` | Required in production; optional locally | MongoDB Atlas or external MongoDB connection string. |
| `APP_BASE_URL` | Optional | Frontend URL used to build email verification links. |
| `CLIENT_ORIGINS` | Optional | Comma-separated list of allowed frontend origins for CORS. |
| `EMAIL_FROM` | Optional | Sender display name & email for outgoing verification emails. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | Optional | SMTP credentials for sending real emails via Nodemailer. |
| `RESEND_API_KEY` | Optional | Alternative HTTP email API key (Resend) instead of SMTP. |

---

## 12. Feature-Wise Guide (Where to Find Every Feature's Code)

1. **Dashboard (`/`)**
   - Page: `_legacy_vite_app/src/pages/Dashboard.jsx`
   - Data & Hooks: `src/hooks/useMarketData.js`, `src/hooks/usePortfolio.js`, `src/utils/sentiment.js`, `src/data/indices.js`, `src/data/stocks.js`
2. **Discover (`/discover`)**
   - Page: `_legacy_vite_app/src/pages/Discover.jsx`
   - Logic: `src/utils/stockUtils.js`, `src/hooks/useMarketData.js`, `src/hooks/useWatchlist.js`
3. **Stock Details (`/discover/:symbol`)**
   - Page: `_legacy_vite_app/src/pages/StockDetail.jsx`
   - Logic: `src/utils/quickTake.js`, `src/utils/stockUtils.js`, `src/utils/sentiment.js`, `src/stores/callStore.js`
4. **Compare (`/compare`)**
   - Page: `_legacy_vite_app/src/pages/Compare.jsx`
   - Logic: `src/utils/compareInsights.js`, `src/stores/workspaceManager.js`
   - Backend Sync: `PUT /api/workspace/compare` in `backend/src/controllers/workspaceController.js`
5. **Sentiment Analysis (`/insights`)**
   - Page: `_legacy_vite_app/src/pages/Insights.jsx`
   - Engine & Tests: `src/utils/sentiment.js`, `src/utils/sentiment.selfcheck.js`, `src/data/news.js`
6. **Paper Trading (`/trading`)**
   - Page: `_legacy_vite_app/src/pages/Trading.jsx`
   - Trade Journal UI: `_legacy_vite_app/src/components/trading/TradeJournalSection.jsx`
   - Frontend State: `src/hooks/usePortfolio.js`, `src/stores/portfolioStore.js`
   - Backend API: `backend/src/routes/portfolioRoutes.js` -> `backend/src/controllers/portfolioController.js` & `journalController.js`
7. **Portfolio (`/portfolio` -> `/trading`)**
   - Same terminal as Paper Trading (`src/pages/Trading.jsx`), with P&L math in `src/stores/portfolioStore.js` (frontend) and `backend/src/controllers/portfolioController.js` (backend), persisted in `backend/src/models/UserWorkspace.js`.
8. **Watchlist (`/watchlist`)**
   - Page: `_legacy_vite_app/src/pages/WatchlistPage.jsx`
   - Frontend State: `src/hooks/useWatchlist.js`, `src/stores/watchlistStore.js`
   - Backend API: `backend/src/routes/watchlistRoutes.js` -> `backend/src/controllers/watchlistController.js`
9. **Finfluencers (`/finfluencers`)**
   - Page: `_legacy_vite_app/src/pages/Finfluencers.jsx` (plus `ProfileDetail.jsx` and `FinfluencerDetail.jsx`)
   - Tabs & Modals: `_legacy_vite_app/src/components/finfluencers/` (`ProfilesTab`, `CallTrackerTab`, `MethodologyTab`, `ProfileModal`, `CallModal`)
   - Stores & Logic: `src/stores/profileStore.js`, `src/stores/callStore.js`, `src/utils/callEvaluator.js`, `src/utils/credibility.js`, `src/data/finfluencers.js`
10. **Claim Analyzer (`/finfluencers?tab=analyzer`)**
    - Frontend Tab: `_legacy_vite_app/src/components/finfluencers/ClaimAnalyzerTab.jsx`
    - Backend API: `backend/src/routes/claimRoutes.js` -> `backend/src/controllers/claimController.js` -> `backend/src/services/claimAnalyzer.js`
11. **Login (`/login`) & Signup (`/signup`)**
    - Page: `_legacy_vite_app/src/pages/AuthPage.jsx` (and `VerifyEmailPage.jsx`)
    - Route Guards: `_legacy_vite_app/src/components/auth/` (`ProtectedRoute`, `GuestRoute`, `LoginRequiredModal`, `DemoModeBanner`)
    - Auth State: `_legacy_vite_app/src/context/AuthContext.jsx`, `src/services/apiClient.js`
    - Backend API: `backend/src/routes/authRoutes.js` -> `backend/src/controllers/authController.js`, `backend/src/middleware/auth.js`, `backend/src/services/emailService.js`
12. **Profile (`/profile`)**
    - Page: `_legacy_vite_app/src/pages/ProfilePage.jsx`
    - Dropdown Component: `_legacy_vite_app/src/components/profile/ExperienceDropdown.jsx`
    - Backend API: `PATCH /api/auth/profile` & `POST /api/auth/change-password` in `backend/src/controllers/authController.js`
