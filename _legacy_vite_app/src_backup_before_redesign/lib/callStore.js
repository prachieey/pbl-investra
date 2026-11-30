/**
 * Call Store for INVESTRA AI
 * Key: "investra_calls_v1"
 *
 * Rules:
 * - Each call links to a profileId.
 * - Stores manual call entries from public sources.
 * - Safe handling for corrupt/missing localStorage data.
 * - Auto-evaluates outcomes against real daily closes in market snapshot.
 */

import { evaluateCall, validateCallPrices } from './callEvaluator.js';
import { getProfiles, addProfile, isValidHttpUrl } from './profileStore.js';
import { STOCKS } from '../data/stocks.js';

const STORAGE_KEY = 'investra_calls_v1';

/**
 * Validates a call object against required schema and price constraints.
 */
export function validateCallData(call) {
  if (!call || typeof call !== 'object') {
    return { valid: false, error: 'Call must be an object.' };
  }

  if (!call.profileId || typeof call.profileId !== 'string' || !call.profileId.trim()) {
    return { valid: false, error: 'Profile selection is required.' };
  }

  if (!call.symbol || typeof call.symbol !== 'string') {
    return { valid: false, error: 'Stock symbol is required.' };
  }

  const stock = STOCKS.find((s) => s.symbol === call.symbol);
  if (!stock) {
    return { valid: false, error: `Invalid stock symbol "${call.symbol}". Must be one of the covered NSE universe.` };
  }

  if (call.action !== 'BUY' && call.action !== 'SELL') {
    return { valid: false, error: 'Action must be BUY or SELL.' };
  }

  if (!call.callDate || typeof call.callDate !== 'string' || !call.callDate.trim()) {
    return { valid: false, error: 'Call date is required.' };
  }

  const priceCheck = validateCallPrices(call.action, call.entryPrice, call.targetPrice, call.stopLossPrice);
  if (!priceCheck.valid) {
    return { valid: false, error: priceCheck.error };
  }

  if (!call.sourceUrl || !isValidHttpUrl(call.sourceUrl)) {
    return { valid: false, error: 'Source URL is required and must be a valid http/https URL.' };
  }

  return { valid: true, error: null };
}

/**
 * Safely loads calls from localStorage with corrupt-data recovery.
 * Also checks and executes migration if any old calls lack profileId.
 */
export function getCalls() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      console.warn('[CallStore] Corrupt data detected (not array), recovering with empty list.');
      return [];
    }

    let needsSave = false;
    const migratedCalls = [];
    const profiles = getProfiles();

    for (const c of parsed) {
      if (!c || typeof c !== 'object') continue;

      // Migration: if call lacks profileId but has a legacy free-text source or author
      if (!c.profileId && (c.source || c.author || c.finfluencerName)) {
        const legacyName = (c.source || c.author || c.finfluencerName || 'Migrated Creator').trim();
        let matched = profiles.find((p) => p.displayName.toLowerCase() === legacyName.toLowerCase());
        if (!matched) {
          const res = addProfile({
            displayName: legacyName,
            platform: 'Other',
            profileUrl: c.sourceUrl || 'https://example.com',
            sebiStatus: 'Not checked',
            notes: 'Auto-migrated from legacy call tracker source',
          });
          if (res.ok) {
            matched = res.profile;
          }
        }

        if (matched) {
          c.profileId = matched.id;
          needsSave = true;
        }
      }

      if (c.id && c.symbol) {
        migratedCalls.push(c);
      }
    }

    if (needsSave) {
      saveCalls(migratedCalls);
    }

    return migratedCalls;
  } catch (err) {
    console.warn('[CallStore] Failed to read calls from localStorage:', err.message);
    return [];
  }
}

/**
 * Safely saves calls to localStorage.
 */
export function saveCalls(calls) {
  if (typeof window === 'undefined' || !window.localStorage) {
    return false;
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(calls));
    window.dispatchEvent(new CustomEvent('investra_calls_updated', { detail: { count: calls.length } }));
    return true;
  } catch (err) {
    console.error('[CallStore] Failed to save calls:', err.message);
    return false;
  }
}

/**
 * Returns all calls evaluated against market snapshot closing prices.
 */
export function getAllEvaluatedCalls(stocksList = STOCKS) {
  const calls = getCalls();
  const profiles = getProfiles();
  const profileMap = new Map(profiles.map((p) => [p.id, p]));

  return calls.map((c) => {
    const evaluation = evaluateCall(c, stocksList);
    const profile = profileMap.get(c.profileId) || null;
    return {
      ...c,
      evaluation,
      profile,
    };
  });
}

