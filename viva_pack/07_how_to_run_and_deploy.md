# 07 — How to Run, Test & Deploy

## Prerequisites
- **Node.js `>= 22.0.0`** (declared in `_legacy_vite_app/package.json` `engines`).
- **npm** (comes with Node).
- Optional: MongoDB Atlas URI or local `mongod` (if omitted in local dev, `backend/src/config/db.js` automatically starts an embedded `mongodb-memory-server` persisted in `backend/.data/mongodb`).

## Exact Commands

### 1. Install Dependencies
```bash
cd "_legacy_vite_app" && npm install
cd "../backend" && npm install
```

### 2. Development (Frontend + Backend)
Run inside `_legacy_vite_app/`:
- `npm run dev` — runs `node scripts/dev.mjs`, which starts the Express backend on port `5001` (if not already running) and then launches Vite.
- `npm run dev:client` — runs `vite` (note: `vite.config.js` includes `ensureBackendPlugin()` which also auto-starts the backend unless `VITE_DISABLE_AUTO_BACKEND=1`).
- `npm run dev:server` — runs `npm --prefix ../backend run dev` (`node --watch src/server.js`).

### 3. Build, Preview & Lint
Run inside `_legacy_vite_app/`:
- `npm run build` — compiles production bundle into `_legacy_vite_app/dist/`.
- `npm run preview` — serves `dist/` locally with the `/api/market-quotes` middleware and backend proxy.
- `npm run lint` — runs `oxlint`.

### 4. Market Data Refresh
Run inside `_legacy_vite_app/`:
- `npm run fetch-data` — runs `node scripts/fetchMarketData.mjs` and overwrites `src/data/marketSnapshot.json`.
- `npm run refresh-data` — copies `src/data/marketSnapshot.json` to `src/data/marketSnapshot.backup.json` (git-ignored) and runs `npm run fetch-data`.

### 5. Automated Self-Checks & Backend Tests
```bash
# Frontend algorithm self-checks (run from repo root)
node _legacy_vite_app/src/lib/callEvaluator.selfcheck.js
node _legacy_vite_app/src/lib/sentiment.selfcheck.js
node _legacy_vite_app/src/lib/credibility.selfcheck.js

# Backend API & auth isolation tests (run from backend/)
cd backend && npm run test:all
```

---

## Environment Variables (Names Only — No Secrets)

`.env` and `.env.local` are git-ignored. Never commit secret values.

### Backend (`backend/.env` — from `backend/.env.example`)
| Variable | Required? | Purpose |
|---|---|---|
| `PORT` | Optional (default `5001`) | Local Express server port |
| `NODE_ENV` | Optional (`development` / `production`) | Controls cookie `Secure` flag and dev email preview |
| `APP_BASE_URL` | Recommended | Frontend base URL used inside email verification links |
| `MONGODB_URI` | Required in production | MongoDB Atlas connection string (optional in local dev) |
| `MONGODB_DB_NAME` | Optional (default `investra`) | Database name override |
| `JWT_SECRET` | **Required** (min 32 chars) | Signs and verifies `investra_token` JWT cookies; server fails fast if missing |
| `CLIENT_ORIGINS` | Optional | Comma-separated allowed CORS origins |
| `EMAIL_FROM` | Optional | Sender header for verification emails |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | Optional | Option A: Standard SMTP transport via Nodemailer |
| `RESEND_API_KEY` | Optional | Option B: Resend HTTP email API |

### Frontend (`_legacy_vite_app/.env`)
- `BACKEND_PORT` / `VITE_BACKEND_ORIGIN` / `VITE_DISABLE_AUTO_BACKEND` — Optional local Vite dev proxy/auto-start overrides (`vite.config.js`).
- `VITE_EMAILJS_SERVICE_ID`, `VITE_EMAILJS_TEMPLATE_ID`, `VITE_EMAILJS_PUBLIC_KEY` — Listed in legacy `_legacy_vite_app/.env.example`, **unused** in current code (EmailJS was removed).

### Setting Environment Variables
- **Locally:** Copy `backend/.env.example` to `backend/.env` and fill in values (at minimum a 32+ char `JWT_SECRET`).
- **On Vercel:** Open Vercel Dashboard → select project (`pbl-investra-api` for backend, `pbl-investra` for frontend) → **Settings → Environment Variables** → add keys for Production/Preview → Redeploy.

---

## Vercel Configuration Files

### `_legacy_vite_app/vercel.json`
```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "vite",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "rewrites": [
    { "source": "/api/market-quotes", "destination": "/api/market-quotes" },
    { "source": "/api/(.*)", "destination": "https://pbl-investra-api.vercel.app/api/$1" },
    { "source": "/((?!api/|assets/|favicon\\.svg|icons\\.svg).*)", "destination": "/index.html" }
  ]
}
```

### `backend/vercel.json`
```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "rewrites": [
    { "source": "/(.*)", "destination": "/api/index" }
  ]
}
```

## Steps to Refresh Market Data and Redeploy
1. Run `cd _legacy_vite_app && npm run refresh-data` after NSE close (3:30 PM IST) or before your viva.
2. Verify `src/data/marketSnapshot.json` shows `"failed": []` and an updated `meta.fetchedAt`.
3. Run `npm run build` to verify the bundle builds cleanly.
4. Commit `src/data/marketSnapshot.json` and push to GitHub (`git push`), which triggers Vercel auto-deploy (or run `vercel --prod` from `_legacy_vite_app/`).
