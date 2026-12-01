# 01 — Project Overview

## Project Name
**INVESTRA AI** — Investment Intelligence & Decision Support Platform.

- **Live Frontend URL:** `https://pbl-investra.vercel.app`
- **Live Backend API URL:** `https://pbl-investra-api.vercel.app` (proxied under `/api/*` by `_legacy_vite_app/vercel.json`)
- **GitHub Repository:** `prachieey/pbl-investra` (remote: `https://github.com/prachieey/pbl-investra.git`)
- **Active App Location:** Frontend in `_legacy_vite_app/`; Backend in `backend/`. (Note: The repo root also contains an unused Next.js scaffold `package.json` named `next-temp`; see `10_problems_found.md`.)

## Purpose
INVESTRA AI is an educational, dark-theme fintech web application built for Indian NSE large-cap equities. It lets students and retail learners inspect delayed/live NSE stock quotes and 90-day charts, compare up to three stocks side by side, test rule-based sentiment analysis on sample financial headlines, practice risk-free paper trading with ₹10,00,000 in virtual capital, and track public finfluencer calls against real daily closing prices. It supports both an instant browser-only **Demo Mode** (`localStorage`) and real **Authenticated Accounts** backed by Express and MongoDB. It is strictly an educational prototype — not a broker, not a SEBI-registered advisor, and not powered by a trained machine-learning model.

## Main Features and Where Each Lives

| # | Feature | Route(s) | Page File(s) (under `_legacy_vite_app/src/pages/`) |
|---|---|---|---|
| 1 | **Dashboard** | `/` | `Dashboard.jsx` |
| 2 | **Discover & Stock Detail** | `/discover`, `/discover/:symbol` | `Discover.jsx`, `StockDetail.jsx` |
| 3 | **Compare** | `/compare` | `Compare.jsx` |
| 4 | **AI Insights** | `/insights` | `Insights.jsx` |
| 5 | **Paper Trading, Portfolio & Watchlist** | `/trading`, `/portfolio` (redirects to `/trading`), `/watchlist` | `Trading.jsx`, `WatchlistPage.jsx` |
| 6 | **Finfluencers (Profiles, Call Tracker, Claim Analyzer, Methodology Demo)** | `/finfluencers` (`?tab=profiles\|tracker\|analyzer\|method`), `/finfluencers/profile/:id`, `/finfluencers/:id` | `Finfluencers.jsx`, `ProfileDetail.jsx`, `FinfluencerDetail.jsx` |
| 7 | **Authentication, Email Verification & Profile** | `/login`, `/signup`, `/register`, `/verify-email`, `/profile` | `AuthPage.jsx`, `VerifyEmailPage.jsx`, `ProfilePage.jsx` |

## What Is Real vs Sample vs Simulated vs Rule-Based

| Area | Classification | Honest Explanation |
|---|---|---|
| **16 NSE Stocks & 4 Indices** | **Real (Delayed Snapshot + Optional Live Overlay)** | Fetched from Yahoo Finance via `yahoo-finance2` into `marketSnapshot.json` (`2026-11-30T06:55:17.439Z`), with auto-refresh every 30s from `/api/market-quotes`. Falls back to deterministic synthetic data only if snapshot is missing. |
| **Paper Trading & Trade Journal** | **Simulated (Real Persistence)** | Virtual ₹10,00,000 capital; no real orders or brokerage. Persisted in MongoDB (`UserWorkspace`) for signed-in users, or `localStorage` in Demo Mode. |
| **User Accounts & Email Verification** | **Real (Full-Stack)** | Real signup/login with `bcryptjs` password hashing, HTTP-only JWT cookie (`investra_token`), MongoDB storage, and SMTP/Resend verification email via `backend/src/services/emailService.js`. |
| **News Headlines & Sentiment** | **Sample + Rule-Based** | 40 fictional headlines written in `src/data/news.js`. Scored by a deterministic keyword lexicon (`src/lib/sentiment.js`), not an ML/LLM model. |
| **Quick Take & Compare Insights** | **Rule-Based** | Deterministic `if/else` threshold rules over real snapshot prices, volatility, P/E, and 52-week high (`quickTake.js`, `compareInsights.js`). |
| **Finfluencer Profiles & Call Tracker** | **User-Entered + Real Price Evaluation** | Starts empty. Users manually log creator profiles and stock calls; outcomes are evaluated against real daily closes in `marketSnapshot.json` (`callEvaluator.js`). |
| **Finfluencer Claim Analyzer** | **Rule-Based (Backend)** | Regex and keyword scanner (`backend/src/services/claimAnalyzer.js`) that flags hype words, missing stop-loss/disclaimers, and checks historical snapshot prices. |
| **Finfluencer Methodology Demo** | **Fictional Sample + Rule-Based** | 8 invented finfluencers and 81 synthetic calls (`src/data/finfluencers.js`) scored by a heuristic 100-point formula (`src/lib/credibility.js`). |

## Complete List of Routes (`_legacy_vite_app/src/App.jsx`)

- **Standalone Auth Routes:** `/login`, `/signup`, `/register` (`GuestRoute` → `AuthPage`), `/verify-email` (`VerifyEmailPage`)
- **Public AppShell Routes:** `/` (`Dashboard`), `/discover` (`Discover`), `/discover/:symbol` (`StockDetail`), `/compare` (`Compare`), `/insights` (`Insights`), `/finfluencers` (`Finfluencers`), `/finfluencers/profile/:id` (`ProfileDetail`), `/finfluencers/:id` (`FinfluencerDetail`)
- **Protected AppShell Routes (require login or Demo Mode via `ProtectedRoute`):** `/trading` (`Trading`), `/portfolio` (redirects to `/trading`), `/watchlist` (`WatchlistPage`), `/profile` (`ProfilePage`)
- **Fallback Route:** `*` (`NotFound`)
