# 02 — Tech Stack & Services

> All versions below are read directly from `_legacy_vite_app/package.json` and `backend/package.json`.

## Frontend Dependencies (`_legacy_vite_app/package.json`)

| Package | Version | Why It Is Used | Where Used |
|---|---|---|---|
| `react` / `react-dom` | `^19.3.1` | UI component library and DOM renderer | All pages/components, `src/main.jsx` |
| `react-router-dom` | `^7.18.4` | Client-side SPA routing, URL query params, route guards | `src/App.jsx`, all pages, `Sidebar.jsx`, `Topbar.jsx` |
| `recharts` | `^3.10.1` | Interactive Area, Line, Bar, and Pie/Donut charts | `Dashboard.jsx`, `StockDetail.jsx`, `Compare.jsx`, `Insights.jsx`, `Trading.jsx`, `ProfileDetail.jsx`, `FinfluencerDetail.jsx` |
| `lucide-react` | `^1.61.0` | Consistent line icons across navigation and cards | Nearly all pages and UI components |
| `yahoo-finance2` | `^4.0.6` | Unofficial Yahoo Finance client for NSE quotes and 90-day history | `scripts/fetchMarketData.mjs`, `api/market-quotes.js`, `server/liveQuotesMiddleware.js` |
| `@vercel/functions` | `^3.12.0` | Emits custom Vercel metrics (`metric()`) on live quote fetches | `api/market-quotes.js` |
| `@emailjs/browser` | **Not present** | Removed in commit `f4cb6f8`; replaced by backend Nodemailer/Resend | Not used anywhere in code (legacy `.env.example` still lists `VITE_EMAILJS_*`) |

### Frontend Dev Dependencies (`_legacy_vite_app/package.json`)
- `vite` (`^8.3.4`) & `@vitejs/plugin-react` (`^6.1.2`): Fast dev server, API proxy, and production bundler (`vite.config.js`).
- `tailwindcss` (`^3.4.19`), `postcss` (`^8.5.31`), `autoprefixer` (`^10.6.1`): Utility-first dark glassmorphism styling (`tailwind.config.js`, `src/index.css`).
- `oxlint` (`^1.88.0`): Fast JavaScript/JSX linter (`npm run lint`).
- `@types/react` / `@types/react-dom` (`^19.3.0`): Editor type hints.

## Backend Dependencies (`backend/package.json`)

| Package | Version | Why It Is Used | Where Used |
|---|---|---|---|
| `express` | `^5.1.0` | REST API framework for auth, portfolio, watchlist, journal, claims | `backend/src/server.js`, `backend/src/routes/*.js` |
| `mongoose` | `^8.13.0` | MongoDB ODM for `User` and `UserWorkspace` schemas | `backend/src/config/db.js`, `backend/src/models/*.js` |
| `bcryptjs` | `^3.0.2` | Salted password hashing (12 rounds) | `backend/src/routes/authRoutes.js` |
| `jsonwebtoken` | `^9.0.2` | Signs and verifies 7-day JWT session tokens (`HS256`) | `backend/src/middleware/auth.js`, `authRoutes.js` |
| `cookie-parser` | `^1.4.7` | Reads HTTP-only `investra_token` cookie | `backend/src/server.js`, `backend/src/middleware/auth.js` |
| `cors` | `^2.8.5` | Restricts cross-origin requests with `credentials: true` | `backend/src/server.js` |
| `dotenv` | `^16.4.7` | Loads `backend/.env` in local development | `backend/src/server.js` |
| `nodemailer` | `^10.6.2` | Sends HTML/text registration verification emails over SMTP | `backend/src/services/emailService.js` |
| `mongodb-memory-server` (dev) | `^10.1.4` | Embedded local MongoDB fallback when no `MONGODB_URI` or `mongod` is running, and for tests | `backend/src/config/db.js`, `backend/tests/*.test.mjs` |

## Explicit Architecture Checklist

- **Backend:** **Yes** — Node.js + Express 5 API in `backend/` (`src/server.js`, deployed to Vercel at `pbl-investra-api.vercel.app`).
- **Database:** **Yes** — MongoDB via Mongoose (`User` and `UserWorkspace` collections). In local dev without `MONGODB_URI`, falls back to local `mongod` (`127.0.0.1:27017`) or embedded `mongodb-memory-server` persisted in `backend/.data/mongodb`. Demo Mode uses browser `localStorage` instead of MongoDB.
- **Authentication:** **Yes** — Email + password signup/login (`bcryptjs` 12 rounds), 7-day JWT stored in HTTP-only cookie `investra_token`, SHA-256 hashed 24-hour email verification tokens, plus an optional no-login **Demo Mode**.
- **Server-Side Code:** **Yes** — (1) Express API in `backend/`; (2) Vercel serverless function `_legacy_vite_app/api/market-quotes.js`; (3) Vite dev middleware `_legacy_vite_app/server/liveQuotesMiddleware.js`; (4) Offline data fetcher `_legacy_vite_app/scripts/fetchMarketData.mjs`.

## External APIs & Services

| Service | Purpose | How Called | API Key Required? | Where It Runs |
|---|---|---|---|---|
| **Yahoo Finance** (`yahoo-finance2`) | Fetch delayed/live NSE quotes (16 stocks, 4 indices) and 90-day daily OHLCV history | `yf.quote()` and `yf.chart()` | No (unofficial public endpoint) | Node script (`fetchMarketData.mjs`), Vite dev middleware (`liveQuotesMiddleware.js`), Vercel serverless (`api/market-quotes.js`). Never called directly from browser. |
| **SMTP / Resend API** | Send registration confirmation & email verification link | `nodemailer.createTransport()` or `fetch('https://api.resend.com/emails')` | Yes (`SMTP_HOST`/`SMTP_USER`/`SMTP_PASS` or `RESEND_API_KEY`) | Backend server (`backend/src/services/emailService.js`). Optional in local dev (prints link to console/UI). |
| **MongoDB Atlas** (Production) | Persist user accounts and workspaces | `mongoose.connect(MONGODB_URI)` | Yes (`MONGODB_URI`) | Backend server (`backend/src/config/db.js`). |
| **EmailJS** | **Not present** | Removed from `package.json` and code | N/A | N/A |

## Hosting (Vercel)
Two Vercel projects are configured:
1. **Frontend (`_legacy_vite_app/vercel.json`, project `pbl-investra`):** Builds Vite (`npm run build` → `dist/`), serves `/api/market-quotes` as its own Vercel Function, proxies all other `/api/(.*)` requests to `https://pbl-investra-api.vercel.app/api/$1`, and rewrites non-asset paths to `/index.html` for SPA routing.
2. **Backend (`backend/vercel.json`, project `pbl-investra-api`):** Rewrites all `/(.*)` requests to `/api/index` (`backend/api/index.js`), which connects to MongoDB and delegates to the Express app.
