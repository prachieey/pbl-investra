/**
 * Deterministic Finfluencer Claim Analyzer (`backend/src/services/claimAnalyzer.js`)
 *
 * Purpose:
 *   Rule-based (no paid LLM required) scanner that inspects a pasted social media
 *   stock tip / finfluencer claim and produces:
 *   1. Extracted structured fields (stock symbol, BUY/SELL/HOLD action, entry/target/SL prices, timeframe)
 *   2. Hype & red-flag detection (guaranteed returns, urgency words, missing stop-loss or SEBI disclosure)
 *   3. Historical market check against `marketSnapshot.json` (checks target vs 52-week high & backtests call date)
 *   4. A 0–100 Transparency Score and High / Medium / Low risk level
 */

import { getAllStocks, getStockBySymbol, loadMarketSnapshot } from './marketData.js';

const HIGH_SEVERITY_HYPE = [
  'guaranteed',
  '100% sure',
  '100% accuracy',
  'risk free',
  'risk-free',
  'zero risk',
  'no risk',
  'sure shot',
  'sureshot',
  "can't lose",
  'cannot lose',
  'insider',
  'secret tip',
  'operator news',
  'jackpot',
  'double your money',
  'free money',
  'assured return',
  'fixed return',
];

const MEDIUM_SEVERITY_HYPE = [
  'multibagger',
  'multi-bagger',
  'rocket',
  'to the moon',
  'buy now',
  "don't miss",
  'do not miss',
  'last chance',
  'urgent',
  'explosive',
  'massive breakout',
  'easy money',
  'life changing',
  'bumper',
  'crazy upside',
  'skyrocket',
  'blindly buy',
  'all in',
];

const DISCLOSURE_PATTERNS = [
  /\bsebi\b/i,
  /\bnot financial advice\b/i,
  /\bnfa\b/i,
  /\bdisclaimer\b/i,
  /\bmarket risk/i,
  /\bsubject to risk/i,
  /\bconsult (?:your |a )?(?:financial |registered )?advisor/i,
  /\beducational purpose/i,
  /\bfor education/i,
  /\bdo your own research\b/i,
  /\bdyor\b/i,
  /\brisk management\b/i,
];

const COMPANY_ALIASES = {
  RELIANCE: ['reliance', 'ril', 'reliance industries'],
  TCS: ['tcs', 'tata consultancy', 'tata consultancy services'],
  HDFCBANK: ['hdfcbank', 'hdfc bank', 'hdfc'],
  INFY: ['infy', 'infosys'],
  ICICIBANK: ['icicibank', 'icici bank', 'icici'],
  SBIN: ['sbin', 'sbi', 'state bank', 'state bank of india'],
  BHARTIARTL: ['bhartiartl', 'airtel', 'bharti airtel'],
  ITC: ['itc'],
  LT: ['l&t', 'larsen', 'larsen & toubro', 'larsen and toubro'],
  KOTAKBANK: ['kotakbank', 'kotak bank', 'kotak mahindra'],
  AXISBANK: ['axisbank', 'axis bank'],
  BAJFINANCE: ['bajfinance', 'bajaj finance'],
  HINDUNILVR: ['hindunilvr', 'hul', 'hindustan unilever'],
  SUNPHARMA: ['sunpharma', 'sun pharma', 'sun pharmaceutical'],
  MARUTI: ['maruti', 'maruti suzuki'],
  TATAMOTORS: ['tatamotors', 'tata motors', 'tmcv'],
  WIPRO: ['wipro'],
  HCLTECH: ['hcltech', 'hcl tech', 'hcl technologies'],
  ASIANPAINT: ['asianpaint', 'asian paints'],
  TITAN: ['titan'],
};