/**
 * Returns evaluated calls for a specific profileId.
 */
export function getEvaluatedCallsByProfileId(profileId, stocksList = STOCKS) {
  const all = getAllEvaluatedCalls(stocksList);
  return all.filter((c) => c.profileId === profileId);
}

/**
 * Returns evaluated calls for a specific stock symbol.
 */
export function getEvaluatedCallsBySymbol(symbol, stocksList = STOCKS) {
  const all = getAllEvaluatedCalls(stocksList);
  return all.filter((c) => c.symbol === symbol);
}

/**
 * Adds a new call after validation.
 */
export function addCall(callData) {
  const validation = validateCallData(callData);
  if (!validation.valid) {
    return { ok: false, error: validation.error };
  }

  const calls = getCalls();
  const newCall = {
    id: `call_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    profileId: callData.profileId.trim(),
    symbol: callData.symbol.toUpperCase().trim(),
    action: callData.action === 'SELL' ? 'SELL' : 'BUY',
    callDate: callData.callDate.trim(),
    entryPrice: Number(callData.entryPrice),
    targetPrice: Number(callData.targetPrice),
    stopLossPrice: Number(callData.stopLossPrice),
    sourceUrl: callData.sourceUrl.trim(),
    notes: (callData.notes || '').slice(0, 200).trim(),
    createdAt: new Date().toISOString(),
  };

  calls.unshift(newCall);
  saveCalls(calls);
  return { ok: true, call: newCall };
}

/**
 * Updates an existing call.
 */
export function updateCall(id, updates) {
  const calls = getCalls();
  const idx = calls.findIndex((c) => c.id === id);
  if (idx === -1) {
    return { ok: false, error: 'Call not found.' };
  }

  const merged = { ...calls[idx], ...updates };
  const validation = validateCallData(merged);
  if (!validation.valid) {
    return { ok: false, error: validation.error };
  }

  calls[idx] = {
    ...merged,
    entryPrice: Number(merged.entryPrice),
    targetPrice: Number(merged.targetPrice),
    stopLossPrice: Number(merged.stopLossPrice),
    notes: (merged.notes || '').slice(0, 200).trim(),
    updatedAt: new Date().toISOString(),
  };

  saveCalls(calls);
  return { ok: true, call: calls[idx] };
}

/**
 * Deletes a call by id.
 */
export function deleteCall(id) {
  const calls = getCalls();
  const filtered = calls.filter((c) => c.id !== id);
  if (filtered.length === calls.length) {
    return { ok: false, error: 'Call not found.' };
  }

  saveCalls(filtered);
  return { ok: true };
}

/**
 * Clears all calls.
 */
export function clearAllCalls() {
  saveCalls([]);
  return { ok: true };
}

/**
 * Exports calls to formatted JSON string.
 */
export function exportCallsJSON() {
  const calls = getCalls();
  return JSON.stringify(calls, null, 2);
}

/**
 * Imports calls with validation.
 */
export function importCallsJSON(jsonString) {
  try {
    if (!jsonString || typeof jsonString !== 'string') {
      return { ok: false, error: 'Input must be a valid JSON string.' };
    }

    const parsed = JSON.parse(jsonString);
    if (!Array.isArray(parsed)) {
      return { ok: false, error: 'Imported data must be an array of call objects.' };
    }

    const validatedList = [];
    for (let i = 0; i < parsed.length; i++) {
      const item = parsed[i];
      const check = validateCallData(item);
      if (!check.valid) {
        return { ok: false, error: `Call #${i + 1} is invalid: ${check.error}` };
      }

      validatedList.push({
        id: item.id || `call_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        profileId: item.profileId.trim(),
        symbol: item.symbol.toUpperCase().trim(),
        action: item.action === 'SELL' ? 'SELL' : 'BUY',
        callDate: item.callDate.trim(),
        entryPrice: Number(item.entryPrice),
        targetPrice: Number(item.targetPrice),
        stopLossPrice: Number(item.stopLossPrice),
        sourceUrl: item.sourceUrl.trim(),
        notes: (item.notes || '').slice(0, 200).trim(),
        createdAt: item.createdAt || new Date().toISOString(),
      });
    }

    saveCalls(validatedList);
    return { ok: true, count: validatedList.length };
  } catch (err) {
    return { ok: false, error: `JSON Parse Error: ${err.message}` };
  }
}
