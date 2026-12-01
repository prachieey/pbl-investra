# INVESTRA AI — Investment Intelligence & Decision Support Platform

An educational, dark-theme fintech web platform for Indian equities (NSE), built with **React 19, Vite 8, Tailwind CSS v3.4, Recharts 3, and Lucide React**, paired with an optional **Express + MongoDB** backend for user authentication and synced workspaces.

- **Live Frontend:** [https://pbl-investra.vercel.app](https://pbl-investra.vercel.app)
- **Live Backend API:** [https://pbl-investra-api.vercel.app/api/health](https://pbl-investra-api.vercel.app/api/health)
- **Repository:** `prachieey/pbl-investra`

---

## Quick Start

### 1. Install & Run Frontend (Vite + React)

```bash
cd "_legacy_vite_app"
npm install
npm run dev
```

Or run only the Vite client (without starting the local Express server):

```bash
cd "_legacy_vite_app"
npm run dev:client
```

### 2. Available Commands (run inside `_legacy_vite_app/`)

| Command | Description |
|---|---|
| `npm run dev` | Starts both the Vite frontend and local Express backend (`scripts/dev.mjs`) |
| `npm run dev:client` | Starts only the Vite development server |
| `npm run dev:server` | Starts only the Express backend (`../backend`) |
| `npm run build` | Builds the production bundle into `dist/` |
| `npm run preview` | Serves the production `dist/` bundle locally to verify SPA routing |
| `npm run lint` | Runs `oxlint` across the frontend codebase |
| `npm run fetch-data` | Fetches fresh NSE quotes & 90-day daily closes via `yahoo-finance2` |
| `npm run refresh-data` | Backs up `marketSnapshot.json` to `marketSnapshot.backup.json` (git-ignored) and runs `fetch-data` |

### 3. Automated Self-Check Suites

```bash
node _legacy_vite_app/src/utils/callEvaluator.selfcheck.js   # 13/13 passing cases
node _legacy_vite_app/src/utils/sentiment.selfcheck.js       # 15/15 passing cases
node _legacy_vite_app/src/utils/credibility.selfcheck.js     # 18/18 passing cases
```

> For a beginner-friendly walkthrough and viva cheat sheet, see [PROJECT_GUIDE.md](./PROJECT_GUIDE.md) and [CODE_MAP.md](./CODE_MAP.md).

---

## Features & Data Provenance

Every surface in INVESTRA AI transparently labels whether its data is **Real (Delayed Snapshot / Live Quote Overlay)**, **Sample**, **Simulated**, or **Rule-Based**:

| Route / Feature | Category | Details |
|---|---|---|
| **Dashboard (`/`)** | Real snapshot + Simulated portfolio | NIFTY 50, SENSEX, BANK NIFTY, and NIFTY IT indices, top gainers/losers, sector breakdown, and virtual portfolio equity summary. |
| **Discover & Stock Detail (`/discover`, `/discover/:symbol`)** | Real delayed snapshot (`yahoo-finance2`) | 16 NSE large-cap equities with 1W/1M/3M price charts, 52-week range percentiles, valuation multiples, and rule-based quantitative quick-take bullets. |
| **Compare (`/compare`)** | Real snapshot + Rule-based | Side-by-side comparison of up to 3 equities with automated metric highlights and valuation takeaways. |
| **AI Insights (`/insights`)** | Sample headlines + Rule-based lexicon | Market mood gauge, sample financial news headlines, and an interactive deterministic keyword-lexicon sentiment analyzer (not an ML model). |
| **Paper Trading (`/trading`)** | Simulated | Risk-free virtual trading sandbox starting with ₹10,00,000 virtual capital, weighted-average cost basis, P&L tracking, trade journal, and portfolio reset. Works in Demo Mode (`localStorage`) or signed-in workspace (MongoDB). |
| **Watchlist (`/watchlist`)** | User-entered | Personal starred stock watchlist persisted in Demo Mode (`localStorage`) or authenticated workspace. |
| **Finfluencers (`/finfluencers`)** | User-entered + Real snapshot + Fictional sample | **Profiles (`?tab=profiles`)**: user-entered public creator directory (starts empty, no scraped data). **Call Tracker (`?tab=tracker`)**: evaluates logged calls chronologically against real daily closes (`Target hit`, `Stop-loss hit`, `Open`, `Not evaluable`). **Claim Analyzer**: rule-based claim/hype scanner. **Methodology Demo (`?tab=method`)**: fictional sample profiles illustrating a transparent heuristic scoring formula. |
| **Auth & Profile (`/login`, `/signup`, `/profile`)** | Full-stack / Demo Mode | Supports authenticated accounts via the Express + MongoDB backend or instant client-side Demo Mode sandbox. |

---

## Environment Variables

`.env` and `.env.local` are listed in `.gitignore` and are **never committed**.

### Frontend (`_legacy_vite_app/.env.example`)
The frontend works out of the box without any `.env` file. Optional local dev overrides:
- `BACKEND_PORT` (default `5001`)
- `VITE_BACKEND_ORIGIN` (default `http://127.0.0.1:5001`)
- `VITE_DISABLE_AUTO_BACKEND` (default `0`; set to `1` to disable auto-starting the Express backend)

### Backend (`backend/.env.example`)
When deploying the Express API (`backend/`), configure `MONGODB_URI`, `JWT_SECRET`, `FRONTEND_URL`, and SMTP variables in your Vercel project settings.

### Setting Environment Variables on Vercel
1. Open the Vercel Dashboard → select the **`pbl-investra`** project.
2. Go to **Settings → Environment Variables**.
3. Add each variable key/value for **Production** (and Preview/Development if needed).
4. Redeploy the project so Vite embeds any `VITE_*` build-time variables.

---

## Refreshing the Market Data Snapshot

INVESTRA AI ships with a tracked offline snapshot (`_legacy_vite_app/src/data/marketSnapshot.json`) of delayed NSE prices and 90-day daily close histories from Yahoo Finance (`yahoo-finance2`), overlaid with optional live quote refreshes via `/api/market-quotes`.

```bash
cd "_legacy_vite_app"
npm run refresh-data
```

- Run after NSE market close (3:30 PM IST on trading days) or before a presentation/viva.
- Updates `meta.fetchedAt` (shown in IST in the Topbar and Data Status modal).

---

## Folder Structure

```text
.
├── _legacy_vite_app/          # Deployed React + Vite + Tailwind v3 frontend (Vercel: pbl-investra)
│   ├── api/                   # Vercel serverless endpoint (market-quotes.js)
│   ├── public/                # Static public assets
│   ├── scripts/               # Dev launcher (dev.mjs) & snapshot fetcher (fetchMarketData.mjs)
│   ├── server/                # Local dev live-quotes middleware
│   ├── src/
│   │   ├── components/
│   │   │   ├── auth/          # DemoModeBanner, GuestRoute, LoginRequiredModal, ProtectedRoute
│   │   │   ├── finfluencers/  # CallModal, CallTrackerTab, ClaimAnalyzerTab, MethodologyTab, ProfileModal, ProfilesTab
│   │   │   ├── layout/        # AppShell, MobileNav, Sidebar, Topbar, navItems
│   │   │   ├── profile/       # ExperienceDropdown
│   │   │   ├── trading/       # TradeJournalSection
│   │   │   └── ui/            # Badge, Button, Card, DataStatusModal, DataTag, DemoBadge, EmptyState, ErrorBoundary, Logo, Modal, SectionHeader, Sparkline, StatTile, Toast
│   │   ├── context/           # AuthContext
│   │   ├── data/              # marketSnapshot.json, snapshotLoader, stocks, indices, news, finfluencers
│   │   ├── hooks/             # useAuth, useCountUp, useMarketData, usePortfolio, useWatchlist
│   │   ├── services/          # apiClient (HTTP-only cookie fetch wrapper)
│   │   ├── stores/            # workspaceManager, portfolioStore, watchlistStore, liveMarketStore, profileStore, callStore
│   │   ├── utils/             # callEvaluator, compareInsights, credibility, format, quickTake, sentiment, stockUtils, userConstants (+ *.selfcheck.js)
│   │   └── pages/             # Dashboard, Discover, StockDetail, Compare, Insights, Trading, WatchlistPage, Finfluencers, ProfileDetail, FinfluencerDetail, ProfilePage, AuthPage, VerifyEmailPage, NotFound
│   ├── vercel.json            # SPA fallback rewrites + /api proxy to backend
│   └── vite.config.js
├── backend/                   # Express + MongoDB API (config, middleware, models, routes, controllers, services)
├── PROJECT_GUIDE.md           # Complete beginner-friendly architecture & viva guide
├── CODE_MAP.md                # Quick-navigation table (Feature -> File -> Purpose)
├── README.md
├── DATA_SOURCES.md
└── VIVA_NOTES.md
```

---

## Limitations & Disclaimer

- **Educational Project Only:** INVESTRA AI is a student/capstone decision-support prototype and is **not** a SEBI-registered investment advisor, broker, or portfolio manager.
- **No Real Money or Live Order Execution:** Paper trading uses virtual currency (`₹10,00,000`) and never connects to a real brokerage or exchange.
- **Delayed / Unofficial Market Data:** Market prices are sourced from Yahoo Finance (`yahoo-finance2`) and may be delayed or incomplete on exchange holidays.
- **Rule-Based Analytics:** Sentiment analysis, quick takes, and credibility demo scores are deterministic, rule-based heuristics — not trained machine learning models or financial audits.
- **Not Financial Advice:** Nothing displayed in this application constitutes a recommendation to buy, sell, or hold any security.
