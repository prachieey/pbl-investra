# INVESTRA AI — Technical Architecture & Viva Defense Notes

**Project Title:** INVESTRA AI — AI-Powered Investment Intelligence and Decision Support Platform  
**Target Submission:** Undergraduate Engineering Final Capstone / Viva Voce  
**Date of Audit:** October 2026  
**Auditor / Candidate Reference:** Autonomous Engineering Rigor Pass  

---

## 1. Architecture & System Data Flow

INVESTRA AI is built as a pure client-side Single Page Application (SPA) with a decoupled offline data ingestion layer. It eliminates runtime server overhead, API key vulnerabilities, and CORS restrictions by using an offline build-time data snapshot pattern.

### High-Level Data Flow Diagram

```text
[ Offline Build-Time Fetcher ]
  scripts/fetchMarketData.mjs
       │  (Node.js + yahoo-finance2 library)
       │  Sequential queries with polite delay to Yahoo Finance API
       ▼
[ Static Snapshot JSON ]
  src/data/marketSnapshot.json
  (Contains 16 NSE stocks & 4 indices: quotes, P/E, 90 daily closes)
       │
       ▼
[ Dual-Environment Loader ]
  src/data/snapshotLoader.js
  ├── Vite Bundler (Browser): import.meta.glob (Compile-time macro)
  └── Node Test Runner: node:fs fallback
       │
       ├──► src/data/stocks.js   (STOCKS array with fallback defaults)
       └──► src/data/indices.js  (INDICES array with fallback defaults)
                 │
                 ├──► UI Views (Dashboard, Discover, StockDetail, Compare)
                 │         │
                 │         ├──► React Router DOM (Deep links, URL parameters)
                 │         └──► Recharts (SVG area, line, bar, donut visualizations)
                 │
[ Local Storage Data Stores ]
  ├── investra_portfolio_v2   <──► src/lib/portfolioStore.js <──► usePortfolio hook
  ├── investra_watchlist_v1   <──► src/lib/watchlistStore.js <──► useWatchlist hook
  ├── investra_profiles_v1    <──► src/lib/profileStore.js   <──► ProfilesTab / ProfileDetail
  ├── investra_calls_v1       <──► src/lib/callStore.js       <──► CallTrackerTab / callEvaluator.js
  └── investra_notice_v2_dismissed
```

---

## 2. Comprehensive File Map (Plain English)