function round2(val) {
  return Math.round(Number(val) * 100) / 100;
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseNumberStr(raw) {
  if (!raw) return null;
  const cleaned = String(raw).replace(/,/g, '').trim();
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? round2(num) : null;
}

/**
 * Extracts matched NSE symbols from freeform claim text using the marketSnapshot universe
 * plus company aliases and optional explicit symbol input.
 */
function extractSymbols(text, explicitSymbol = '') {
  const found = [];
  const addUnique = (sym) => {
    const upper = sym.trim().toUpperCase();
    if (upper && !found.includes(upper)) found.push(upper);
  };

  if (explicitSymbol && typeof explicitSymbol === 'string' && explicitSymbol.trim()) {
    addUnique(explicitSymbol);
  }

  const allStocks = getAllStocks();
  const lower = text.toLowerCase();

  // 1. Match exact stock symbols from snapshot
  for (const stock of allStocks) {
    const sym = stock.symbol;
    const regex = new RegExp(`(?:^|[^A-Za-z0-9])${escapeRegex(sym)}(?:$|[^A-Za-z0-9])`, 'i');
    if (regex.test(text)) {
      addUnique(sym);
    }
  }

  // 2. Match known company name aliases
  for (const [symbol, aliases] of Object.entries(COMPANY_ALIASES)) {
    for (const alias of aliases) {
      const regex = new RegExp(`(?:^|[^a-z0-9])${escapeRegex(alias)}(?:$|[^a-z0-9])`, 'i');
      if (regex.test(lower)) {
        addUnique(symbol);
        break;
      }
    }
  }

  // 3. Match $SYMBOL or #SYMBOL tags
  const tagMatches = text.matchAll(/[$#]([A-Z]{2,12})\b/g);
  for (const m of tagMatches) {
    const candidate = m[1].toUpperCase();
    if (!['NSE', 'BSE', 'NIFTY', 'SENSEX', 'SEBI', 'BUY', 'SELL', 'IPO', 'STOCKS'].includes(candidate)) {
      addUnique(candidate);
    }
  }

  return found;
}

function extractAction(text) {
  const lower = text.toLowerCase();
  const buyScore =
    (lower.match(/\b(buy|accumulate|long|bullish|enter|pick|strong buy|add)\b/g) || []).length;
  const sellScore =
    (lower.match(/\b(sell|short|bearish|exit|avoid|book profit|dump)\b/g) || []).length;
  const holdScore = (lower.match(/\b(hold|wait|neutral)\b/g) || []).length;

  if (buyScore > sellScore && buyScore > 0) return 'BUY';
  if (sellScore > buyScore && sellScore > 0) return 'SELL';
  if (holdScore > 0) return 'HOLD';
  return 'UNSPECIFIED';
}

function extractPrices(text) {
  const entryMatch = text.match(
    /(?:entry|buy(?:\s+at|\s+around|\s+near)?|cmp|current(?:\s+price)?|at)\s*[:=@]?\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)/i
  );
  const targetMatch = text.match(
    /(?:target|tgt|tp|price\s*target|go\s+to|reach|hit)\s*[:=@]?\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)/i
  );
  const stopLossMatch = text.match(
    /(?:stop\s*-?\s*loss|stoploss|\bsl\b)\s*[:=@]?\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)/i
  );

  return {
    entryPrice: parseNumberStr(entryMatch?.[1]),
    targetPrice: parseNumberStr(targetMatch?.[1]),
    stopLossPrice: parseNumberStr(stopLossMatch?.[1]),
  };
}

function extractClaimedReturn(text) {
  const pctMatch = text.match(/(\d{1,4}(?:\.\d+)?)\s*%\s*(?:return|returns|gain|upside|profit|move|jump)?/i);
  if (pctMatch) {
    const val = Number(pctMatch[1]);
    if (Number.isFinite(val) && val > 0 && val <= 10000) {
      return { percent: round2(val), raw: pctMatch[0].trim() };
    }
  }

  const multMatch = text.match(/\b(\d{1,2})\s*x\b/i);
  if (multMatch) {
    const mult = Number(multMatch[1]);
    if (mult >= 2 && mult <= 50) {
      return { percent: (mult - 1) * 100, raw: `${mult}x` };
    }
  }

  if (/\bdouble(?:\s+your\s+money)?\b/i.test(text)) {
    return { percent: 100, raw: 'double (100%)' };
  }
  if (/\btriple\b/i.test(text)) {
    return { percent: 200, raw: 'triple (200%)' };
  }

  return null;
}

