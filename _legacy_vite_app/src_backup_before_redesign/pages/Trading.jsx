import React, { useState, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  RotateCcw,
  PieChart as PieIcon,
  Check,
  AlertTriangle,
  History,
  Briefcase,
  ExternalLink,
  User,
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

import { STOCKS, isUsingMarketSnapshot } from '../data/stocks.js';
import { usePortfolio } from '../hooks/usePortfolio.js';
import { useAuth } from '../hooks/useAuth.js';
import { getUserInitials } from '../lib/authStore.js';
import { hasSeenV2ResetNotice, dismissV2ResetNotice } from '../lib/portfolioStore.js';
import { formatINR, formatPercent } from '../lib/format.js';

import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import SnapshotBadge from '../components/ui/SnapshotBadge.jsx';
import DemoBadge from '../components/ui/DemoBadge.jsx';
import StatTile from '../components/ui/StatTile.jsx';
import Sparkline from '../components/ui/Sparkline.jsx';
import Modal from '../components/ui/Modal.jsx';
import Toast from '../components/ui/Toast.jsx';

const ALLOCATION_COLORS = [
  '#10B981',
  '#34D399',
  '#2DD4BF',
  '#38BDF8',
  '#818CF8',
  '#F59E0B',
  '#FB923C',
  '#A78BFA',
  '#F472B6',
  '#4ADE80',
];

// Custom tooltip for holdings allocation donut
function AllocationTooltip({ active, payload }) {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-[#0E0F14]/95 backdrop-blur-xl border border-white/15 p-2.5 rounded-xl shadow-[0_12px_32px_rgba(0,0,0,0.85)] text-xs">
        <p className="font-bold text-slate-100">{data.symbol}</p>
        <p className="text-[#00F5A0] font-semibold tabular-nums">
          {formatINR(data.value)} ({data.allocationPercent}%)
        </p>
      </div>
    );
  }
  return null;
}

