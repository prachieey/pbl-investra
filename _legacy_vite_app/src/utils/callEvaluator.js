import { STOCKS } from '../data/stocks.js';

/**
 * Validates price parameters for a BUY or SELL trading call.
 * Rules:
 *  - Prices must be positive finite numbers.
 *  - BUY: targetPrice > entryPrice and stopLossPrice < entryPrice.
 *  - SELL: targetPrice < entryPrice and stopLossPrice > entryPrice.
 */
export function validateCallPrices(action, entryPrice, targetPrice, stopLossPrice) {
  const entry = Number(entryPrice);
  const target = Number(targetPrice);
  const stopLoss = Number(stopLossPrice);

  if (!Number.isFinite(entry) || entry <= 0) {
    return { valid: false, error: 'Entry price must be a positive number.' };
  }
  if (!Number.isFinite(target) || target <= 0) {
    return { valid: false, error: 'Target price must be a positive number.' };
  }
  if (!Number.isFinite(stopLoss) || stopLoss <= 0) {
    return { valid: false, error: 'Stop-loss price must be a positive number.' };
  }

  if (action === 'BUY') {
    if (target <= entry) {
      return { valid: false, error: 'For a BUY call, target price must be higher than entry price.' };
    }
    if (stopLoss >= entry) {
      return { valid: false, error: 'For a BUY call, stop-loss price must be lower than entry price.' };
    }
  } else if (action === 'SELL') {
    if (target >= entry) {
      return { valid: false, error: 'For a SELL call, target price must be lower than entry price.' };
    }
    if (stopLoss <= entry) {
      return { valid: false, error: 'For a SELL call, stop-loss price must be higher than entry price.' };
    }
  } else {
    return { valid: false, error: 'Action must be either BUY or SELL.' };
  }

  return { valid: true, error: null };
}

/**
 * Evaluates a single trading call against the daily closing prices in the market snapshot.
 *
 * @param {Object} call
 * @param {string} call.symbol - Stock symbol (e.g. "RELIANCE")
 * @param {string} call.action - "BUY" | "SELL"
 * @param {string} call.callDate - Date string "YYYY-MM-DD"
 * @param {number} call.entryPrice - Execution entry price
 * @param {number} call.targetPrice - Target price
 * @param {number} call.stopLossPrice - Stop-loss price
 * @param {Array} [stocksList=STOCKS] - Stock universe with daily historical prices
 * @returns {Object} Evaluation outcome
 */
export function evaluateCall(call, stocksList = STOCKS) {
  if (!call || !call.symbol) {
    return {
      status: 'Not evaluable',
      outcome: 'Not evaluable',
      isClosed: false,
      isOpen: false,
      isEvaluable: false,
      exitPrice: null,
      exitDate: null,
      holdingDays: null,
      returnPercent: null,
      reason: 'Missing call data or symbol.',
    };
  }

  const stock = stocksList.find((s) => s.symbol === call.symbol);
  if (!stock || !Array.isArray(stock.history) || stock.history.length === 0) {
    return {
      status: 'Not evaluable',
      outcome: 'Not evaluable',
      isClosed: false,
      isOpen: false,
      isEvaluable: false,
      exitPrice: null,
      exitDate: null,
      holdingDays: null,
      returnPercent: null,
      reason: `Stock symbol "${call.symbol}" not found in snapshot history.`,
    };
  }

  const validation = validateCallPrices(call.action, call.entryPrice, call.targetPrice, call.stopLossPrice);
  if (!validation.valid) {
    return {
      status: 'Not evaluable',
      outcome: 'Not evaluable',
      isClosed: false,
      isOpen: false,
      isEvaluable: false,
      exitPrice: null,
      exitDate: null,
      holdingDays: null,
      returnPercent: null,
      reason: validation.error,
    };
  }

  const history = stock.history;
  const firstDate = history[0].isoDate || history[0].date;
  const lastDate = history[history.length - 1].isoDate || history[history.length - 1].date;

  // Check if call date is outside the snapshot history boundaries
  if (call.callDate < firstDate || call.callDate > lastDate) {
    return {
      status: 'Not evaluable',
      outcome: 'Not evaluable',
      isClosed: false,
      isOpen: false,
      isEvaluable: false,
      exitPrice: null,
      exitDate: null,
      holdingDays: null,
      returnPercent: null,
      reason: `Call date (${call.callDate}) is outside available snapshot history (${firstDate} to ${lastDate}).`,
    };
  }

  // Find index of first trading day on or after callDate
  let startIndex = history.findIndex((h) => {
    const d = h.isoDate || h.date;
    return d >= call.callDate;
  });

  if (startIndex === -1) {
    return {
      status: 'Not evaluable',
      outcome: 'Not evaluable',
      isClosed: false,
      isOpen: false,
      isEvaluable: false,
      exitPrice: null,
      exitDate: null,
      holdingDays: null,
      returnPercent: null,
      reason: 'No trading dates found on or after call date.',
    };
  }

  const entry = Number(call.entryPrice);
  const target = Number(call.targetPrice);
  const stopLoss = Number(call.stopLossPrice);
  const isBuy = call.action === 'BUY';

  // Evaluate chronologically on subsequent daily closes
  for (let i = startIndex + 1; i < history.length; i++) {
    const day = history[i];
    const close = day.close;
    const dayDate = day.isoDate || day.date;
    const daysHeld = i - startIndex;

    if (isBuy) {
      if (close >= target) {
        const ret = Number((((close - entry) / entry) * 100).toFixed(2));
        return {
          status: 'Target hit',
          outcome: 'Target hit',
          isClosed: true,
          isOpen: false,
          isEvaluable: true,
          exitPrice: close,
          exitDate: dayDate,
          holdingDays: daysHeld,
          returnPercent: ret,
          reason: `Target crossed at ₹${close} on ${dayDate} (day ${daysHeld}).`,
        };
      }
      if (close <= stopLoss) {
        const ret = Number((((close - entry) / entry) * 100).toFixed(2));
        return {
          status: 'Stop-loss hit',
          outcome: 'Stop-loss hit',
          isClosed: true,
          isOpen: false,
          isEvaluable: true,
          exitPrice: close,
          exitDate: dayDate,
          holdingDays: daysHeld,
          returnPercent: ret,
          reason: `Stop-loss triggered at ₹${close} on ${dayDate} (day ${daysHeld}).`,
        };
      }
    } else {
      // SELL call
      if (close <= target) {
        const ret = Number((((entry - close) / entry) * 100).toFixed(2));
        return {
          status: 'Target hit',
          outcome: 'Target hit',
          isClosed: true,
          isOpen: false,
          isEvaluable: true,
          exitPrice: close,
          exitDate: dayDate,
          holdingDays: daysHeld,
          returnPercent: ret,
          reason: `Target crossed down to ₹${close} on ${dayDate} (day ${daysHeld}).`,
        };
      }
      if (close >= stopLoss) {
        const ret = Number((((entry - close) / entry) * 100).toFixed(2));
        return {
          status: 'Stop-loss hit',
          outcome: 'Stop-loss hit',
          isClosed: true,
          isOpen: false,
          isEvaluable: true,
          exitPrice: close,
          exitDate: dayDate,
          holdingDays: daysHeld,
          returnPercent: ret,
          reason: `Stop-loss triggered up at ₹${close} on ${dayDate} (day ${daysHeld}).`,
        };
      }
    }
  }

  // If neither hit through latest close, it is Open
  const latestDay = history[history.length - 1];
  const latestClose = latestDay.close;
  const latestDate = latestDay.isoDate || latestDay.date;
  const daysActive = history.length - 1 - startIndex;
  const unrealizedRet = isBuy
    ? Number((((latestClose - entry) / entry) * 100).toFixed(2))
    : Number((((entry - latestClose) / entry) * 100).toFixed(2));

  return {
    status: 'Open',
    outcome: 'Open',
    isClosed: false,
    isOpen: true,
    isEvaluable: true,
    exitPrice: latestClose,
    exitDate: latestDate,
    holdingDays: daysActive,
    returnPercent: unrealizedRet,
    reason: `Call remains open. Evaluated against latest snapshot close ₹${latestClose} on ${latestDate}.`,
  };
}

