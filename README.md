# INVESTRA AI — AI-Powered Investment Intelligence & Decision Support Platform

An institutional-grade, dark-emerald fintech web platform for Indian equities (NSE), built with React 19, Vite 8, Tailwind CSS v3.4, Recharts 3, and Lucide React.

---

## 🚀 Quick Start

To launch the Investra AI application:

```bash
cd "_legacy_vite_app"
npm install
npm run dev
```

Then open [http://localhost:5175/](http://localhost:5175/) in your browser.

To run static analysis & production build:
```bash
# In _legacy_vite_app:
npx oxlint src     # Runs Oxlint across all 57 source files (0 warnings, 0 errors)
npm run build      # Production bundle in ~1.5 seconds
```

To run the automated self-check test suites:
```bash
node _legacy_vite_app/src/lib/callEvaluator.selfcheck.js   # 13/13 passing cases
node _legacy_vite_app/src/lib/sentiment.selfcheck.js       # 15/15 passing cases
node _legacy_vite_app/src/lib/credibility.selfcheck.js     # 18/18 passing cases
```

---

## 🏛️ System Features & Subsystems

1. **Executive Dashboard (`/`)**: Real-time market pulse with NIFTY 50, SENSEX, BANK NIFTY, and NIFTY IT indices, portfolio equity summary, top gainers/losers, and sector distribution.
2. **Stock Screener & Detail (`/discover`, `/discover/:symbol`)**: Curated universe of 16 NSE large-cap equities with interactive Recharts area charts (1W, 1M, 3M), 52-week price range percentiles, valuation multiples, and tracked community calls.
3. **Multi-Stock Comparator (`/compare`)**: Side-by-side metric comparison matrix (up to 3 equities) with automatic best-in-class highlights and valuation summaries.
4. **AI Sentiment Engine (`/insights`)**: Market mood gauge, financial news polarity analysis, and an interactive keyword-lexicon text sentiment analyzer.
5. **Paper Trading Sandbox (`/trading`)**: Risk-free order execution sandbox starting with ₹10,00,000 virtual capital, weighted-average cost basis accounting, holding cards, and transaction history.
6. **Finfluencer Public Tracker (`/finfluencers`)**:
   - **Profiles Tab (`?tab=profiles`)**: User-entered directory of public creator profiles (starts empty; no hardcoded real names or scraped photos). Transparent disclosures (followers as-of dates, SEBI registration search status with link to SEBI portal). No subjective scores or rankings for real people.
   - **Call Tracker Tab (`?tab=tracker`)**: Public trading calls with entry, target, stop-loss, and public source URLs. Calls are evaluated chronologically against real daily closes in the market snapshot (`Target hit`, `Stop-loss hit`, `Open`, or `Not evaluable`).
   - **Methodology Demo Tab (`?tab=method`)**: Academic prototype showing how a rule-based formula could evaluate sample creators, clearly labeled with a prominent disclaimer banner: *"Fictional sample data used only to demonstrate how a scoring method could work. Not real people."*

---

## 🛡️ Data Honesty & Provenance

Every data point in INVESTRA AI is labeled with its provenance:

| Surface / Feature | Provenance | UI Label |
|---|---|---|
| **Stock Prices & Charts** | Real delayed snapshot from Yahoo Finance via `yahoo-finance2` for 16 NSE stocks & 4 indices | `"Market data snapshot"` |
| **Public Profiles Directory** | User-entered manually from public web profiles; no scraping, no network calls to social platforms or SEBI | `"User-entered from public sources • unverified by this app"` |
| **Public Call Tracker** | Evaluated against real daily closing prices from the market snapshot | `"Outcomes use daily closing prices from market data snapshot"` |
| **Methodology Demo Tab** | 8 synthetic test profiles created for capstone project demonstration | `"Fictional sample data used only to demonstrate how a scoring method could work. Not real people."` |
| **News Sentiment Radar** | Sample financial headlines scored with rule-based lexicon analyzer | `"Sample headlines • Rule-based"` |
| **Paper Trading Wallet** | Virtual sandbox starting with ₹10,00,000 simulated capital | `"Simulated trading with virtual money"` |


---

## 👤 Demo Profile & Welcome Email (No Password / No Backend)

INVESTRA AI includes an optional, beginner-friendly **"Create your demo profile"** flow accessible from the **Create profile** button in the Topbar or at `/profile`.

- **No authentication or backend:** The entire app is usable without creating a profile (there are no route guards).
- **Why no password is used:** Because INVESTRA AI is a pure client-side educational demo with no server or database, collecting or storing passwords in a browser would be unsafe and misleading. Only `{ name, email, experienceLevel, createdAt }` is saved locally in `localStorage` under `investra_profile_v1`.
- **Experience levels:** `Beginner`, `Learner`, `Student / Project`, and `Experienced` — used lightly to display a tailored one-line welcome tip on the Dashboard. Clearing the profile ("Sign out (clear profile)") removes only `investra_profile_v1` and never erases your simulated portfolio or other data.
- **Optional Welcome Email via EmailJS:** Uses [`@emailjs/browser`](https://www.emailjs.com/) (a third-party client-side email service) to send a **welcome/confirmation email** when a profile is created. This is **not** account verification (there is no verification link), and profile creation never fails if email is unconfigured or offline.

### Setting Up EmailJS (Optional)

1. Create a free account at [emailjs.com](https://www.emailjs.com/).
2. Connect an Email Service (e.g., Gmail or Outlook) and copy your **Service ID**.
3. Create an Email Template with the variables `{{to_name}}`, `{{to_email}}`, and `{{experience_level}}`, and copy your **Template ID**.
4. Copy your **Public Key** from **Account → General**.
5. Copy `_legacy_vite_app/.env.example` to `_legacy_vite_app/.env` and fill in:
   ```env
   VITE_EMAILJS_SERVICE_ID=your_service_id
   VITE_EMAILJS_TEMPLATE_ID=your_template_id
   VITE_EMAILJS_PUBLIC_KEY=your_public_key
   ```
6. Restart the Vite dev server (`npm run dev`). `.env` is listed in `.gitignore` and is never committed.


---

## 🔄 Refreshing the Market Data Snapshot

INVESTRA AI uses an offline build-time snapshot (`src/data/marketSnapshot.json`) of real delayed NSE prices and 90-day daily close histories from Yahoo Finance (`yahoo-finance2`), rather than live streaming APIs.

### How to Refresh

```bash
cd "_legacy_vite_app"
npm run refresh-data
```

This command:
1. Backs up the existing `src/data/marketSnapshot.json` to `src/data/marketSnapshot.backup.json`.
2. Sequentially fetches the latest quotes and 90-day daily closes for all 16 NSE equities and 4 benchmark indices with polite delays to avoid rate limits.
3. Updates `meta.fetchedAt` (displayed dynamically in IST across the Topbar and Data Status modal).

### When to Refresh
- **After NSE market close (3:30 PM IST on trading days)** for complete end-of-day closing candles.
- **Before a demo, viva, or presentation** so prices and 1W/1M/3M charts reflect the most recent trading session.
- **Note:** If you run `npm run refresh-data` on a weekend or exchange holiday, the UI automatically displays `Latest close: <date>` alongside the fetch timestamp in IST.