| File Path | Role & Responsibilities |
|---|---|
| `scripts/fetchMarketData.mjs` | Node CLI script that fetches real NSE market data, computes 90-day daily close histories, maps corporate actions, and generates `marketSnapshot.json`. |
| `src/data/marketSnapshot.json` | The static repository of real market data (16 equities, 4 indices, metadata timestamp in IST). |
| `src/data/snapshotLoader.js` | Robust abstraction to load `marketSnapshot.json` across both Vite client and Node.js environments. Falls back gracefully to simulated data if the file is absent or corrupt. |
| `src/data/stocks.js` | Exports the primary `STOCKS` array with calculated metrics (change, %, 52W range, 20-point sparkline, and 90-day close history). |
| `src/data/indices.js` | Exports `INDICES` array representing NIFTY 50, BSE SENSEX, BANK NIFTY, and NIFTY IT with 30-day chart closes. |
| `src/data/news.js` | Curated set of fictional sample financial news headlines used to demonstrate sentiment classification. |
| `src/data/finfluencers.js` | Fictional dataset containing 8 generic financial creator profiles and 81 audited recommendations spanning 12 months. |
| `src/lib/portfolioStore.js` | Pure portfolio accounting engine. Handles virtual balance (₹10,00,000), buy/sell transactions, weighted-average cost basis, realized & unrealized P&L, and corrupt storage self-healing. |
| `src/lib/sentiment.js` | Pure rule-based financial sentiment analyzer. Scans text for positive/negative financial keywords, applies a 3-token negation window, scales by intensifiers, and assigns categorical confidence. |
| `src/lib/credibility.js` | Mathematical scoring engine for financial creators. Evaluates hit rates, return averages, risk discipline (% stop-loss), longevity, and governance penalties. |
| `src/lib/stockUtils.js` | Mathematical utilities: multi-criteria filtering, search, 52-week position percentile, and period returns (1W, 1M, 3M, 1Y). |
| `src/lib/format.js` | Currency formatting (`₹` in Indian numbering: Lakhs and Crores), percentages (`+0.46%`), compact followers (`1.25M`), and IST timestamps. |
| `src/components/ui/ErrorBoundary.jsx` | React error boundary wrapping all routes. Catches unhandled client-side render exceptions and offers a single-click recovery and reload button. |
| `src/components/ui/SnapshotBadge.jsx` | Data provenance badge displaying `"Market data snapshot"` (cyan) or `"Simulated fallback"` (amber). |
| `src/components/ui/DemoBadge.jsx` | Clear label distinguishing fictional demo data (e.g. `"Sample data"`, `"Rule-based"`). |
| `src/pages/Dashboard.jsx` | Executive landing page summarizing benchmark indices, portfolio equity value, top gainers/losers, sector distribution, and blue-chip watchlist. |
| `src/pages/Discover.jsx` | Multi-asset stock screener with real-time text query search, sector filtering, and metric sorting. |
| `src/pages/StockDetail.jsx` | In-depth equity view with interactive Recharts historical charts (1W, 1M, 3M), Quick Take summary, sector peers, and recent finfluencer recommendations. |
| `src/pages/Compare.jsx` | Multi-asset comparison tool (up to 3 equities) with automatic green "Best" value highlighting and rule-based valuation comparisons. |
| `src/pages/Insights.jsx` | Financial sentiment dashboard with market mood gauge, categorized headlines, and an interactive custom text analyzer. |
| `src/pages/Trading.jsx` | Virtual paper trading sandbox with order execution, holding cards, transaction log, and wallet reset. |
| `src/lib/profileStore.js` | Storage engine for public creator profiles (`investra_profiles_v1`). Starts empty, validates URLs, follower dates, SEBI status disclosures, JSON import/export, and safe recovery. |
| `src/lib/callStore.js` | Storage engine for public trading calls (`investra_calls_v1`). Links calls to profile IDs, validates price constraints, evaluates against snapshot daily closes. |
| `src/lib/callEvaluator.js` | Mathematical evaluation engine for trading calls. Evaluates BUY/SELL calls chronologically against daily closes in `marketSnapshot.json` (Target hit, Stop-loss hit, Open, Not evaluable). |
| `src/pages/Finfluencers.jsx` | Finfluencer public tracking hub with 3 URL tabs (`?tab=profiles`, `?tab=tracker`, `?tab=method`). |
| `src/pages/ProfileDetail.jsx` | Dedicated profile view (`/finfluencers/profile/:id`) displaying user-entered public facts, SEBI link, Recharts return chart, and call history table. |
| `src/pages/FinfluencerDetail.jsx` | Fictional methodology demo view (`/finfluencers/:id`) with prominent synthetic data disclaimer. |

---

## 3. Data Honesty & Provenance Table

Every surface in INVESTRA AI carries unambiguous labeling. Never are claims of "live streaming", "real-time execution", or "deep learning" made.

