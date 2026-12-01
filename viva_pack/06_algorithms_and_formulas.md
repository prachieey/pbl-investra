# 06 — Algorithms, Formulas & Key Code Excerpts

Every formula below is taken directly from `_legacy_vite_app/src/lib/` and `backend/src/`, with worked examples using real values from `marketSnapshot.json` (`2026-11-30`) and `finfluencers.js`.

---

## 1. Paper Trading (`portfolioStore.js` & `backend/src/routes/portfolioRoutes.js`)

- **Initial Capital:** `INITIAL_CASH = 1,000,000` (₹10,00,000). Whole positive integers only.
- **BUY Cost:** $\text{cost} = \text{round}_2(\text{qty} \times \text{price})$. Rejected if $\text{cost} > \text{cash}$.
- **Weighted Average Price (on additional BUY):**
  $$\text{newAvg} = \text{round}_2\!\left(\frac{\text{oldQty} \times \text{oldAvg} + \text{cost}}{\text{oldQty} + \text{qty}}\right)$$
- **SELL Proceeds & Realized P&L:** Partial sell keeps `avgPrice` unchanged; full sell removes the holding.
  $$\text{sellTotal} = \text{round}_2(\text{qty} \times \text{price}), \quad \text{realizedPnl} = \text{round}_2(\text{sellTotal} - \text{qty} \times \text{avgPrice})$$
- **Unrealized P&L & Portfolio Value (`computePortfolioMetrics`):**
  $$\text{holdingsValue} = \sum (\text{qty}_i \times \text{currentPrice}_i), \quad \text{totalPortfolioValue} = \text{cash} + \text{holdingsValue}$$
  $$\text{unrealizedPnL} = \text{holdingsValue} - \text{investedAmount}, \quad \text{unrealizedPnL\%} = \frac{\text{unrealizedPnL}}{\text{investedAmount}} \times 100$$
- **Day Change:** $\text{dayChange} = \sum \text{qty}_i \times (\text{currentPrice}_i - \text{prevClose}_i)$, $\text{dayChange\%} = \frac{\text{dayChange}}{\text{totalPortfolioValue} - \text{dayChange}} \times 100$.
- **Server Price Guard (`portfolioRoutes.js`):** Accepts client live price only if $|\text{clientPrice} - \text{refPrice}| / \text{refPrice} \le 0.15$; otherwise uses snapshot `refPrice`.

**Worked Example (RELIANCE, snapshot price ₹1,386.00, prevClose ₹1,382.60):**
1. Buy 10 shares at ₹1,300 → `cost = ₹13,000`, `cash = ₹9,87,000`, `avgPrice = ₹1,300.00`.
2. Buy 10 more at ₹1,386 → `cost = ₹13,860`, `newAvg = (10×1300 + 13860) / 20 = ₹1,343.00`, `cash = ₹9,73,140`.
3. Holdings value = `20 × 1386 = ₹27,720`; `investedAmount = 20 × 1343 = ₹26,860`; `unrealizedPnL = +₹860 (+3.20%)`; `totalPortfolioValue = ₹10,00,860`; `dayChange = 20 × (1386 - 1382.60) = +₹68.00`.
4. Sell 5 shares at ₹1,386 → `sellTotal = ₹6,930`, `costBasis = 5 × 1343 = ₹6,715`, `realizedPnl = +₹215.00`, remaining `qty = 15`, `avgPrice = ₹1,343.00`.

### Key Excerpt — `portfolioStore.js` (lines 175–193)
```js
if (existingIndex >= 0) {
  const existing = updatedHoldings[existingIndex];
  const totalQty = existing.qty + qty;
  const totalCost = existing.qty * existing.avgPrice + cost;
  const newAvg = Math.round((totalCost / totalQty) * 100) / 100;
  updatedHoldings[existingIndex] = { symbol: stock.symbol, qty: totalQty, avgPrice: newAvg };
} else {
  updatedHoldings.push({ symbol: stock.symbol, qty, avgPrice: stock.price });
}
const newCash = Math.round((current.cash - cost) * 100) / 100;
```

---

## 2. Rule-Based Sentiment Scoring (`sentiment.js`)

- **Lexicon Size:** `POSITIVE_TERMS` = 106 (24 weight-2, 82 weight-1); `NEGATIVE_TERMS` = 125 (33 weight-2, 92 weight-1); `NEGATORS` = 8 (`no`, `not`, `never`, `without`, `neither`, `nor`, `hardly`, `scarcely`) + `TWO_WORD_NEGATORS` = 4 (`fails to`, `failed to`, `failing to`, `no longer`); `INTENSIFIERS` = 9 (`sharply`, `massive`, `heavily`, `steeply`, `significantly`, `substantially`, `dramatically`, `historic`, `historically`).
- **Per-Term Contribution:** Look back up to 3 words for single-word negators (or 2-word negators at positions `-2..-1` / `-3..-2`) to flip polarity; look back up to 2 words for an intensifier (`multiplier = 1.5`, else `1.0`):
  $$\text{contribution} = \text{finalPolarity} \times \text{weight} \times \text{multiplier}$$
