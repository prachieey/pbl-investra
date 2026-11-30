# INVESTRA AI — Market Data Sources & Provenance Documentation

**Platform:** INVESTRA AI — AI-Powered Investment Intelligence Platform  
**Target Market:** National Stock Exchange of India (NSE)  
**Document Version:** 1.0.0 (Build Snapshot Release)  

---

## 1. Overview & Architectural Principle

INVESTRA AI utilizes an **offline build-time data snapshot architecture**. 

Unlike conventional financial apps that perform runtime browser HTTP requests to financial APIs, INVESTRA AI isolates all financial data gathering to Node.js scripts executed prior to application deployment or build:
- **No Runtime Financial API Calls**: Browsers are not subjected to CORS restrictions, cookie blocks, or rate limits from public financial endpoints.
- **Zero API Keys & Zero Paid Subscriptions**: Eliminates dependency on paid proprietary data vendors (Bloomberg, Refinitiv) or credentialed APIs.
- **Deterministic Reliability**: The client web application operates deterministically across all environments without network latency or intermittent third-party outages.

---

## 2. Source & Provider Details

- **Primary Source**: Yahoo Finance via the community open-source package [`yahoo-finance2`](https://github.com/gadicc/yahoo-finance2) (v4).
- **Exchange Coverage**: National Stock Exchange of India (NSE) via `.NS` and BSE via `.BO` tickers.
- **Dataset Nature**: **Delayed or end-of-day snapshot**.
- **Important Disclaimer**: Nowhere is this dataset presented as live or real-time streaming data. It represents historical closes and delayed trading session snapshots.

---

## 3. Data Ingestion Method

All market metrics are fetched via:
```bash
npm run fetch-data
```
This runs [`scripts/fetchMarketData.mjs`](./scripts/fetchMarketData.mjs), which performs:
1. **Polite Sequential Ingestion**:
   - Fetches each equity quote and historical chart sequentially with 250–350ms delays between calls to avoid server congestion.
   - Includes automatic 1-stage retry logic upon transient network drops.
2. **Quote Metrics Extracted**:
   - `regularMarketPrice` (Latest session closing or delayed price)
   - `regularMarketPreviousClose` (Prior session baseline reference)
   - `regularMarketChange` and `regularMarketChangePercent`
   - `marketCap` (Total equity capitalization, stored as raw numeric INR and formatted into Indian Lakh Crores)
   - `trailingPE` (Trailing twelve-month Price-to-Earnings ratio; stored as `null` if unavailable)
   - `fiftyTwoWeekHigh` and `fiftyTwoWeekLow` (52-week price extremes)
   - `regularMarketDayHigh` and `regularMarketDayLow` (Session trading range)
   - `regularMarketTime` (Exchange trading timestamp in UTC / ISO)
   - `marketState` (e.g. `CLOSED`, `REGULAR`)
3. **Historical Chart Ingestion**:
   - Fetches ~150 calendar days to extract exactly 90 trading days of daily OHLC closing prices (`date`, `open`, `high`, `low`, `close`).
4. **Market Benchmark Indices**:
   - `^NSEI` (NIFTY 50)
   - `^BSESN` (BSE SENSEX)
   - `^NSEBANK` (BANK NIFTY)
   - `^CNXIT` (NIFTY IT)
5. **Persistence**:
   - Writes structured JSON to [`src/data/marketSnapshot.json`](./src/data/marketSnapshot.json).

---

## 4. Unofficial Library Notice & Legal Disclaimers

> [!WARNING]
> **Unofficial Community Library**: `yahoo-finance2` is an unofficial community project and is neither affiliated with, maintained by, nor endorsed by Yahoo Inc. Yahoo does not provide an official public API for developers.

- **No Availability Guarantee**: Service endpoints, response shapes, and data availability may change or be throttled by Yahoo at any time without advance notice.
- **Personal & Educational Use Only**: This software and its data snapshots are constructed strictly for academic demonstration, college project evaluation, and personal educational research. It is **NOT financial advice**, nor is it licensed for production investment execution or commercial financial advisory.
- **Simulated Trading Notice**: The Paper Trading Sandbox executes simulated orders using virtual cash (₹10,00,000) at fixed snapshot prices. No real money, orders, or broker connections exist.

---

## 5. Known Limitations & Corporate Action Adaptations

1. **Tata Motors Demerger (`TATAMOTORS`)**:
   - During corporate restructuring on the NSE, `TATAMOTORS.NS` was succeeded by `TMCV.NS` (Tata Motors Ltd — Commercial Vehicles) and `TMPV.NS` (Tata Motors Passenger Vehicles Ltd).
   - In `scripts/fetchMarketData.mjs`, `TATAMOTORS` is mapped to active NSE ticker `TMCV.NS`, preserving application links (`/discover/TATAMOTORS`) while pulling live market snapshot data.
2. **Missing Multiples (Null Values)**:
   - Certain financial institutions or restructured corporations may report `null` for trailing P/E or market cap.
   - The application strictly displays `"N/A"` in the UI and excludes nulls from sorting ("Lowest P/E") and comparison matrix ("Best") calculations.
3. **Fictional News Headlines**:
   - The news headlines displayed on the AI Insights and Stock Detail pages are **sample / fictional demo headlines** created for keyword sentiment scoring demonstrations. They do not represent real news reports from real media wires.

---

## 6. How to Refresh the Market Snapshot

To refresh all 16 stock prices, 4 market indices, and 90-day chart histories:

1. Open your terminal in the project root:
   ```bash
   npm run fetch-data
   ```
2. Verify that all 16 stocks and 4 indices print `✅ OK` in the summary table.
3. Re-launch or reload the Vite development server:
   ```bash
   npm run dev
   ```
4. Verify the new timestamp in the Topbar info popup (`Source: Yahoo Finance • As of <date> IST`).