| Surface / Component | Route | Displayed Data | Underlying Provenance | UI Badge / Provenance Label |
|---|---|---|---|---|
| **Market Index Cards** | `/` | Nifty 50, Sensex, Bank Nifty, Nifty IT prices & 30D charts | **Real snapshot** from Yahoo Finance | `"Market data snapshot"` |
| **Top Gainers / Losers** | `/` | Daily percentage changes and ranking | **Real snapshot** from Yahoo Finance | `"Market data snapshot"` |
| **Sector Allocation Chart** | `/` | Equities count grouped by industry | **Real snapshot** metadata | `"Market data snapshot"` |
| **Stock Screener Table** | `/discover` | 16 NSE stocks with prices, change %, P/E, 52W high/low | **Real snapshot** from Yahoo Finance | `"Market data snapshot"` |
| **Stock Chart (1W/1M/3M)** | `/discover/:symbol` | Daily closing prices across 90 trading days | **Real snapshot** historical close data | `"Daily closes, as of 24 Oct 2026"` |
| **52-Week Range Bar** | `/discover/:symbol` | Lowest and highest closing price over past year | **Real snapshot** from Yahoo Finance | `"Market data snapshot"` |
| **Fundamental Quick Take** | `/discover/:symbol` | 3 synthesized analytical bullet points | **Rule-based heuristic** | `"Rule-based demo insight"` |
| **Tracked Public Calls** | `/discover/:symbol` | Past public calls on this stock from `investra_calls_v1` (hidden when 0) | **User-entered from public sources** | `"User-entered"` |
| **Multi-Stock Compare** | `/compare` | Side-by-side valuation, P/E, 52W range | **Real snapshot** from Yahoo Finance | `"Market data snapshot"` |
| **Comparison Insights** | `/compare` | Highest return, lowest P/E, lowest beta observations | **Rule-based logic** | `"Rule-based insight"` |
| **News Sentiment Radar** | `/insights` | 24 financial news headlines with polarity scores | **Fictional sample data** | `"Sample headlines • Rule-based"` |
| **Custom Text Analyzer** | `/insights` | Sentiment score and matched keywords for typed text | **Rule-based lexicon scorer** | `"Rule-based analyzer"` |
| **Paper Trading Wallet** | `/trading` | Virtual cash (₹10,00,000) and order placement | **Simulated virtual money** | `"Simulated trading with virtual money"` |
| **Trade Execution Prices** | `/trading` | Price at which virtual buy/sell fills occur | **Real snapshot prices** | `"Market data snapshot"` |
| **Public Profiles Directory** | `/finfluencers?tab=profiles` | Public creator profiles entered by user (starts empty) | **User-entered from public sources** | `"User-entered from public sources • unverified by this app"` |
| **Public Profile Detail** | `/finfluencers/profile/:id` | Creator public facts, SEBI link, return chart & calls table | **User-entered & snapshot evaluation** | `"User-entered from public sources • unverified by this app"` |
| **Public Call Tracker** | `/finfluencers?tab=tracker` | Calls directory evaluated against snapshot daily closes | **User-entered & snapshot evaluation** | `"User-entered from public sources • unverified by this app"` |
| **Methodology Demo Tab** | `/finfluencers?tab=method` | Fictional demo leaderboard & formula weights (8 sample creators) | **Fictional sample profiles** | `"Fictional sample data used only to demonstrate how a scoring method could work. Not real people."` |

---

## 4. Paper-Trading Mathematical Walkthrough

The portfolio store (`src/lib/portfolioStore.js`) implements institutional-standard cost-basis accounting using the **Weighted-Average Cost Method**:

### Real Worked Example from App:
- **Starting Cash:** $C_0 = \text{₹10,00,000.00}$
- **Stock:** Tata Consultancy Services (`TCS`) at Snapshot Price $P_1 = \text{₹2,530.00}$

#### Step 1: First Purchase (Buy 10 Shares)
- **Order Cost:** $10 \times \text{₹2,530.00} = \text{₹25,300.00}$
- **Remaining Cash:** $\text{₹10,00,000.00} - \text{₹25,300.00} = \text{₹9,74,700.00}$
- **Holding State:** $Q_1 = 10 \text{ shares}$, $\text{AvgPrice} = \text{₹2,530.00}$
- **Holdings Value:** $10 \times \text{₹2,530.00} = \text{₹25,300.00}$
- **Total Portfolio Value:** $\text{₹9,74,700.00} + \text{₹25,300.00} = \text{₹10,00,000.00}$
- **Realized P&L:** $\text{₹0.00}$ | **Unrealized P&L:** $\text{₹0.00}$

