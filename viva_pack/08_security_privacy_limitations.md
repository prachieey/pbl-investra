# 08 — Security, Privacy, Limitations & Future Scope

## What Is Stored Where

| Data | Where Stored | Security / Isolation Details |
|---|---|---|
| **User Account** (`name`, `email`, `experienceLevel`, `passwordHash`, verification status) | MongoDB `User` collection (authenticated mode) | Passwords hashed with `bcryptjs` (12 salt rounds). `passwordHash` and verification token hashes have `select: false` and are stripped in `toJSON()` / `toPublicJSON()`. |
| **Session Token** | HTTP-only cookie `investra_token` | 7-day JWT (`HS256`, `issuer: 'investra-api'`, `audience: 'investra-web'`), `httpOnly: true`, `sameSite: 'lax'`, `secure: true` in production. Never stored in `localStorage`. |
| **Email Verification Token** | MongoDB (`User.emailVerificationTokenHash`) | Raw 32-byte random token is emailed once; only its SHA-256 hash is stored in MongoDB with a 24-hour TTL and cleared on use. |
| **Authenticated Workspace** (portfolio, watchlist, compare symbols, trade journal, finfluencer profiles/calls) | MongoDB `UserWorkspace` collection | Scoped strictly by `req.userId` from verified JWT (`requireAuth` middleware). |
| **Demo Mode Sandbox** | Browser `localStorage` (`investra_demo_workspace_v2`, `investra_demo_mode_active_v2`) | Completely isolated from authenticated MongoDB accounts; legacy v1 keys are purged on boot. |
| **UI Notice Flag** | Browser `localStorage` (`investra_notice_v2_dismissed`) | Non-sensitive boolean string `"true"`. |

## What Is NOT Stored
- **Plaintext passwords:** Never stored anywhere; only bcrypt hashes in MongoDB.
- **JWTs or secrets in `localStorage`:** Never written to `localStorage` or `sessionStorage`.
- **Financial/KYC/payment data:** No PAN, Aadhaar, demat account, bank details, or payment cards exist anywhere in the app.
- **EmailJS credentials or logs:** `@emailjs/browser` is not present.

## What Third-Party Services Receive
1. **MongoDB Atlas (if `MONGODB_URI` is configured):** Receives user account fields (`name`, `email`, `passwordHash`, `experienceLevel`) and virtual workspace data.
2. **SMTP Provider or Resend API (if configured in `backend/.env`):** Receives recipient `email`, `name`, and the one-time verification URL. *(EmailJS is no longer used.)*
3. **Yahoo Finance (`yahoo-finance2`):** Receives only NSE ticker symbols (e.g., `RELIANCE.NS`, `^NSEI`) from server-side scripts/functions — **zero user personal data** is sent to Yahoo Finance.

## Security Controls Implemented
- Security headers in `backend/src/server.js`: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `x-powered-by` disabled.
- Strict CORS allowlist (`allowedOrigins` with `credentials: true`) and 512 KB JSON body limit.
- Per-IP auth rate limiter (`rateLimitAuth`: max 30 attempts per 15-minute window) and 30-second cooldown on resending verification emails.
- Server-side price validation band (±15% of snapshot price) on `POST /api/portfolio/buy` and `/sell` to prevent arbitrary client price spoofing.
- HTML escaping (`escapeHtml`) for user names in email templates.

## Known Limitations & Honest Disclaimers
- **Educational prototype only:** Not SEBI-registered; nothing in the app is financial advice.
- **No real money or brokerage:** Paper trading is 100% virtual (₹10,00,000) with zero brokerage, STT, taxes, slippage, limit orders, or short selling.
- **Small stock universe:** Fixed to 16 NSE large-cap equities and 4 indices.
- **Unofficial market data:** Yahoo Finance (`yahoo-finance2`) can be delayed, rate-limited, or break on corporate actions (as happened with Tata Motors → `TMCV.NS`).
- **No real ML / AI model:** Sentiment analysis, Quick Take, Compare Insights, Claim Analyzer, and Credibility Demo are all deterministic rule-based heuristics.
- **Fictional news & demo finfluencers:** The 40 headlines (`news.js`) and 8 methodology finfluencers (`finfluencers.js`) are synthetic.
- **No password-reset flow:** Users can change passwords while signed in (`/profile`), but there is no "Forgot Password" email recovery flow yet.
- **Serverless rate-limit reset:** `rateLimitAuth` uses an in-memory `Map`, which resets across Vercel serverless cold starts.

## Future Scope (For Production / Next Phase)
1. **Real-time licensed NSE/BSE data feed** (WebSockets + intraday OHLCV candlesticks) instead of unofficial Yahoo Finance polling.
2. **Live financial news ingestion + trained FinBERT / LLM sentiment pipeline** with citation links.
3. **Forgot-password recovery, mandatory email verification gating, and Redis-backed rate limiting.**
4. **Expanded paper trading:** Limit/stop-loss orders, realistic brokerage/STT fee simulation, and historical intraday backtesting.
5. **Automated SEBI RA/IA registry lookup** for the Finfluencer Profiles directory (if an official API becomes available).