- **Normalized Score:**
  $$\text{score} = \text{clamp}\!\left(\text{round}_2\!\left(\frac{\text{netScore}}{\max(|\text{netScore}|, \text{matchCount}) + 1.5}\right), -1, 1\right)$$
- **Thresholds:** `score > 0.15` → `Positive`; `score < -0.15` → `Negative`; otherwise `Neutral`.
- **Confidence Label:** `High` if `matchCount >= 3` or (`matchCount >= 2 && |score| >= 0.35`); `Medium` if `matchCount >= 1 && |score| >= 0.25`; else `Low`.
- **Market Mood (`marketMood`):** Simple mean of all 40 headline scores (`overallScore = +0.21` → `Positive`: 24 positive, 5 neutral, 11 negative).

**Worked Example (`news-2`):** *"INFY beats quarterly revenue forecasts with stellar cloud bookings growth"*
- Matched: `beats` (+2), `stellar` (+2), `growth` (+1) → `netScore = +5`, `matchCount = 3`.
- `scaleDenominator = max(5, 3) + 1.5 = 6.5` → `score = round2(5 / 6.5) = +0.77` → **Positive**, **High** confidence.

### Key Excerpt — `sentiment.js` (lines 399–438)
```js
const multiplier = hasIntensifier ? 1.5 : 1.0;
const finalPolarity = isNegated ? -basePolarity : basePolarity;
netScore += finalPolarity * weight * multiplier;
// ...after loop:
const scaleDenominator = Math.max(Math.abs(netScore), matchedTerms.length) + 1.5;
const rawScore = netScore / scaleDenominator;
const clampedScore = Math.max(-1, Math.min(1, Math.round(rawScore * 100) / 100));
let label = 'Neutral';
if (clampedScore > 0.15) label = 'Positive';
else if (clampedScore < -0.15) label = 'Negative';
```

---

## 3. Compare Metrics (`stockUtils.js` & `Compare.jsx`)

- **Period Return (`calculatePeriodChange`):** $\frac{\text{endPrice} - \text{startPrice}}{\text{startPrice}} \times 100$ over last 7 (`1W`), 30 (`1M`), or 90 (`3M`) daily closes.
- **Rebased Series (`generateRebasedSeries`):** $\text{rebased}_t = \text{round}_2\!\left(\frac{p_t}{p_0} \times 100\right)$ (base = 100 at $t_0$).
- **Annualized Volatility (`calculateVolatility`):** Sample standard deviation of daily returns $r_i = (p_i - p_{i-1})/p_{i-1}$ using $N - 1$ denominator, scaled by $\sqrt{252}$:
  $$\sigma_{\text{annual}}\% = \text{round}_1\!\left(\sqrt{\frac{1}{N-1}\sum (r_i - \bar{r})^2} \times \sqrt{252} \times 100\right)$$
- **52-Week Position (`get52WeekPosition`):** $\text{clamp}\!\left(\text{round}_1\!\left(\frac{\text{price} - \text{low52}}{\text{high52} - \text{low52}} \times 100\right), 0, 100\right)$.
- **Distance from 52W High (`getDistanceFromHigh`):** $\max\!\left(0, \text{round}_2\!\left(\frac{\text{high52} - \text{price}}{\text{high52}} \times 100\right)\right)$.
- **"Best" Winner Rules (`Compare.jsx`):** Higher is better for Day Change %, 1M Return %, 3M Return %, Market Cap, Sample Sentiment. Lower is better for Annualized Volatility, P/E Ratio, Distance from 52W High %.

**Worked Example (RELIANCE from `marketSnapshot.json`):**
- 1M Return (30 bars): `startPrice = 1215`, `endPrice = 1386` → `(1386 - 1215) / 1215 × 100 = +14.07%`.
- 52W Position: `price = 1386`, `low52 = 1152.2`, `high52 = 1611.8` → `(1386 - 1152.2) / (1611.8 - 1152.2) × 100 = 50.9%`.
- Distance from 52W High: `(1611.8 - 1386) / 1611.8 × 100 = 14.01%`.
- Annualized Volatility (89 daily returns): `dailyStdDev = 0.017546` → `0.017546 × √252 × 100 = 27.9%`.

---

## 4. Quick Take Rules (`quickTake.js`)

Produces 4 deterministic bullets per stock:
1. **30-Day Trajectory:** `>= 4.0%` Strong; `>= 0%` Constructive; `>= -4.0%` Mild consolidation; `< -4.0%` Notable pullback.
2. **52W High Proximity:** `<= 5.0%` within peak; `<= 15.0%` upper-quartile channel; `> 15.0%` deeper discount.
3. **Volatility:** `< 15.0%` Low; `<= 24.0%` Moderate; `> 24.0%` Dynamic.
4. **P/E Ratio:** `< 16.0` Attractive; `<= 35.0` Balanced; `> 35.0` Premium growth (or unlisted if null).

**Worked Example (RELIANCE):** 30D `+14.07%` (Strong), 52W dist `14.0%` (upper-quartile), Volatility `27.9%` (Dynamic), P/E `22.84x` (Balanced).