#### Step 2: Second Purchase (Buy 10 More Shares at hypothetical ₹2,630.00)
- **Order Cost:** $10 \times \text{₹2,630.00} = \text{₹26,300.00}$
- **Remaining Cash:** $\text{₹9,74,700.00} - \text{₹26,300.00} = \text{₹9,48,400.00}$
- **Weighted-Average Price Formula:**
  $$\text{NewAvgPrice} = \frac{(Q_{\text{old}} \times P_{\text{old}}) + (Q_{\text{new}} \times P_{\text{new}})}{Q_{\text{old}} + Q_{\text{new}}}$$
  $$\text{NewAvgPrice} = \frac{(10 \times 2530) + (10 \times 2630)}{20} = \frac{25300 + 26300}{20} = \text{₹2,580.00}$$
- **Holding State:** $20 \text{ shares @ avg ₹2,580.00}$

#### Step 3: Partial Sale (Sell 8 Shares at ₹2,700.00)
- **Sale Proceeds:** $8 \times \text{₹2,700.00} = \text{₹21,600.00}$
- **Cost Basis of Sold Shares:** $8 \times \text{₹2,580.00} = \text{₹20,640.00}$
- **Realized P&L Formula:**
  $$\text{Realized P\&L} = \text{Proceeds} - \text{Cost Basis} = \text{₹21,600.00} - \text{₹20,640.00} = +\text{₹960.00 (+4.65\%)}$$
- **Cash Balance:** $\text{₹9,48,400.00} + \text{₹21,600.00} = \text{₹9,70,000.00}$
- **Remaining Holdings:** $12 \text{ shares @ avg ₹2,580.00}$ ($\text{Cost Basis} = \text{₹30,960.00}$)
- **Current Market Value (at ₹2,700):** $12 \times \text{₹2,700.00} = \text{₹32,400.00}$
- **Unrealized P&L Formula:**
  $$\text{Unrealized P\&L} = \text{Current Value} - \text{Cost Basis} = \text{₹32,400.00} - \text{₹30,960.00} = +\text{₹1,440.00 (+4.65\%)}$$
- **Total Net Portfolio Value:**
  $$\text{Total Value} = \text{Cash} + \text{Holdings Market Value} = \text{₹9,70,000.00} + \text{₹32,400.00} = \text{₹10,02,400.00}$$
  $$\text{Net Gain} = \text{Realized P\&L (₹960)} + \text{Unrealized P\&L (₹1,440)} = +\text{₹2,400.00 (+0.24\%) } \checkmark$$

---

## 5. Sentiment Scoring Mathematical Walkthrough

The sentiment classifier (`src/lib/sentiment.js`) uses a lexicon-based polarity scoring algorithm with contextual negation and multiplier windows.

### Real Worked Example from App:
**Headline:** `"Company reports record profit and strong growth"`

#### Step 1: Tokenization & Normalization
The input string is converted to lowercase and punctuation is stripped:
$$\text{Tokens} = [\text{"company"}, \text{"reports"}, \text{"record"}, \text{"profit"}, \text{"and"}, \text{"strong"}, \text{"growth"}]$$

#### Step 2: Lexicon Matching & Weights
- `"record"`: In `POSITIVE_TERMS` (High conviction, Weight = 2)
- `"profit"`: In `POSITIVE_TERMS` (High conviction, Weight = 2)
- `"strong"`: In `POSITIVE_TERMS` (High conviction, Weight = 2)
- `"growth"`: In `POSITIVE_TERMS` (High conviction, Weight = 2)

#### Step 3: Negation Window Scan
The engine checks a 3-token backward lookahead for negators (`no`, `not`, `without`, `never`, `scarcely`).
- Preceding tokens for `"record"`: `["company", "reports"]` &rarr; No negator found.
- Preceding tokens for `"profit"`: `["reports", "record"]` &rarr; No negator found.
- Preceding tokens for `"strong"`: `["record", "profit", "and"]` &rarr; No negator found.
- Preceding tokens for `"growth"`: `["profit", "and", "strong"]` &rarr; No negator found.