function extractTimeframe(text) {
  const match = text.match(
    /\b(?:in|within|next|over)?\s*(\d{1,2}\s*(?:day|days|week|weeks|month|months|year|years)|intraday|short[- ]term|medium[- ]term|long[- ]term|this week|next week|this month)\b/i
  );
  if (!match) return { label: null, isShortTerm: false };

  const label = match[1].trim();
  const isShortTerm =
    /intraday|day|days|week|weeks|1\s*month|short[- ]term/i.test(label);
  return { label, isShortTerm };
}

function extractDateFromText(text, explicitDate) {
  if (explicitDate && /^\d{4}-\d{2}-\d{2}$/.test(String(explicitDate).trim())) {
    return String(explicitDate).trim();
  }
  const isoMatch = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  return isoMatch ? isoMatch[1] : null;
}

/**
 * Evaluates extracted claim details against historical daily OHLC data from marketSnapshot.json.
 */
function evaluateAgainstMarketData(symbol, details, callDate) {
  if (!symbol) {
    return {
      available: false,
      reason: 'No stock symbol was detected in the claim text.',
    };
  }

  const stock = getStockBySymbol(symbol);
  if (!stock) {
    return {
      available: false,
      symbol,
      reason: `"${symbol}" is not in the current 16-stock NSE historical market snapshot.`,
    };
  }

  const snapshot = loadMarketSnapshot();
  const history = Array.isArray(stock.history) ? stock.history : [];
  const currentPrice = typeof stock.price === 'number' ? round2(stock.price) : null;
  const referenceEntry = details.entryPrice || currentPrice;

  const impliedUpsidePercent =
    details.targetPrice && referenceEntry
      ? round2(((details.targetPrice - referenceEntry) / referenceEntry) * 100)
      : null;

  const targetVs52WeekHighPercent =
    details.targetPrice && stock.high52
      ? round2(((details.targetPrice - stock.high52) / stock.high52) * 100)
      : null;

  let historicalCheck = null;
  if (history.length > 0) {
    const firstDate = history[0].date;
    const lastDate = history[history.length - 1].date;

    if (callDate) {
      if (callDate < firstDate || callDate > lastDate) {
        historicalCheck = {
          evaluable: false,
          callDate,
          availableRange: { from: firstDate, to: lastDate },
          reason: `Call date ${callDate} is outside the available historical snapshot window (${firstDate} to ${lastDate}).`,
        };
      } else {
        const startIdx = history.findIndex((bar) => bar.date >= callDate);
        if (startIdx >= 0) {
          const entryBar = history[startIdx];
          const subsequent = history.slice(startIdx);
          const actualEntryPrice = details.entryPrice || round2(entryBar.close);
          const latestBar = subsequent[subsequent.length - 1];
          const maxHigh = round2(Math.max(...subsequent.map((b) => b.high ?? b.close)));
          const minLow = round2(Math.min(...subsequent.map((b) => b.low ?? b.close)));
          const latestClose = round2(latestBar.close);

          const rawReturn =
            details.action === 'SELL'
              ? ((actualEntryPrice - latestClose) / actualEntryPrice) * 100
              : ((latestClose - actualEntryPrice) / actualEntryPrice) * 100;

          let outcome = 'Price Context Only';
          let exitDate = null;
          let exitPrice = null;

          if (details.targetPrice || details.stopLossPrice) {
            outcome = 'Still Open';
            for (let i = 1; i < subsequent.length; i += 1) {
              const bar = subsequent[i];
              const close = bar.close;
              if (details.action === 'SELL') {
                if (details.stopLossPrice && close >= details.stopLossPrice) {
                  outcome = 'Stop-Loss Hit';
                  exitDate = bar.date;
                  exitPrice = round2(close);
                  break;
                }
                if (details.targetPrice && close <= details.targetPrice) {
                  outcome = 'Target Hit';
                  exitDate = bar.date;
                  exitPrice = round2(close);
                  break;
                }
              } else {
                if (details.stopLossPrice && close <= details.stopLossPrice) {
                  outcome = 'Stop-Loss Hit';
                  exitDate = bar.date;
                  exitPrice = round2(close);
                  break;
                }
                if (details.targetPrice && close >= details.targetPrice) {
                  outcome = 'Target Hit';
                  exitDate = bar.date;
                  exitPrice = round2(close);
                  break;
                }
              }
            }
          }

          historicalCheck = {
            evaluable: true,
            callDate,
            matchedTradingDate: entryBar.date,
            priceOnCallDate: round2(entryBar.close),
            latestDate: latestBar.date,
            latestClose,
            actualReturnPercent: round2(rawReturn),
            maxHighSinceCall: maxHigh,
            minLowSinceCall: minLow,
            outcome,
            exitDate,
            exitPrice,
          };
        }
      }
    } else {
      historicalCheck = {
        evaluable: false,
        availableRange: { from: firstDate, to: lastDate },
        reason: 'Provide a call date (YYYY-MM-DD) to backtest this claim against daily closing prices.',
      };
    }
  }

  return {
    available: true,
    symbol: stock.symbol,
    name: stock.name,
    sector: stock.sector,
    currentPrice,
    prevClose: stock.prevClose,
    high52: stock.high52,
    low52: stock.low52,
    pe: stock.pe,
    snapshotSource: snapshot?.meta?.source || 'Market snapshot',
    snapshotFetchedAt: snapshot?.meta?.fetchedAt || null,
    impliedUpsidePercent,
    targetVs52WeekHighPercent,
    historicalCheck,
  };
}