---

## 5. Call Evaluator (`callEvaluator.js`)

- **Validation:** BUY requires `target > entry` and `stopLoss < entry`; SELL requires `target < entry` and `stopLoss > entry`.
- **Boundary Check:** If `callDate` is outside `[firstDate, lastDate]` of `stock.history`, returns `Not evaluable`.
- **Chronological Loop:** Starts at `startIndex + 1` (first trading day strictly after the entry trading day). Uses daily `close` only:
  - BUY: `close >= target` → `Target hit`; `close <= stopLoss` → `Stop-loss hit`.
  - SELL: `close <= target` → `Target hit`; `close >= stopLoss` → `Stop-loss hit`.
  - **Ambiguity Rule:** Because `evaluateCall` checks a single daily `close` value and `target` and `stopLoss` are on opposite sides of `entry`, both cannot trigger on the same day's close (unlike intraday OHLC high/low backtesting). If neither hits by the latest close, status is `Open`.
- **Return %:** BUY: `((exit - entry) / entry) × 100`; SELL: `((entry - exit) / entry) × 100`.
- **Aggregate Stats (`calculateCallStats`):** `hitRate = (targetHits / closedCalls) × 100`, shown only when `closedCalls >= 5`.

**Worked Example (RELIANCE BUY on `2026-07-21`):** Entry ₹1,303.70, Target ₹1,400, Stop-loss ₹1,250. Scanning daily closes chronologically, RELIANCE closes at ₹1,235.30 on `2026-09-15` (day 39, `<= 1250`) → **Stop-loss hit**, `returnPercent = (1235.3 - 1303.7) / 1303.7 × 100 = -5.25%`.

### Key Excerpt — `callEvaluator.js` (lines 154–179)
```js
for (let i = startIndex + 1; i < history.length; i++) {
  const { close } = history[i];
  const dayDate = history[i].isoDate || history[i].date;
  const daysHeld = i - startIndex;
  if (isBuy) {
    if (close >= target) {
      return { status: 'Target hit', isClosed: true, isEvaluable: true, exitPrice: close,
        exitDate: dayDate, holdingDays: daysHeld,
        returnPercent: Number((((close - entry) / entry) * 100).toFixed(2)) };
    }
    if (close <= stopLoss) {
      return { status: 'Stop-loss hit', isClosed: true, isEvaluable: true, exitPrice: close,
        exitDate: dayDate, holdingDays: daysHeld,
        returnPercent: Number((((close - entry) / entry) * 100).toFixed(2)) };
    }
  }
}
```

---

## 6. Credibility Score — Fictional Methodology Demo (`credibility.js`)

- **5 Base Components (100 pts max):**
  1. Hit Rate (30 pts): `(hitRate / 100) × 30`
  2. Avg Return (20 pts): `clamp(10 + avgReturn × 0.67, 0, 20)`
  3. Risk Discipline (20 pts): `(callsWithStopLoss / totalCalls) × 20`
  4. Track Record (15 pts): `min(10, (totalCalls / 12) × 10) + min(5, yearsActive × 1.0)`
  5. Transparency (15 pts): `disclosesPaidPromotions ? 10 : 0` + `registeredAdvisorClaim ? 5 : 0` *(Note: bug — `'No registration claimed'` is a truthy string, so all 8 profiles receive 5 pts; see `10_problems_found.md`.)*
- **Penalties:** Claims guaranteed returns `-20`; Undisclosed paid promotions `-10`; Small sample (`< 10` calls) `-5`.
- **Final Score & Labels:** Clamped to `[0, 100]`. `>= 75`: `Strong signals`; `50–74`: `Mixed signals`; `< 50`: `Weak signals`.

**Worked Example (`aarav-trades` — 11 calls, 8 wins, 72.7% hit rate, +3.87% avg return, 100% stop-loss, 4 yrs active, discloses promos):**
- Hit Rate: `0.727 × 30 = 21.8` | Avg Return: `10 + 3.87 × 0.67 = 12.6` | Risk Discipline: `20.0` | Track Record: `(11/12)×10 + 4 = 13.2` | Transparency: `10 + 5 = 15.0` → Base `82.6`, Penalties `0` → **Final Score: 83 (`Strong signals`)**.

---

## 7. Market Fetch Script Excerpt (`scripts/fetchMarketData.mjs`, lines 127–157)
```js
chartRes = await fetchWithRetry(
  () => yf.chart(activeTicker, { period1: startDate, period2: today, interval: '1d' }),
  `Chart for ${symbol} (${activeTicker})`
);
const validQuotes = (chartRes?.quotes || []).filter(
  (q) => q && typeof q.close === 'number' && Number.isFinite(q.close) && q.close > 0
);
const history = validQuotes.slice(-90).map((q) => ({
  date: (q.date instanceof Date ? q.date : new Date(q.date)).toISOString().slice(0, 10),
  close: Math.round(q.close * 100) / 100,
  open: Math.round((q.open || q.close) * 100) / 100,
  high: Math.round((q.high || q.close) * 100) / 100,
  low: Math.round((q.low || q.close) * 100) / 100,
}));
```