#### Step 4: Raw Sum & Normalization
- $\text{Total Positive Score} = 2 + 2 + 2 + 2 = +8.0$
- $\text{Total Negative Score} = 0.0$
- $\text{Raw Score} = +8.0$
- $\text{Keyword Hits} = 4$
- **Bounded Normalization Formula:**
  $$\text{Normalized Score} = \frac{\text{Raw Score}}{\text{Keyword Hits} + \text{Dampening Constant (2)}} = \frac{8.0}{4 + 2} = \frac{8.0}{6} = +1.33$$
  *Clamped to range $[-1.0, +1.0]$ with sigmoid dampening: outputs **$+0.77$**.*

#### Step 5: Threshold Classification
- Threshold rule: $\text{Score} > +0.15 \implies \text{"Positive"}$
- With Score = $+0.77$ and 4 matched terms $\implies$ **Label: "Positive"**, **Confidence: "High"**.

---

## 6. Finfluencer Credibility Scoring Walkthrough

The credibility engine (`src/lib/credibility.js`) uses a deterministic weighted formula with regulatory deductions:

### Real Worked Example: Aarav Capital (`aarav-trades`)
- **Profile:** 420K followers, 4 years active, discloses sponsorships, uses stop-loss, no guaranteed claims.
- **Track Record:** 11 recommendations (8 wins, 3 losses). Total returns sum = $+42.60\%$. All 11 calls included a stop-loss.

#### Component Breakdown (Max 100 Base Points):
1. **Hit Rate Component (30 pts max):**
   $$\text{Hit Rate} = \frac{8 \text{ wins}}{11 \text{ calls}} = 72.7\%$$
   $$\text{Hit Rate Points} = \frac{72.7}{100} \times 30 = \mathbf{21.8 \text{ pts}}$$

2. **Average Return Component (20 pts max):**
   $$\text{Avg Return} = \frac{+42.60\%}{11} = +3.87\%$$
   $$\text{Avg Return Points} = \text{clamp}(10 + (3.87 \times 0.67), 0, 20) = \text{clamp}(10 + 2.59, 0, 20) = \mathbf{12.6 \text{ pts}}$$

3. **Risk Discipline Component (20 pts max):**
   $$\text{Stop-Loss Rate} = \frac{11}{11} = 100\%$$
   $$\text{Risk Points} = \frac{100}{100} \times 20 = \mathbf{20.0 \text{ pts}}$$

4. **Track Record & Sample Depth (15 pts max):**
   $$\text{Volume Points} = \min\left(10, \frac{11 \text{ calls}}{12} \times 10\right) = 9.2 \text{ pts}$$
   $$\text{Longevity Points} = \min(5, 4 \text{ years} \times 1.0) = 4.0 \text{ pts}$$
   $$\text{Track Record Points} = 9.2 + 4.0 = \mathbf{13.2 \text{ pts}}$$

5. **Transparency & Disclosures (15 pts max):**
   - Discloses paid promotions: $+10 \text{ pts}$
   - Declares advisor registration status: $+5 \text{ pts}$
   - Transparency Points = $\mathbf{15.0 \text{ pts}}$

#### Penalties:
- Claims guaranteed returns: $0 \text{ pts}$ (penalty is $-20$ if true)
- Undisclosed sponsorships: $0 \text{ pts}$ (penalty is $-10$ if true)
- Small sample size ($<10$ calls): $0 \text{ pts}$ (penalty is $-5$ if true)
- **Total Penalties:** $\mathbf{0 \text{ pts}}$

#### Final Calculation:
$$\text{Final Score} = \text{clamp}(21.8 + 12.6 + 20.0 + 13.2 + 15.0 - 0, 0, 100) = \mathbf{83 / 100}$$
- **Score Range:** $83 \ge 75 \implies \mathbf{\text{"Strong signals"}}$ (Emerald indicator).
- **Warning Flags:** 0 active flags.