/**
 * Deterministic rule-based Finfluencer Claim Analyzer.
 * No paid AI API required.
 */
export function analyzeFinfluencerClaim({ text = '', symbol = '', callDate = '' } = {}) {
  const rawText = String(text || '').trim();
  const lower = rawText.toLowerCase();

  const symbols = extractSymbols(rawText, symbol);
  const primarySymbol = symbols[0] || null;
  const action = extractAction(rawText);
  const prices = extractPrices(rawText);
  const claimedReturn = extractClaimedReturn(rawText);
  const timeframe = extractTimeframe(rawText);
  const resolvedCallDate = extractDateFromText(rawText, callDate);

  // Detect hype words
  const highHypeMatches = HIGH_SEVERITY_HYPE.filter((phrase) => lower.includes(phrase));
  const mediumHypeMatches = MEDIUM_SEVERITY_HYPE.filter((phrase) => lower.includes(phrase));
  const hypeWords = [...highHypeMatches, ...mediumHypeMatches];

  // Detect risk disclosures & stop-loss
  const hasStopLoss = Boolean(prices.stopLossPrice) || /\b(?:stop\s*-?\s*loss|stoploss|\bsl\b)\b/i.test(rawText);
  const hasRiskDisclosure = DISCLOSURE_PATTERNS.some((pattern) => pattern.test(rawText));

  // Evaluate against historical market data
  const marketContext = evaluateAgainstMarketData(
    primarySymbol,
    {
      action,
      ...prices,
    },
    resolvedCallDate
  );

  // Build explainable red flags & credibility score
  const redFlags = [];
  let score = 100;

  if (highHypeMatches.length > 0) {
    const deduction = Math.min(40, highHypeMatches.length * 20);
    score -= deduction;
    redFlags.push({
      severity: 'high',
      code: 'GUARANTEED_OR_INSIDER_LANGUAGE',
      message: `Contains high-risk hype or guarantee language (${highHypeMatches.join(', ')}). Stock returns are never guaranteed.`,
    });
  }

  if (mediumHypeMatches.length > 0) {
    const deduction = Math.min(25, mediumHypeMatches.length * 8);
    score -= deduction;
    redFlags.push({
      severity: 'medium',
      code: 'SENSATIONAL_URGENCY_LANGUAGE',
      message: `Uses promotional/urgency wording (${mediumHypeMatches.join(', ')}) commonly seen in FOMO-driven tips.`,
    });
  }

  if (!hasRiskDisclosure) {
    score -= 15;
    redFlags.push({
      severity: 'medium',
      code: 'MISSING_RISK_DISCLOSURE',
      message: 'No risk warning, educational disclaimer, or SEBI registration disclosure was detected.',
    });
  }

  if ((action === 'BUY' || action === 'SELL') && !hasStopLoss) {
    score -= 15;
    redFlags.push({
      severity: 'medium',
      code: 'MISSING_STOP_LOSS',
      message: `Actionable ${action} call does not specify a stop-loss or downside risk boundary.`,
    });
  }

  // Unrealistic return checks
  const effectiveUpside =
    claimedReturn?.percent ??
    (marketContext.available && typeof marketContext.impliedUpsidePercent === 'number'
      ? Math.abs(marketContext.impliedUpsidePercent)
      : null);

  if (effectiveUpside !== null && timeframe.isShortTerm && effectiveUpside >= 25) {
    score -= 20;
    redFlags.push({
      severity: 'high',
      code: 'UNREALISTIC_SHORT_TERM_RETURN',
      message: `Claims ~${round2(effectiveUpside)}% move over a short horizon (${timeframe.label}), which is unusually aggressive for large-cap equities.`,
    });
  } else if (effectiveUpside !== null && effectiveUpside >= 80) {
    score -= 15;
    redFlags.push({
      severity: 'medium',
      code: 'AGGRESSIVE_RETURN_CLAIM',
      message: `Implies a very large return (~${round2(effectiveUpside)}%) without supporting valuation metrics.`,
    });
  }

  // Logical price sanity check
  if (action === 'BUY' && prices.entryPrice && prices.targetPrice && prices.targetPrice <= prices.entryPrice) {
    score -= 10;
    redFlags.push({
      severity: 'medium',
      code: 'INCONSISTENT_PRICE_LEVELS',
      message: 'BUY claim has a target price at or below the stated entry price.',
    });
  }

  if (
    marketContext.available &&
    typeof marketContext.targetVs52WeekHighPercent === 'number' &&
    marketContext.targetVs52WeekHighPercent > 30
  ) {
    score -= 10;
    redFlags.push({
      severity: 'medium',
      code: 'TARGET_FAR_ABOVE_52W_HIGH',
      message: `Target price (₹${prices.targetPrice}) is ${marketContext.targetVs52WeekHighPercent}% above ${primarySymbol}'s 52-week high (₹${marketContext.high52}).`,
    });
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  const riskLevel = score < 45 ? 'High' : score < 75 ? 'Medium' : 'Low';

  const summary =
    riskLevel === 'High'
      ? 'High-risk promotional claim. Contains strong hype/guarantee signals or aggressive return promises with insufficient risk disclosure.'
      : riskLevel === 'Medium'
      ? 'Moderate caution advised. Some key transparency elements (such as stop-loss or risk disclosure) are missing or promotional wording is present.'
      : 'Relatively transparent wording. No major hype triggers detected, though independent verification against fundamentals is always recommended.';

  return {
    analyzerMode: 'deterministic-rule-based',
    riskLevel,
    transparencyScore: score,
    summary,
    extracted: {
      symbols,
      primarySymbol,
      action,
      entryPrice: prices.entryPrice,
      targetPrice: prices.targetPrice,
      stopLossPrice: prices.stopLossPrice,
      claimedReturn,
      timeframe: timeframe.label,
      callDate: resolvedCallDate,
    },
    signals: {
      hypeWords,
      hasStopLoss,
      hasRiskDisclosure,
      redFlagCount: redFlags.length,
    },
    redFlags,
    marketContext,
  };
}