/**
 * Calculates aggregate stats for a list of evaluated calls.
 * Real people never receive credibility scores or rankings.
 * Only neutral facts and measured numbers are computed.
 */
export function calculateCallStats(evaluatedCalls) {
  if (!Array.isArray(evaluatedCalls) || evaluatedCalls.length === 0) {
    return {
      totalCalls: 0,
      evaluableCalls: 0,
      notEvaluableCalls: 0,
      closedCalls: 0,
      openCalls: 0,
      targetHits: 0,
      stopLossHits: 0,
      hitRate: null,
      canShowHitRate: false, // Closed calls must be >= 5
      avgReturn: null,
      bestCall: null,
      worstCall: null,
    };
  }

  let totalCalls = evaluatedCalls.length;
  let evaluableCalls = 0;
  let notEvaluableCalls = 0;
  let closedCalls = 0;
  let openCalls = 0;
  let targetHits = 0;
  let stopLossHits = 0;
  const closedReturns = [];
  let bestCall = null;
  let worstCall = null;

  for (const item of evaluatedCalls) {
    const evalData = item.evaluation || item;
    if (!evalData.isEvaluable) {
      notEvaluableCalls++;
      continue;
    }

    evaluableCalls++;
    if (evalData.status === 'Open') {
      openCalls++;
    } else if (evalData.isClosed) {
      closedCalls++;
      if (evalData.status === 'Target hit') {
        targetHits++;
      } else if (evalData.status === 'Stop-loss hit') {
        stopLossHits++;
      }

      if (typeof evalData.returnPercent === 'number') {
        closedReturns.push(evalData.returnPercent);
        if (!bestCall || evalData.returnPercent > (bestCall.evaluation?.returnPercent ?? bestCall.returnPercent)) {
          bestCall = item;
        }
        if (!worstCall || evalData.returnPercent < (worstCall.evaluation?.returnPercent ?? worstCall.returnPercent)) {
          worstCall = item;
        }
      }
    }
  }

  const hitRate = closedCalls > 0
    ? Number(((targetHits / closedCalls) * 100).toFixed(1))
    : null;

  const avgReturn = closedReturns.length > 0
    ? Number((closedReturns.reduce((acc, v) => acc + v, 0) / closedReturns.length).toFixed(2))
    : null;

  return {
    totalCalls,
    evaluableCalls,
    notEvaluableCalls,
    closedCalls,
    openCalls,
    targetHits,
    stopLossHits,
    hitRate,
    canShowHitRate: closedCalls >= 5, // Rule: only show if at least 5 closed calls
    avgReturn,
    bestCall,
    worstCall,
  };
}