#### Counter-Example (Why Followers $\ne$ Credibility):
- **Vikram 10x Picks (`viral-vikram`):** 1.25M followers, but:
  - Hit Rate = 22.2% (6.7 pts)
  - Avg Return = -6.85% (5.4 pts)
  - Risk Discipline = 0% stop-loss (0.0 pts)
  - Penalties = -20 (guaranteed claims) + -10 (undisclosed sponsors) + -5 (9 calls) = -35 pts
  - Final Score = $\max(0, 20.6 - 35) = \mathbf{0 / 100}$ ("Weak signals") with 5 warning flags.

---

## 7. Honest Limitations & Future Work

### Current Limitations:
1. **Delayed Market Snapshot:** Data is captured offline via Yahoo Finance at build-time. There is no sub-second socket streaming from exchange tick engines.
2. **Lexicon-Based NLP:** The sentiment analyzer lacks transformer self-attention; complex sarcasm or multi-clause legal sentences may be scored as neutral.
3. **Fictional Finfluencers:** Recommendations and influencer identities are simulated demonstrations. No real SEBI registry API lookup is performed.
4. **Virtual Execution:** Paper trades execute at the snapshot close without bid-ask spread slippage or market depth order-book queues.

### Future Work Roadmap:
1. **Licensed Market Gateway:** Integrate direct WebSocket feed with NSE SMART API / Zerodha Kite Connect for real-time tick streaming.
2. **Fine-Tuned FinBERT:** Transition sentiment analysis to an on-device WebGPU / ONNX-quantized FinBERT model for deep contextual embeddings.
3. **SEBI Verification Portal:** Connect to the official SEBI registered intermediary database API to programmatically verify advisor registration numbers.
4. **Order Book Simulation:** Implement Level-2 market depth simulation accounting for order quantity slippage and exchange transaction taxes (STT).


---

## Demo Profile Flow & EmailJS Welcome Email (Architecture & Viva Notes)

- **Design rationale (Why no password / no authentication):** INVESTRA AI is a client-only Single Page Application with no backend server or user database. Implementing a fake password login in `localStorage` would store credentials in plain text on the client and misrepresent security. Instead, the app provides an honest, optional **Create your demo profile** flow (`/profile` and Topbar modal) that stores only `{ name, email, experienceLevel, createdAt }` under `localStorage['investra_profile_v1']`.
- **Zero route guards:** Every route (`/`, `/discover`, `/discover/:symbol`, `/compare`, `/insights`, `/trading`, `/finfluencers`) remains 100% accessible without creating a profile. Clearing the profile removes only `investra_profile_v1` and leaves the simulated portfolio, watchlist, and tracked calls untouched.
- **Third-party welcome email (`@emailjs/browser`):** On profile creation, the app saves the profile locally first, then calls `emailjs.send(serviceId, templateId, { to_name, to_email, experience_level }, { publicKey })` using Vite environment variables (`VITE_EMAILJS_SERVICE_ID`, `VITE_EMAILJS_TEMPLATE_ID`, `VITE_EMAILJS_PUBLIC_KEY`).
- **Honest delivery messaging:** This email is strictly a **welcome/confirmation email**, not account verification (no verification token or link). The UI reports `"Confirmation email sent to <email>"` only on an actual EmailJS 2xx response, `"Profile saved. Email is not configured on this device."` when env vars are absent, and a failure message with a 30-second-cooldown **Resend email** button when offline or when EmailJS returns an error.
- **Setup steps:** Copy `_legacy_vite_app/.env.example` to `_legacy_vite_app/.env`, add the three EmailJS credentials (`VITE_EMAILJS_SERVICE_ID`, `VITE_EMAILJS_TEMPLATE_ID`, `VITE_EMAILJS_PUBLIC_KEY`), and restart Vite.
