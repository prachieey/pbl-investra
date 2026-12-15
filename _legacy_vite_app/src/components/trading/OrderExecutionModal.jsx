/**
 * Professional Buy / Sell Order Execution Modal (`src/components/trading/OrderExecutionModal.jsx`)
 *
 * Implements a two-step trading flow inspired by modern Indian brokerage terminals
 * while preserving Investra's dark glassmorphic design language:
 *   Step 1: Order Entry (MARKET or LIMIT, quantity, live valuation, balance/holding checks)
 *   Step 2: Order Confirmation (full breakdown, simulated charges, remaining cash, duplicate-click guard)
 */

import React, { useState, useMemo, useRef } from 'react';
import {
  ArrowUpRight,
  ArrowDownRight,
  AlertTriangle,
  Check,
  Clock,
  ShieldCheck,
  Radio,
  ArrowLeft,
} from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import { formatINR, formatPercent } from '../../utils/format.js';
import { resolveNseSessionInfo } from '../../utils/intradayEngine.js';

function createClientRequestId() {
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function OrderExecutionModal({
  isOpen,
  onClose,
  side = 'BUY', // 'BUY' | 'SELL'
  stock,
  holding,
  metrics,
  isSubmitting = false,
  onExecuteOrder,
  initialQty = '',
}) {
  const isBuy = side === 'BUY';
  const [step, setStep] = useState('form'); // 'form' | 'confirm'
  const [orderType, setOrderType] = useState('MARKET'); // 'MARKET' | 'LIMIT'
  const [quantityInput, setQuantityInput] = useState(initialQty ? String(initialQty) : '');
  const [limitPriceInput, setLimitPriceInput] = useState(
    stock?.price ? String(stock.price) : ''
  );
  const [localSubmitting, setLocalSubmitting] = useState(false);
  const clientRequestIdRef = useRef(createClientRequestId());

  const [sessionInfo] = useState(() => resolveNseSessionInfo());
  const marketPrice = stock?.price || 0;
  const ownedShares = holding?.qty || 0;
  const reservedSellQty = metrics?.reservedSellQty?.get?.(stock?.symbol) || 0;
  const sellableShares = Math.max(0, ownedShares - reservedSellQty);
  const availableCash =
    typeof metrics?.availableCash === 'number' ? metrics.availableCash : metrics?.cash || 0;

  const numQty = Number(quantityInput);
  const isWholePositiveQty =
    quantityInput.trim() !== '' && Number.isInteger(numQty) && numQty > 0;

  const parsedLimitPrice = Number(limitPriceInput);
  const isValidLimitPrice =
    orderType === 'MARKET' ||
    (limitPriceInput.trim() !== '' && Number.isFinite(parsedLimitPrice) && parsedLimitPrice > 0);

  const effectiveUnitPrice =
    orderType === 'LIMIT' && isValidLimitPrice ? Math.round(parsedLimitPrice * 100) / 100 : marketPrice;

  const estimatedTotal =
    isWholePositiveQty && effectiveUnitPrice > 0
      ? Math.round(numQty * effectiveUnitPrice * 100) / 100
      : 0;

  // Determine honestly whether a LIMIT order will execute immediately or queue as PENDING
  const willQueueAsPending = useMemo(() => {
    if (orderType !== 'LIMIT' || !isValidLimitPrice || marketPrice <= 0) return false;
    return isBuy ? marketPrice > parsedLimitPrice : marketPrice < parsedLimitPrice;
  }, [orderType, isValidLimitPrice, marketPrice, isBuy, parsedLimitPrice]);

  const maxAffordable =
    effectiveUnitPrice > 0 ? Math.floor(availableCash / effectiveUnitPrice) : 0;

  const remainingCashAfter = isBuy
    ? Math.max(0, Math.round((availableCash - estimatedTotal) * 100) / 100)
    : Math.round((metrics.cash + estimatedTotal) * 100) / 100;

  const estimatedRealizedPnl =
    !isBuy && holding && isWholePositiveQty
      ? Math.round(numQty * (effectiveUnitPrice - holding.avgPrice) * 100) / 100
      : 0;

  const estimatedRealizedPnlPct =
    !isBuy && holding && holding.avgPrice > 0 && isWholePositiveQty
      ? Math.round(((effectiveUnitPrice - holding.avgPrice) / holding.avgPrice) * 10000) / 100
      : 0;

  const validation = useMemo(() => {
    if (!stock) return { valid: false, message: 'No stock selected.' };
    if (!quantityInput || quantityInput.trim() === '') {
      return { valid: false, message: 'Enter a whole share quantity.' };
    }
    if (!Number.isFinite(numQty) || numQty <= 0) {
      return { valid: false, message: 'Quantity must be greater than 0.' };
    }
    if (!Number.isInteger(numQty)) {
      return { valid: false, message: 'Only whole shares are allowed (no fractional shares).' };
    }
    if (orderType === 'LIMIT' && !isValidLimitPrice) {
      return { valid: false, message: 'Enter a valid positive limit price.' };
    }

    if (isBuy) {
      if (estimatedTotal > availableCash) {
        return {
          valid: false,
          message: `Insufficient virtual cash. Required: ${formatINR(
            estimatedTotal,
            true
          )}, Available: ${formatINR(availableCash, true)}.`,
        };
      }
    } else {
      if (ownedShares === 0) {
        return {
          valid: false,
          message: `You do not own any shares of ${stock.symbol}.`,
        };
      }
      if (numQty > sellableShares) {
        return {
          valid: false,
          message:
            reservedSellQty > 0
              ? `Cannot sell ${numQty} shares. Owned: ${ownedShares} (${reservedSellQty} locked in pending sell orders, ${sellableShares} available).`
              : `Cannot sell ${numQty} shares. You own ${ownedShares} ${
                  ownedShares === 1 ? 'share' : 'shares'
                }.`,
        };
      }
    }
    return { valid: true, message: null };
  }, [
    stock,
    quantityInput,
    numQty,
    orderType,
    isValidLimitPrice,
    isBuy,
    estimatedTotal,
    availableCash,
    ownedShares,
    sellableShares,
    reservedSellQty,
  ]);

  const handleReviewOrder = () => {
    if (!validation.valid) return;
    clientRequestIdRef.current = createClientRequestId();
    setStep('confirm');
  };

  const handleFinalSubmit = async () => {
    if (localSubmitting || isSubmitting || !validation.valid) return;
    setLocalSubmitting(true);
    try {
      await onExecuteOrder({
        side,
        symbol: stock.symbol,
        quantity: numQty,
        orderType,
        limitPrice: orderType === 'LIMIT' ? Math.round(parsedLimitPrice * 100) / 100 : null,
        clientRequestId: clientRequestIdRef.current,
      });
    } finally {
      setLocalSubmitting(false);
    }
  };

  if (!stock) return null;

  const dataTypeLabel = stock.dataSource === 'live' ? 'DELAYED (Yahoo Finance)' : 'SNAPSHOT / SIMULATED';

  return (
    <Modal
      isOpen={isOpen}
      onClose={localSubmitting || isSubmitting ? () => {} : onClose}
      title={
        step === 'confirm'
          ? `Confirm ${isBuy ? 'BUY' : 'SELL'} Order — ${stock.symbol}`
          : `${isBuy ? 'Buy' : 'Sell'} ${stock.symbol} · ${stock.name}`
      }
      footer={
        step === 'form' ? (
          <>
            <Button onClick={onClose} variant="ghost" size="md">
              Cancel
            </Button>
            <Button
              onClick={handleReviewOrder}
              variant={isBuy ? 'primary' : 'danger'}
              size="md"
              disabled={!validation.valid}
              icon={isBuy ? ArrowUpRight : ArrowDownRight}
            >
              Review {isBuy ? 'Buy' : 'Sell'} Order
            </Button>
          </>
        ) : (
          <>
            <Button
              onClick={() => setStep('form')}
              variant="ghost"
              size="md"
              disabled={localSubmitting || isSubmitting}
              icon={ArrowLeft}
            >
              Edit Order
            </Button>
            <Button
              onClick={handleFinalSubmit}
              variant={isBuy ? 'primary' : 'danger'}
              size="md"
              disabled={localSubmitting || isSubmitting}
              icon={Check}
            >
              {localSubmitting || isSubmitting
                ? 'Placing Order...'
                : willQueueAsPending
                  ? `Place Pending ${side} Limit`
                  : `Confirm ${side}`}
            </Button>
          </>
        )
      }
    >
      {step === 'form' ? (
        <div className="space-y-4">
          {/* Stock Live Quote & Market Status Header */}
          <div
            className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
              isBuy
                ? 'bg-[#22C55E]/[0.06] border-[#22C55E]/25'
                : 'bg-[#FF5C70]/[0.06] border-[#FF5C70]/25'
            }`}
          >
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded uppercase ${
                    isBuy ? 'bg-[#22C55E]/20 text-[#22C55E]' : 'bg-[#FF5C70]/20 text-[#FF5C70]'
                  }`}
                >
                  {side}
                </span>
                <span className="font-mono text-sm font-bold text-[#F2F5FB]">{stock.symbol}</span>
                <span className="text-[11px] text-[#A3ADC2]">{stock.sector}</span>
              </div>
              <div className="flex items-baseline gap-2 mt-1 font-mono">
                <span className="text-base font-semibold text-[#F2F5FB] tabular-nums">
                  {formatINR(marketPrice, true)}
                </span>
                <span
                  className={`text-xs tabular-nums ${
                    (stock.change ?? 0) >= 0 ? 'text-[#22C55E]' : 'text-[#FF5C70]'
                  }`}
                >
                  {formatPercent(stock.changePercent ?? 0)}
                </span>
              </div>
            </div>

            <div className="flex flex-col items-end gap-1 text-[10px] font-mono">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${
                  sessionInfo.isMarketOpen
                    ? 'bg-[#22C55E]/12 border-[#22C55E]/30 text-[#22C55E]'
                    : 'bg-white/[0.04] border-white/[0.1] text-[#A3ADC2]'
                }`}
              >
                <Radio className="w-2.5 h-2.5" strokeWidth={1.8} />
                NSE {sessionInfo.isMarketOpen ? 'OPEN' : 'CLOSED'}
              </span>
              <span className="text-[#6B7690]">{dataTypeLabel}</span>
            </div>
          </div>

          {/* Account Context Strip: Available Cash (BUY) or Owned Qty + Avg Price (SELL) */}
          <div className="grid grid-cols-2 gap-2.5 text-xs font-mono">
            {isBuy ? (
              <>
                <div className="p-2.5 rounded-xl bg-white/[0.025] border border-white/[0.06]">
                  <span className="text-[10px] text-[#8A94AB] block">Available Virtual Cash</span>
                  <span className="text-sm font-semibold text-[#F2F5FB] tabular-nums">
                    {formatINR(availableCash, true)}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-white/[0.025] border border-white/[0.06]">
                  <span className="text-[10px] text-[#8A94AB] block">Currently Owned</span>
                  <span className="text-sm font-semibold text-[#F2F5FB] tabular-nums">
                    {ownedShares} {ownedShares === 1 ? 'share' : 'shares'}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="p-2.5 rounded-xl bg-white/[0.025] border border-white/[0.06]">
                  <span className="text-[10px] text-[#8A94AB] block">Available to Sell</span>
                  <span className="text-sm font-semibold text-[#F2F5FB] tabular-nums">
                    {sellableShares} / {ownedShares} shares
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-white/[0.025] border border-white/[0.06]">
                  <span className="text-[10px] text-[#8A94AB] block">Avg Buy Price</span>
                  <span className="text-sm font-semibold text-[#F2F5FB] tabular-nums">
                    {holding ? formatINR(holding.avgPrice, true) : '—'}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Order Type Selector: MARKET vs LIMIT */}
          <div className="space-y-1.5">
            <label className="text-xs text-[#A3ADC2] font-medium block">Order Type</label>
            <div className="grid grid-cols-2 p-1 rounded-xl bg-white/[0.03] border border-white/[0.07] font-mono text-xs">
              {['MARKET', 'LIMIT'].map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => {
                    setOrderType(type);
                    if (type === 'LIMIT' && !limitPriceInput) {
                      setLimitPriceInput(String(marketPrice));
                    }
                  }}
                  className={`py-2 rounded-lg transition-all font-medium ${
                    orderType === type
                      ? 'bg-[#1558c9]/28 text-[#F2F5FB] border border-[#3C7BEA]/45 font-semibold'
                      : 'text-[#A3ADC2] hover:text-[#F2F5FB]'
                  }`}
                >
                  {type === 'MARKET' ? 'Market Order' : 'Limit Order'}
                </button>
              ))}
            </div>
          </div>

          {/* Quantity Input + Quick Presets */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="modal-qty-input" className="text-[#A3ADC2] font-medium">
                Quantity (Whole Shares)
              </label>
              <span className="text-[11px] font-mono text-[#8A94AB]">
                {isBuy ? `Max Buy: ${maxAffordable}` : `Max Sell: ${sellableShares}`}
              </span>
            </div>

            <input
              id="modal-qty-input"
              type="number"
              min="1"
              step="1"
              value={quantityInput}
              onChange={(e) => setQuantityInput(e.target.value)}
              placeholder="Enter quantity (e.g. 5)"
              className="w-full px-3.5 py-2.5 rounded-xl glass-1 border border-white/[0.1] text-[#F2F5FB] text-base font-mono tabular-nums focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25"
            />

            <div className="flex items-center gap-1.5 flex-wrap font-mono text-xs">
              {isBuy
                ? [1, 5, 10, 25].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setQuantityInput(String(q))}
                      className="px-2.5 py-1 rounded-lg glass-1 hover:border-white/[0.18] text-[#A3ADC2] hover:text-[#F2F5FB] transition-colors"
                    >
                      {q}
                    </button>
                  ))
                : [
                    { label: '25%', qty: Math.max(1, Math.floor(sellableShares * 0.25)) },
                    { label: '50%', qty: Math.max(1, Math.floor(sellableShares * 0.5)) },
                    { label: '100%', qty: sellableShares },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      disabled={sellableShares <= 0}
                      onClick={() => setQuantityInput(String(preset.qty))}
                      className="px-2.5 py-1 rounded-lg glass-1 hover:border-white/[0.18] text-[#A3ADC2] hover:text-[#F2F5FB] transition-colors disabled:opacity-40"
                    >
                      {preset.label}
                    </button>
                  ))}
              <button
                type="button"
                onClick={() =>
                  setQuantityInput(String(isBuy ? Math.max(0, maxAffordable) : sellableShares))
                }
                className="px-3 py-1 rounded-lg glass-1 hover:border-[#3C7BEA]/45 text-[#6C9CF5] font-semibold transition-colors ml-auto"
              >
                Max
              </button>
            </div>
          </div>

          {/* Limit Price Input (shown only for LIMIT orders) */}
          {orderType === 'LIMIT' && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="modal-limit-price" className="text-[#A3ADC2] font-medium">
                  Limit Price (₹)
                </label>
                <span className="text-[11px] font-mono text-[#8A94AB]">
                  Market: {formatINR(marketPrice, true)}
                </span>
              </div>
              <input
                id="modal-limit-price"
                type="number"
                min="0.05"
                step="0.05"
                value={limitPriceInput}
                onChange={(e) => setLimitPriceInput(e.target.value)}
                placeholder={`e.g. ${marketPrice}`}
                className="w-full px-3.5 py-2.5 rounded-xl glass-1 border border-white/[0.1] text-[#F2F5FB] text-base font-mono tabular-nums focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25"
              />
              {isValidLimitPrice && (
                <p
                  className={`text-[11px] font-mono flex items-center gap-1.5 ${
                    willQueueAsPending ? 'text-[#F5B84B]' : 'text-[#22C55E]'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
                  {willQueueAsPending
                    ? isBuy
                      ? `Will queue as PENDING until price drops to ≤ ${formatINR(parsedLimitPrice, true)}.`
                      : `Will queue as PENDING until price rises to ≥ ${formatINR(parsedLimitPrice, true)}.`
                    : `Limit condition already met — will execute immediately at market price (${formatINR(marketPrice, true)}).`}
                </p>
              )}
            </div>
          )}

          {/* Price Summary Card */}
          <div className="p-3.5 rounded-xl glass-2 border border-white/[0.07] space-y-2 text-xs font-mono">
            <div className="flex justify-between text-[#A3ADC2]">
              <span>{orderType === 'LIMIT' ? 'Limit Price' : 'Est. Market Price'}</span>
              <span className="text-[#F2F5FB] tabular-nums">
                {formatINR(effectiveUnitPrice, true)}
              </span>
            </div>
            <div className="flex justify-between text-[#A3ADC2]">
              <span>Simulated Charges</span>
              <span className="text-[#22C55E]">₹0.00 (Zero Brokerage)</span>
            </div>
            <div className="pt-2 border-t border-white/[0.06] flex justify-between text-sm font-semibold">
              <span className="text-[#F2F5FB] font-sans font-medium">
                {isBuy ? 'Estimated Order Value' : 'Estimated Proceeds'}
              </span>
              <span className={isBuy ? 'text-[#d4ff24]' : 'text-[#22C55E]'}>
                {formatINR(estimatedTotal, true)}
              </span>
            </div>
            <div className="flex justify-between text-[11px] text-[#A3ADC2]">
              <span>Remaining Virtual Cash</span>
              <span className="text-[#F2F5FB] tabular-nums">
                {formatINR(remainingCashAfter, true)}
              </span>
            </div>
            {!isBuy && holding && isWholePositiveQty && (
              <div className="flex justify-between text-[11px] text-[#A3ADC2]">
                <span>Est. Realized P&amp;L</span>
                <span
                  className={`font-semibold tabular-nums ${
                    estimatedRealizedPnl >= 0 ? 'text-[#22C55E]' : 'text-[#FF5C70]'
                  }`}
                >
                  {estimatedRealizedPnl >= 0 ? '+' : '-'}
                  {formatINR(Math.abs(estimatedRealizedPnl), true)} (
                  {formatPercent(estimatedRealizedPnlPct)})
                </span>
              </div>
            )}
          </div>

          {!validation.valid && quantityInput !== '' && (
            <div className="p-3 rounded-xl bg-[#FF5C70]/10 border border-[#FF5C70]/25 text-xs text-[#FF5C70] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.6} />
              <span>{validation.message}</span>
            </div>
          )}
        </div>
      ) : (
        /* STEP 2: PROFESSIONAL ORDER CONFIRMATION SCREEN */
        <div className="space-y-4 text-xs">
          <div className="flex items-center gap-2 text-[#A3ADC2]">
            <ShieldCheck className="w-4 h-4 text-[#6C9CF5] shrink-0" strokeWidth={1.6} />
            <span>
              Review all order details carefully before submitting. Final execution price and
              balances are verified securely on the backend.
            </span>
          </div>

          <div className="p-4 rounded-xl glass-2 border border-white/[0.08] space-y-2.5 font-mono">
            <div className="flex justify-between">
              <span className="text-[#8A94AB]">Stock</span>
              <span className="text-[#F2F5FB] font-semibold">
                {stock.symbol} · <span className="font-sans font-normal text-[#A3ADC2]">{stock.name}</span>
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8A94AB]">Action</span>
              <span className={`font-bold ${isBuy ? 'text-[#22C55E]' : 'text-[#FF5C70]'}`}>
                {side}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8A94AB]">Order Type</span>
              <span className="text-[#F2F5FB] font-semibold">{orderType} ORDER</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8A94AB]">Quantity</span>
              <span className="text-[#F2F5FB] tabular-nums">
                {numQty} {numQty === 1 ? 'share' : 'shares'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8A94AB]">
                {orderType === 'LIMIT' ? 'Limit Price' : 'Execution Price (Latest)'}
              </span>
              <span className="text-[#F2F5FB] tabular-nums">
                {formatINR(effectiveUnitPrice, true)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#8A94AB]">Simulated Charges</span>
              <span className="text-[#22C55E]">₹0.00</span>
            </div>
            <div className="pt-2.5 border-t border-white/[0.08] flex justify-between text-sm font-semibold">
              <span className="text-[#F2F5FB] font-sans font-medium">Total Order Value</span>
              <span className="text-[#d4ff24] tabular-nums">{formatINR(estimatedTotal, true)}</span>
            </div>
            <div className="flex justify-between text-[11px]">
              <span className="text-[#8A94AB]">Remaining Cash After Execution</span>
              <span className="text-[#F2F5FB] tabular-nums">
                {formatINR(remainingCashAfter, true)}
              </span>
            </div>
            {!isBuy && holding && (
              <div className="flex justify-between text-[11px]">
                <span className="text-[#8A94AB]">Estimated Realized P&amp;L</span>
                <span
                  className={`font-semibold tabular-nums ${
                    estimatedRealizedPnl >= 0 ? 'text-[#22C55E]' : 'text-[#FF5C70]'
                  }`}
                >
                  {estimatedRealizedPnl >= 0 ? '+' : '-'}
                  {formatINR(Math.abs(estimatedRealizedPnl), true)} (
                  {formatPercent(estimatedRealizedPnlPct)})
                </span>
              </div>
            )}
          </div>

          {willQueueAsPending && (
            <div className="p-3 rounded-xl bg-[#F5B84B]/10 border border-[#F5B84B]/30 text-[11px] font-mono text-[#F5B84B] flex items-start gap-2">
              <Clock className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.6} />
              <span>
                This LIMIT order will be placed with status <strong>PENDING</strong> and will only
                execute when market price reaches your limit. You can cancel it anytime from Order
                History.
              </span>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

export default OrderExecutionModal;