export function Trading() {
  const [searchParams] = useSearchParams();
  const { metrics, buy, sell, resetPortfolio } = usePortfolio();
  const { user, isAuthenticated, openAuthModal } = useAuth();
  const [showV2Notice, setShowV2Notice] = useState(() => !hasSeenV2ResetNotice());

  const handleDismissNotice = () => {
    dismissV2ResetNotice();
    setShowV2Notice(false);
  };

  // Selected symbol from query param or default
  const paramSymbol = searchParams.get('symbol');
  const initialStock = useMemo(() => {
    if (paramSymbol) {
      const match = STOCKS.find(
        (s) => s.symbol.toUpperCase() === paramSymbol.toUpperCase()
      );
      if (match) return match;
    }
    return STOCKS[0];
  }, [paramSymbol]);

  const [prevParam, setPrevParam] = useState(paramSymbol);
  const [selectedSymbol, setSelectedSymbol] = useState(initialStock.symbol);
  const [orderType, setOrderType] = useState('BUY'); // 'BUY' | 'SELL'
  const [quantityInput, setQuantityInput] = useState('');
  const [txFilter, setTxFilter] = useState('ALL'); // 'ALL' | 'BUY' | 'SELL'

  // Modals & Toast State
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [toast, setToast] = useState(null); // { message, type }

  // Sync state if query string changes
  if (paramSymbol !== prevParam) {
    setPrevParam(paramSymbol);
    const match = STOCKS.find(
      (s) => s.symbol.toUpperCase() === paramSymbol?.toUpperCase()
    );
    if (match) {
      setSelectedSymbol(match.symbol);
    }
  }

  // Current active stock object
  const currentStock = useMemo(() => {
    return (
      STOCKS.find((s) => s.symbol === selectedSymbol) || STOCKS[0]
    );
  }, [selectedSymbol]);

  // User's current holding for selected stock
  const currentHolding = useMemo(() => {
    return (
      metrics.holdings.find(
        (h) => h.symbol.toUpperCase() === currentStock.symbol.toUpperCase()
      ) || null
    );
  }, [metrics.holdings, currentStock.symbol]);

  const ownedShares = currentHolding ? currentHolding.qty : 0;

  // Numeric parsing and validation
  const numQuantity = Number(quantityInput);
  const isWholePositiveInteger =
    quantityInput !== '' &&
    Number.isInteger(numQuantity) &&
    numQuantity > 0;

  const estimatedTotal = isWholePositiveInteger
    ? Math.round(numQuantity * currentStock.price * 100) / 100
    : 0;

  // Max calculations
  const maxAffordable = Math.floor(metrics.cash / currentStock.price);
  const maxSellable = ownedShares;

  // Order validation checks & inline error message
  const orderValidation = useMemo(() => {
    if (!quantityInput || quantityInput.trim() === '') {
      return { valid: false, message: 'Enter a whole share quantity to calculate order.' };
    }
    if (numQuantity <= 0) {
      return { valid: false, message: 'Quantity must be greater than 0.' };
    }
    if (!Number.isInteger(numQuantity)) {
      return { valid: false, message: 'Only whole shares permitted (no fractional shares).' };
    }

    if (orderType === 'BUY') {
      if (estimatedTotal > metrics.cash) {
        return {
          valid: false,
          message: `Insufficient virtual cash. Needed: ${formatINR(estimatedTotal)}, Available: ${formatINR(metrics.cash)}`,
        };
      }
    } else {
      // SELL
      if (ownedShares === 0) {
        return {
          valid: false,
          message: `You do not own any shares of ${currentStock.symbol} to sell.`,
        };
      }
      if (numQuantity > ownedShares) {
        return {
          valid: false,
          message: `Cannot sell ${numQuantity} shares. You own ${ownedShares} ${ownedShares === 1 ? 'share' : 'shares'}.`,
        };
      }
    }

    return { valid: true, message: null };
  }, [quantityInput, numQuantity, orderType, estimatedTotal, metrics.cash, ownedShares, currentStock.symbol]);

  // Handle Quick Quantity Buttons
  const handleSetQuickQty = (amount) => {
    setQuantityInput(String(amount));
  };

  const handleSetMax = () => {
    if (orderType === 'BUY') {
      setQuantityInput(String(Math.max(0, maxAffordable)));
    } else {
      setQuantityInput(String(Math.max(0, maxSellable)));
    }
  };

  // Pre-select stock for selling from Holdings table shortcut
  const handleSelectHoldingToSell = (symbol) => {
    setSelectedSymbol(symbol);
    setOrderType('SELL');
    const holding = metrics.holdings.find((h) => h.symbol === symbol);
    if (holding) {
      setQuantityInput(String(holding.qty));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Execute trade after confirmation
  const handleConfirmOrder = () => {
    setIsConfirmOpen(false);
    if (!orderValidation.valid) return;

    if (orderType === 'BUY') {
      const res = buy(currentStock.symbol, numQuantity);
      if (res.ok) {
        setToast({
          type: 'success',
          message: `Bought ${numQuantity} ${currentStock.symbol} at ${formatINR(currentStock.price, true)} (Total: ${formatINR(estimatedTotal)})`,
        });
        setQuantityInput('');
      } else {
        setToast({
          type: 'error',
          message: res.error || 'Failed to place buy order.',
        });
      }
    } else {
      const res = sell(currentStock.symbol, numQuantity);
      if (res.ok) {
        const pnl = res.transaction?.realizedPnl || 0;
        const pnlText = pnl >= 0 ? `+${formatINR(pnl)}` : `-${formatINR(Math.abs(pnl))}`;
        setToast({
          type: 'success',
          message: `Sold ${numQuantity} ${currentStock.symbol} at ${formatINR(currentStock.price, true)} (Realized P&L: ${pnlText})`,
        });
        setQuantityInput('');
      } else {
        setToast({
          type: 'error',
          message: res.error || 'Failed to place sell order.',
        });
      }
    }
  };

  // Handle Reset Portfolio Execution
  const handleConfirmReset = () => {
    setIsResetOpen(false);
    resetPortfolio();
    setQuantityInput('');
    setToast({
      type: 'info',
      message: 'Portfolio successfully reset to ₹10,00,000 virtual cash and clean history.',
    });
  };

  // Filtered transactions
  const filteredTransactions = useMemo(() => {
    const list = metrics.transactions || [];
    if (txFilter === 'ALL') return list;
    return list.filter((tx) => tx.type === txFilter);
  }, [metrics.transactions, txFilter]);

  // Cash projected after trade
  const projectedCash =
    orderType === 'BUY'
      ? Math.max(0, metrics.cash - estimatedTotal)
      : metrics.cash + estimatedTotal;

  // Estimated realized P&L on sell
  const estimatedSellPnl =
    orderType === 'SELL' && currentHolding && isWholePositiveInteger
      ? Math.round(numQuantity * (currentStock.price - currentHolding.avgPrice) * 100) / 100
      : 0;

  return (
    <div className="space-y-6">
      {/* Toast Notification Container */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      {/* ONE-TIME DISMISSIBLE V2 NOTICE */}
      {showV2Notice && (
        <div className="p-3.5 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-xs text-cyan-200 flex items-center justify-between gap-3 shadow-[0_0_15px_rgba(6,182,212,0.1)]">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-cyan-400 shrink-0 shadow-[0_0_6px_rgba(6,182,212,0.8)]" />
            <span className="font-medium text-slate-100">
              Portfolio reset because market prices now come from a real data snapshot.
            </span>
          </div>
          <button
            onClick={handleDismissNotice}
            className="px-2.5 py-1 hover:bg-cyan-500/20 text-cyan-300 rounded-lg transition-colors shrink-0 text-[11px] font-semibold border border-cyan-500/30"
            aria-label="Dismiss notice"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* HEADER WITH PROVENANCE NOTICE */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h2 className="text-xl sm:text-2xl font-bold font-heading text-slate-100">
              Paper Trading Simulator
            </h2>
            <SnapshotBadge
              isFallback={!isUsingMarketSnapshot}
              text={isUsingMarketSnapshot ? 'Snapshot Execution' : 'Simulated Sandbox'}
            />
          </div>
          <p className="text-xs sm:text-sm text-slate-400">
            Simulated trading with virtual money at snapshot prices. No real orders, no real money.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto flex-wrap">
          {isAuthenticated && user ? (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0E0F14] border border-white/10 text-xs">
              <div className="w-5 h-5 rounded-md bg-gradient-to-br from-white/20 to-white/5 border border-white/20 flex items-center justify-center font-mono font-bold text-[10px] text-white shrink-0">
                {getUserInitials(user.name)}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400">Trader:</span>
                <span className="font-bold text-white truncate max-w-[120px]">{user.name}</span>
                <span className="text-[10px] text-[#00F2FE] font-mono hidden md:inline">({user.role.split(' ')[0]})</span>
              </div>
            </div>
          ) : (
            <button
              onClick={() => openAuthModal('signin')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs text-slate-300 hover:text-white transition-colors"
            >
              <User className="w-3.5 h-3.5 text-[#00F2FE]" />
              <span>Sign In</span>
            </button>
          )}

          <Button
            onClick={() => setIsResetOpen(true)}
            variant="danger"
            size="sm"
            icon={RotateCcw}
          >
            Reset Portfolio
          </Button>
        </div>
      </div>

      {/* FIXED DEMO CONDITIONS ALERT BANNER */}
      <div className="p-3.5 rounded-2xl bg-[#0B1A15] border border-emerald-500/20 text-xs text-slate-300 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse-subtle" />
          <span>
            <strong>Trading Rules:</strong> Whole shares only • No margin or borrowing • No brokerage fees in this simulation • Execution uses real NSE market data snapshot prices, not live orders.
          </span>
        </div>
        <span className="text-[11px] text-emerald-400/90 font-mono">
          Virtual Capital: ₹10,00,000
        </span>
      </div>

      {/* 1. SUMMARY STRIP (STAT TILES) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatTile
          label="Cash Available"
          value={formatINR(metrics.cash)}
          subtext="Liquid paper funds"
          icon={Wallet}
        />
        <StatTile
          label="Invested Capital"
          value={formatINR(metrics.investedAmount)}
          subtext="Total cost basis"
        />
        <StatTile
          label="Holdings Value"
          value={formatINR(metrics.holdingsValue)}
          subtext="Current market value"
          icon={Briefcase}
        />
        <StatTile
          label="Total Portfolio"
          value={formatINR(metrics.totalPortfolioValue)}
          subtext="Cash + Holdings"
        />
        <StatTile
          label="Unrealized P&L"
          value={formatINR(metrics.unrealizedPnL)}
          change={formatPercent(metrics.unrealizedPnLPercent)}
          isPositive={metrics.unrealizedPnL >= 0}
          subtext="Open positions"
        />
        <StatTile
          label="Realized P&L"
          value={formatINR(metrics.realizedPnL)}
          change={metrics.realizedPnL > 0 ? '+₹' + metrics.realizedPnL : undefined}
          isPositive={metrics.realizedPnL >= 0}
          subtext="Closed paper trades"
        />
      </div>

      {/* 2. MAIN TRADING INTERACTION: TWO-COLUMN LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: ORDER TICKET (5 COLS) */}
        <Card hoverable={false} className="lg:col-span-5 p-5 sm:p-6 space-y-5 border-emerald-500/25">
          <div className="flex items-center justify-between pb-3 border-b border-emerald-500/15">
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold font-heading text-slate-100">
                Order Ticket
              </h3>
              <DemoBadge text="Simulated" />
            </div>

            <span className="text-[11px] text-slate-400">
              Immediate Execution
            </span>
          </div>

          {/* Buy / Sell Segmented Toggle */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-[#07130F] border border-emerald-500/20 text-xs font-semibold">
            <button
              onClick={() => {
                setOrderType('BUY');
                setQuantityInput('');
              }}
              className={`py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                orderType === 'BUY'
                  ? 'bg-emerald-500 text-[#07100D] font-bold shadow-[0_0_12px_rgba(16,185,129,0.4)]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ArrowUpRight className="w-4 h-4" />
              <span>BUY</span>
            </button>

            <button
              onClick={() => {
                setOrderType('SELL');
                setQuantityInput('');
              }}
              className={`py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                orderType === 'SELL'
                  ? 'bg-red-500 text-white font-bold shadow-[0_0_12px_rgba(248,113,113,0.4)]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ArrowDownRight className="w-4 h-4" />
              <span>SELL</span>
            </button>
          </div>

          {/* Stock Selector Dropdown */}
          <div className="space-y-1.5">
            <label className="text-xs text-slate-400 font-medium flex items-center justify-between">
              <span>Select NSE Stock</span>
              <span className="text-[11px] text-emerald-400 font-mono">16 Available</span>
            </label>

            <select
              value={selectedSymbol}
              onChange={(e) => {
                setSelectedSymbol(e.target.value);
                setQuantityInput('');
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#091511] border border-emerald-500/25 text-slate-100 text-sm focus:outline-none focus:border-emerald-500/60 focus:ring-1 focus:ring-emerald-500/40 cursor-pointer"
            >
              {STOCKS.map((stock) => (
                <option key={stock.symbol} value={stock.symbol} className="bg-[#0D1322] text-slate-200 py-1">
                  {stock.symbol} — {stock.name} ({formatINR(stock.price, true)})
                </option>
              ))}
            </select>
          </div>

          {/* Stock Mini Overview Card */}
          <div className="p-3.5 rounded-xl bg-[#091511] border border-emerald-500/15 flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-heading font-bold text-slate-100 text-sm">
                  {currentStock.symbol}
                </span>
                <Badge variant="slate" size="sm">
                  {currentStock.sector}
                </Badge>
              </div>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="font-heading font-bold text-base text-slate-100 tabular-nums">
                  {formatINR(currentStock.price, true)}
                </span>
                <span
                  className={`text-xs font-semibold tabular-nums flex items-center gap-0.5 ${
                    currentStock.change >= 0 ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {currentStock.change >= 0 ? (
                    <ArrowUpRight className="w-3 h-3" />
                  ) : (
                    <ArrowDownRight className="w-3 h-3" />
                  )}
                  {formatPercent(currentStock.changePercent)}
                </span>
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">
                Owned: <strong className="text-slate-200">{ownedShares}</strong> shares
                {ownedShares > 0 && ` (Avg: ${formatINR(currentHolding.avgPrice, true)})`}
              </p>
            </div>

            <div className="flex flex-col items-end">
              <Sparkline
                data={currentStock.sparkline}
                isPositive={currentStock.change >= 0}
                width={85}
                height={26}
              />
              <Link
                to={`/discover/${currentStock.symbol}`}
                className="text-[10px] text-emerald-400 hover:text-emerald-300 mt-2 flex items-center gap-0.5"
              >
                <span>Analysis</span>
                <ExternalLink className="w-2.5 h-2.5" />
              </Link>
            </div>
          </div>

          {/* Quantity Input with Quick Buttons */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="qty-input" className="text-slate-400 font-medium">
                Share Quantity (whole numbers only)
              </label>
              <span className="text-[11px] text-slate-400 font-mono">
                {orderType === 'BUY'
                  ? `Max Buy: ${maxAffordable}`
                  : `Max Sell: ${maxSellable}`}
              </span>
            </div>

            <div className="relative">
              <input
                id="qty-input"
                type="number"
                min="1"
                step="1"
                value={quantityInput}
                onChange={(e) => setQuantityInput(e.target.value)}
                placeholder="e.g. 10"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#091511] border border-emerald-500/25 text-slate-100 text-sm focus:outline-none focus:border-emerald-500/60 focus:ring-1 focus:ring-emerald-500/40 tabular-nums"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none">
                Shares
              </span>
            </div>

            {/* Quick buttons */}
            <div className="flex items-center gap-1.5 flex-wrap pt-1">
              {[1, 5, 10, 25].map((qty) => (
                <button
                  key={qty}
                  onClick={() => handleSetQuickQty(qty)}
                  className="px-2.5 py-1 rounded-lg text-xs bg-[#091511] hover:bg-emerald-500/10 border border-emerald-500/20 text-slate-300 hover:text-emerald-300 transition-colors"
                >
                  +{qty}
                </button>
              ))}
              <button
                onClick={handleSetMax}
                className="px-3 py-1 rounded-lg text-xs bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-semibold transition-colors ml-auto"
              >
                Max
              </button>
            </div>
          </div>

          {/* Live Order Summary Box */}
          <div className="p-3.5 rounded-xl bg-[#07130F] border border-emerald-500/15 space-y-2 text-xs">
            <div className="flex items-center justify-between text-slate-400">
              <span>Price per share</span>
              <span className="text-slate-200 font-medium tabular-nums">
                {formatINR(currentStock.price, true)}
              </span>
            </div>

            <div className="flex items-center justify-between text-slate-400">
              <span>Quantity</span>
              <span className="text-slate-200 font-medium tabular-nums">
                {isWholePositiveInteger ? numQuantity : 0}
              </span>
            </div>

            <div className="flex items-center justify-between text-slate-400">
              <span>Simulation Fees</span>
              <span className="text-emerald-400 font-medium">₹0.00 (Zero Fee)</span>
            </div>

            <div className="pt-2 border-t border-emerald-500/15 flex items-center justify-between text-sm font-bold">
              <span className="text-slate-200">Estimated Total</span>
              <span className="font-heading text-emerald-300 tabular-nums">
                {formatINR(estimatedTotal, true)}
              </span>
            </div>

            <div className="pt-1 flex items-center justify-between text-[11px] text-slate-400">
              <span>Cash After Trade</span>
              <span className="font-mono text-slate-300 tabular-nums">
                {formatINR(projectedCash)}
              </span>
            </div>

            {orderType === 'SELL' && currentHolding && isWholePositiveInteger && (
              <div className="pt-1 flex items-center justify-between text-[11px] text-slate-400">
                <span>Estimated Realized P&L</span>
                <span
                  className={`font-semibold tabular-nums ${
                    estimatedSellPnl >= 0 ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {estimatedSellPnl >= 0 ? `+${formatINR(estimatedSellPnl)}` : `-${formatINR(Math.abs(estimatedSellPnl))}`}
                </span>
              </div>
            )}
          </div>

          {/* Validation Inline Message */}
          {!orderValidation.valid && quantityInput !== '' && (
            <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{orderValidation.message}</span>
            </div>
          )}

          {/* Primary Action Button */}
          <Button
            onClick={() => setIsConfirmOpen(true)}
            variant={orderType === 'BUY' ? 'primary' : 'danger'}
            size="lg"
            disabled={!orderValidation.valid}
            className="w-full font-bold shadow-lg"
          >
            {orderType === 'BUY' ? 'Place Buy Order' : 'Place Sell Order'}
          </Button>
        </Card>

        {/* RIGHT COLUMN: HOLDINGS & ALLOCATION & TRANSACTIONS (7 COLS) */}
        <div className="lg:col-span-7 space-y-6">
          {/* A. HOLDINGS SECTION */}
          <Card hoverable={false} className="p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-emerald-500/15">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold font-heading text-slate-100 flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-emerald-400" />
                  Your Open Positions ({metrics.holdings.length})
                </h3>
                <DemoBadge text="Virtual positions" variant="emerald" />
              </div>
              <span className="text-xs text-slate-400">
                Value: <strong className="text-slate-200">{formatINR(metrics.holdingsValue)}</strong>
              </span>
            </div>

            {metrics.holdings.length === 0 ? (
              <div className="py-10 text-center flex flex-col items-center">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-3">
                  <Briefcase className="w-6 h-6" />
                </div>
                <h4 className="font-heading font-bold text-slate-200 mb-1">
                  No holdings yet
                </h4>
                <p className="text-xs text-slate-400 max-w-sm mb-4">
                  Select a stock from the ticket and place your first paper trade to start building a simulated portfolio.
                </p>
                <button
                  onClick={() => {
                    setSelectedSymbol('RELIANCE');
                    setOrderType('BUY');
                    setQuantityInput('10');
                  }}
                  className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold underline"
                >
                  Quick test: Pre-fill 10 shares of RELIANCE
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left text-xs whitespace-nowrap min-w-[620px]">
                  <thead className="bg-[#081511] border-b border-emerald-500/15 text-slate-400 uppercase text-[10px] tracking-wider font-semibold">
                    <tr>
                      <th className="py-2.5 px-3">Symbol</th>
                      <th className="py-2.5 px-3 text-right">Qty</th>
                      <th className="py-2.5 px-3 text-right">Avg Price</th>
                      <th className="py-2.5 px-3 text-right">Current</th>
                      <th className="py-2.5 px-3 text-right">Current Value</th>
                      <th className="py-2.5 px-3 text-right">Unrealized P&L</th>
                      <th className="py-2.5 px-3 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-emerald-500/10">
                    {metrics.holdings.map((holding) => {
                      const isHoldingPos = holding.unrealizedPnl >= 0;
                      return (
                        <tr key={holding.symbol} className="hover:bg-emerald-500/5 transition-colors">
                          <td className="py-3 px-3">
                            <Link
                              to={`/discover/${holding.symbol}`}
                              className="flex flex-col group"
                            >
                              <span className="font-heading font-bold text-sm text-slate-100 group-hover:text-emerald-300 transition-colors">
                                {holding.symbol}
                              </span>
                              <span className="text-[10px] text-slate-400 truncate max-w-[140px]">
                                {holding.stockName}
                              </span>
                            </Link>
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-slate-200">
                            {holding.qty}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-slate-300">
                            {formatINR(holding.avgPrice, true)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-slate-200">
                            {formatINR(holding.currentPrice, true)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-slate-100">
                            {formatINR(holding.value)}
                          </td>
                          <td className="py-3 px-3 text-right">
                            <div className="flex flex-col items-end">
                              <span
                                className={`font-semibold tabular-nums ${
                                  isHoldingPos ? 'text-emerald-400' : 'text-red-400'
                                }`}
                              >
                                {isHoldingPos ? `+${formatINR(holding.unrealizedPnl)}` : formatINR(holding.unrealizedPnl)}
                              </span>
                              <span
                                className={`text-[10px] font-medium tabular-nums ${
                                  isHoldingPos ? 'text-emerald-400/80' : 'text-red-400/80'
                                }`}
                              >
                                {formatPercent(holding.unrealizedPnlPercent)}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <button
                              onClick={() => handleSelectHoldingToSell(holding.symbol)}
                              className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/25 transition-all"
                            >
                              Sell
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* B. ALLOCATION MINI DONUT (Only shown when holdings exist) */}
          {metrics.hasHoldings && (
            <Card hoverable={false} className="p-5">
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-emerald-500/15">
                <h4 className="text-sm font-bold font-heading text-slate-100 flex items-center gap-2">
                  <PieIcon className="w-4 h-4 text-emerald-400" />
                  Portfolio Holdings Allocation
                </h4>
                <DemoBadge text="By Value" />
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="w-full sm:w-48 h-40 flex items-center justify-center relative">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Tooltip content={<AllocationTooltip />} />
                      <Pie
                        data={metrics.holdings}
                        dataKey="value"
                        nameKey="symbol"
                        innerRadius={42}
                        outerRadius={65}
                        paddingAngle={3}
                        stroke="#0D1322"
                        strokeWidth={2}
                      >
                        {metrics.holdings.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={ALLOCATION_COLORS[index % ALLOCATION_COLORS.length]}
                          />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-[10px] text-slate-400">Holdings</span>
                    <span className="font-heading font-bold text-sm text-slate-100">
                      {metrics.holdings.length}
                    </span>
                  </div>
                </div>

                {/* Legend list */}
                <div className="w-full sm:flex-1 grid grid-cols-2 gap-2 max-h-36 overflow-y-auto pr-1">
                  {metrics.holdings.map((h, idx) => (
                    <div
                      key={h.symbol}
                      className="p-2 rounded-lg bg-[#081511] border border-emerald-500/10 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-1.5 truncate">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{
                            backgroundColor:
                              ALLOCATION_COLORS[idx % ALLOCATION_COLORS.length],
                          }}
                        />
                        <span className="font-bold text-slate-200 truncate">
                          {h.symbol}
                        </span>
                      </div>
                      <span className="text-slate-400 font-mono text-[11px]">
                        {h.allocationPercent}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          )}

          {/* C. TRANSACTION HISTORY SECTION */}
          <Card hoverable={false} className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-emerald-500/15">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold font-heading text-slate-100 flex items-center gap-2">
                  <History className="w-4 h-4 text-emerald-400" />
                  Paper Trade Log ({metrics.transactions.length})
                </h3>
                <DemoBadge text="Audited" />
              </div>

              {/* All / Buy / Sell filter buttons */}
              <div className="flex items-center p-1 rounded-xl bg-[#081511] border border-emerald-500/20 text-xs">
                {['ALL', 'BUY', 'SELL'].map((type) => (
                  <button
                    key={type}
                    onClick={() => setTxFilter(type)}
                    className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                      txFilter === type
                        ? 'bg-emerald-500/20 text-emerald-300 font-bold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            {filteredTransactions.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No simulated transactions recorded yet. Completed trades will appear here with audited price stamps.
              </div>
            ) : (
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left text-xs whitespace-nowrap min-w-[620px]">
                  <thead className="bg-[#081511] border-b border-emerald-500/15 text-slate-400 uppercase text-[10px] tracking-wider font-semibold">
                    <tr>
                      <th className="py-2.5 px-3">Date / Time</th>
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3">Stock</th>
                      <th className="py-2.5 px-3 text-right">Shares</th>
                      <th className="py-2.5 px-3 text-right">Exec Price</th>
                      <th className="py-2.5 px-3 text-right">Total Flow</th>
                      <th className="py-2.5 px-3 text-right">Realized P&L</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-emerald-500/10">
                    {filteredTransactions.map((tx) => {
                      const isBuy = tx.type === 'BUY';
                      const dateStr = new Date(tx.timestamp).toLocaleString('en-IN', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      });

                      return (
                        <tr key={tx.id} className="hover:bg-emerald-500/5 transition-colors">
                          <td className="py-2.5 px-3 text-slate-400 font-mono text-[11px]">
                            {dateStr}
                          </td>
                          <td className="py-2.5 px-3">
                            <Badge variant={isBuy ? 'emerald' : 'red'} size="sm">
                              {tx.type}
                            </Badge>
                          </td>
                          <td className="py-2.5 px-3 font-heading font-bold text-slate-200">
                            {tx.symbol}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-medium text-slate-200">
                            {tx.qty}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-300">
                            {formatINR(tx.price, true)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-100">
                            {formatINR(tx.total, true)}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            {!isBuy && typeof tx.realizedPnl === 'number' ? (
                              <span
                                className={`font-mono font-semibold ${
                                  tx.realizedPnl >= 0 ? 'text-emerald-400' : 'text-red-400'
                                }`}
                              >
                                {tx.realizedPnl >= 0
                                  ? `+${formatINR(tx.realizedPnl, true)}`
                                  : formatINR(tx.realizedPnl, true)}
                              </span>
                            ) : (
                              <span className="text-slate-500">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* ORDER CONFIRMATION MODAL */}
      <Modal
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        title={`Confirm ${orderType === 'BUY' ? 'Buy' : 'Sell'} Order`}
        footer={
          <>
            <Button
              onClick={() => setIsConfirmOpen(false)}
              variant="ghost"
              size="md"
            >
              Cancel
            </Button>
            <Button
              onClick={handleConfirmOrder}
              variant={orderType === 'BUY' ? 'primary' : 'danger'}
              size="md"
              icon={Check}
            >
              Confirm {orderType}
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-xs sm:text-sm">
          <p className="text-slate-300">
            Please review the details of your simulated trade before executing:
          </p>

          <div className="p-4 rounded-xl bg-[#081511] border border-emerald-500/20 space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-400">Order Action:</span>
              <span className={`font-bold ${orderType === 'BUY' ? 'text-emerald-400' : 'text-red-400'}`}>
                {orderType} {numQuantity} {currentStock.symbol}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-slate-400">Company:</span>
              <span className="text-slate-200 font-medium">{currentStock.name}</span>
            </div>

            <div className="flex justify-between">
              <span className="text-slate-400">Execution Price:</span>
              <span className="text-slate-200 font-mono">{formatINR(currentStock.price, true)}</span>
            </div>

            <div className="flex justify-between">
              <span className="text-slate-400">Brokerage & Taxes:</span>
              <span className="text-emerald-400">₹0.00 (Demo Sandbox)</span>
            </div>

            <div className="pt-2 border-t border-emerald-500/15 flex justify-between font-bold text-base">
              <span className="text-slate-100">Total Transaction:</span>
              <span className="font-heading text-emerald-300 tabular-nums">
                {formatINR(estimatedTotal, true)}
              </span>
            </div>
          </div>

          <p className="text-[11px] text-slate-400 italic">
            Note: This order executes instantly using local simulated pricing without real capital.
          </p>
        </div>
      </Modal>

      {/* RESET PORTFOLIO MODAL */}
      <Modal
        isOpen={isResetOpen}
        onClose={() => setIsResetOpen(false)}
        title="Reset Simulated Portfolio"
        footer={
          <>
            <Button
              onClick={() => setIsResetOpen(false)}
              variant="ghost"
              size="md"
            >
              Cancel
            </Button>
            <Button
              onClick={handleConfirmReset}
              variant="danger"
              size="md"
              icon={RotateCcw}
            >
              Reset Everything
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs sm:text-sm text-slate-300">
          <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-200 flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 shrink-0 text-red-400" />
            <div>
              <p className="font-bold">Are you sure you want to reset?</p>
              <p className="text-xs text-red-300/90 mt-0.5">
                This will erase all active holdings, transaction histories, and chart snapshots. Your virtual cash balance will be restored to ₹10,00,000.
              </p>
            </div>
          </div>
          <p className="text-slate-400 text-xs">
            This action cannot be undone. All local storage records for this demo wallet will be re-initialized.
          </p>
        </div>
      </Modal>
    </div>
  );
}

export default Trading;
