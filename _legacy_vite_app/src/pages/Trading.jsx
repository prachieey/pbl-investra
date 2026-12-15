/**
 * Paper Trading & Portfolio Page (`src/pages/Trading.jsx`) — Route: `/trading` (also `/portfolio`)
 *
 * Purpose:
 *   Risk-free virtual trading terminal (protected route — requires login or Demo Mode):
 *   - Starting capital of ₹10,00,000 virtual cash
 *   - Buy/Sell order ticket backed by `usePortfolio()` -> `stores/portfolioStore.js`
 *     (calls `POST /api/portfolio/buy` & `/sell` in MongoDB for signed-in users, or updates localStorage in Demo Mode)
 *   - Holdings table with weighted-average cost & unrealized P&L, equity curve chart,
 *     transaction ledger, portfolio reset, and embedded Trade Journal (`TradeJournalSection`)
 */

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
import { useMarketData } from '../hooks/useMarketData.js';
import { getUserInitials } from '../utils/userConstants.js';
import { hasSeenV2ResetNotice, dismissV2ResetNotice } from '../stores/portfolioStore.js';
import { formatINR, formatPercent } from '../utils/format.js';

import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import { DataTag } from '../components/ui/DataTag.jsx';
import StatTile from '../components/ui/StatTile.jsx';
import Sparkline from '../components/ui/Sparkline.jsx';
import Modal from '../components/ui/Modal.jsx';
import Toast from '../components/ui/Toast.jsx';
import TradeJournalSection from '../components/trading/TradeJournalSection.jsx';
import PortfolioPerformancePanel from '../components/trading/PortfolioPerformancePanel.jsx';
import OrderExecutionModal from '../components/trading/OrderExecutionModal.jsx';
import OrderHistorySection from '../components/trading/OrderHistorySection.jsx';

const ALLOCATION_COLORS = [
  '#3C7BEA',
  '#d4ff24',
  '#6C9CF5',
  '#DDE6FF',
  '#1558c9',
  '#9CC20E',
  '#8A94AB',
  '#4B5B78',
];

// Refined glass tooltip for holdings allocation donut
function AllocationTooltip({ active, payload }) {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="glass-3 border border-white/[0.1] px-3.5 py-2 rounded-xl shadow-[0_12px_32px_rgba(0,0,0,0.7)] text-xs">
        <p className="font-mono text-xs font-semibold text-[#F2F5FB]">{data.symbol}</p>
        <p className="text-[#d4ff24] font-mono font-medium tabular-nums mt-0.5">
          {formatINR(data.value)} ({data.allocationPercent}%)
        </p>
      </div>
    );
  }
  return null;
}

export function Trading() {
  const { version: marketVersion } = useMarketData();
  const [searchParams] = useSearchParams();
  const { portfolio, metrics, isSubmitting, buy, sell, cancelOrder, resetPortfolio } = usePortfolio();
  const { user, isDemo } = useAuth();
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
  const [orderModal, setOrderModal] = useState({
    isOpen: false,
    side: 'BUY',
    symbol: initialStock.symbol,
    initialQty: '',
    nonce: 0,
  });

  const openOrderModal = (side, symbol = selectedSymbol, initialQty = '') => {
    setSelectedSymbol(symbol);
    setOrderModal((prev) => ({
      isOpen: true,
      side,
      symbol,
      initialQty,
      nonce: prev.nonce + 1,
    }));
  };

  const handleExecuteModalOrder = async ({
    side,
    symbol,
    quantity,
    orderType: execOrderType,
    limitPrice,
    clientRequestId,
  }) => {
    const res =
      side === 'BUY'
        ? await buy(symbol, quantity, { orderType: execOrderType, limitPrice, clientRequestId })
        : await sell(symbol, quantity, { orderType: execOrderType, limitPrice, clientRequestId });

    if (res.ok) {
      setOrderModal((prev) => ({ ...prev, isOpen: false }));
      const ord = res.order;
      if (ord?.status === 'PENDING') {
        setToast({
          type: 'info',
          message: `Limit ${side} order ${ord.orderId} queued as PENDING for ${quantity} ${symbol} at ${formatINR(ord.limitPrice, true)}.`,
        });
      } else if (side === 'BUY') {
        const execPx = ord?.executionPrice ?? res.transaction?.price ?? currentStock.price;
        setToast({
          type: 'success',
          message: `Bought ${quantity} ${symbol} at ${formatINR(execPx, true)} (${ord?.orderId || 'FILLED'}).`,
        });
      } else {
        const execPx = ord?.executionPrice ?? res.transaction?.price ?? currentStock.price;
        const pnl = ord?.realizedPnl ?? res.transaction?.realizedPnl ?? 0;
        const pnlText = pnl >= 0 ? `+${formatINR(pnl, true)}` : `-${formatINR(Math.abs(pnl), true)}`;
        setToast({
          type: 'success',
          message: `Sold ${quantity} ${symbol} at ${formatINR(execPx, true)} · Realized P&L: ${pnlText} (${ord?.orderId || 'FILLED'}).`,
        });
      }
    } else {
      setToast({
        type: 'error',
        message: res.error || `Failed to place ${side} order.`,
      });
    }
  };

  const handleCancelOrder = async (orderId) => {
    const res = await cancelOrder(orderId);
    if (res.ok) {
      setToast({
        type: 'info',
        message: `Pending order ${orderId} cancelled.`,
      });
    } else {
      setToast({
        type: 'error',
        message: res.error || 'Failed to cancel order.',
      });
    }
  };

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
    void marketVersion;
    const found = STOCKS.find((s) => s.symbol === selectedSymbol) || STOCKS[0];
    return {
      ...found,
      sparkline: Array.isArray(found.sparkline) ? [...found.sparkline] : [],
    };
  }, [selectedSymbol, marketVersion]);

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

  // Pre-select stock and open dedicated SELL modal from Holdings table
  const handleSelectHoldingToSell = (symbol) => {
    const holding = metrics.holdings.find((h) => h.symbol === symbol);
    openOrderModal('SELL', symbol, holding ? String(holding.qty) : '');
  };

  // Execute trade after confirmation
  const handleConfirmOrder = async () => {
    setIsConfirmOpen(false);
    if (!orderValidation.valid) return;

    if (orderType === 'BUY') {
      const res = await buy(currentStock.symbol, numQuantity);
      if (res.ok) {
        const execPrice = res.transaction?.price ?? currentStock.price;
        const execTotal = res.transaction?.total ?? estimatedTotal;
        setToast({
          type: 'success',
          message: `Bought ${numQuantity} ${currentStock.symbol} at ${formatINR(execPrice, true)} (Total: ${formatINR(execTotal)})`,
        });
        setQuantityInput('');
      } else {
        setToast({
          type: 'error',
          message: res.error || 'Failed to place buy order.',
        });
      }
    } else {
      const res = await sell(currentStock.symbol, numQuantity);
      if (res.ok) {
        const execPrice = res.transaction?.price ?? currentStock.price;
        const pnl = res.transaction?.realizedPnl || 0;
        const pnlText = pnl >= 0 ? `+${formatINR(pnl)}` : `-${formatINR(Math.abs(pnl))}`;
        setToast({
          type: 'success',
          message: `Sold ${numQuantity} ${currentStock.symbol} at ${formatINR(execPrice, true)} (Realized P&L: ${pnlText})`,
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
  const handleConfirmReset = async () => {
    setIsResetOpen(false);
    const res = await resetPortfolio();
    if (res && res.ok === false) {
      setToast({
        type: 'error',
        message: res.error || 'Failed to reset portfolio.',
      });
      return;
    }
    setQuantityInput('');
    setToast({
      type: 'info',
      message: 'Portfolio reset to ₹10,00,000 virtual cash and clean trade ledger.',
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
    <div className="space-y-6 animate-fade-up">
      {/* Toast Notification */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      {/* ONE-TIME DISMISSIBLE V2 NOTICE */}
      {showV2Notice && (
        <div className="p-3.5 rounded-xl glass-2 border border-white/[0.08] text-xs text-[#F2F5FB] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#d4ff24] shrink-0" />
            <span className="font-normal text-[#F2F5FB]">
              Portfolio reset to ensure all holdings reflect verified market data snapshot prices.
            </span>
          </div>
          <button
            onClick={handleDismissNotice}
            className="px-2.5 py-1 glass-1 hover:border-white/[0.15] text-[#A3ADC2] hover:text-[#F2F5FB] rounded-lg transition-colors shrink-0 text-[11px] font-mono"
            aria-label="Dismiss notice"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* HEADER WITH PROVENANCE NOTICE */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="font-serif text-2xl sm:text-3xl text-[#F2F5FB]">
              Paper Trading Simulator
            </h1>
            <DataTag
              type="simulated"
              label={isUsingMarketSnapshot ? 'Snapshot execution' : 'Simulated execution'}
            />
          </div>
          <p className="text-xs text-[#A3ADC2]">
            Practice trading with virtual capital at real snapshot prices · No actual currency or broker connections
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto flex-wrap">
          {user && (
            <Link
              to="/profile"
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl glass-1 border text-xs transition-colors ${
                isDemo
                  ? 'border-[#F5B84B]/40 hover:border-[#F5B84B]/65'
                  : 'border-white/[0.08] hover:border-[#3C7BEA]/40'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-md flex items-center justify-center font-mono font-semibold text-[10px] shrink-0 ${
                  isDemo
                    ? 'bg-[#F5B84B]/20 border border-[#F5B84B]/40 text-[#F5B84B]'
                    : 'bg-[#1558c9]/20 border border-[#3C7BEA]/35 text-[#6C9CF5]'
                }`}
              >
                {isDemo ? 'DM' : getUserInitials(user.name)}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-medium text-[#F2F5FB] truncate max-w-[120px]">
                  {user.name}
                </span>
                <span
                  className={`text-[10px] font-mono hidden sm:inline ${
                    isDemo ? 'text-[#F5B84B] uppercase font-semibold' : 'text-[#6C9CF5]'
                  }`}
                >
                  ({isDemo ? 'Demo Mode' : user.experienceLevel})
                </span>
              </div>
            </Link>
          )}

          <Button
            onClick={() => setIsResetOpen(true)}
            variant="danger"
            size="sm"
            icon={RotateCcw}
          >
            Reset Ledger
          </Button>
        </div>
      </div>

      {/* SIMULATED CONDITIONS BANNER */}
      <div className="p-3.5 rounded-xl glass-1 border border-white/[0.06] text-xs text-[#A3ADC2] flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[#d4ff24]" />
          <span>
            <strong className="text-[#F2F5FB] font-medium">Terminal Rules:</strong> Whole shares only · No borrowing or leverage · Zero simulation commission · Execution tied to delayed NSE snapshot.
          </span>
        </div>
        <span className="text-[11px] text-[#6C9CF5] font-mono">
          Virtual Base: ₹10,00,000
        </span>
      </div>

      {/* 1. SUMMARY STRIP (STAT TILES) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatTile
          label="Portfolio Value"
          value={formatINR(metrics.totalPortfolioValue)}
          subtext={`Holdings: ${formatINR(metrics.holdingsValue)}`}
          icon={Briefcase}
        />
        <StatTile
          label="Cash Balance"
          value={formatINR(metrics.cash)}
          subtext="Liquid paper funds"
          icon={Wallet}
        />
        <StatTile
          label="Today's P&L"
          value={`${metrics.todayPnL >= 0 ? '+' : '-'}${formatINR(Math.abs(metrics.todayPnL), true)}`}
          change={formatPercent(metrics.todayPnLPercent)}
          isPositive={metrics.todayPnL >= 0}
          subtext="Session baseline"
        />
        <StatTile
          label="Total P&L"
          value={`${metrics.overallPnL >= 0 ? '+' : '-'}${formatINR(Math.abs(metrics.overallPnL), true)}`}
          change={formatPercent(metrics.overallPnLPercent)}
          isPositive={metrics.overallPnL >= 0}
          subtext="Overall return"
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
          change={metrics.realizedPnL > 0 ? `+${formatINR(metrics.realizedPnL)}` : undefined}
          isPositive={metrics.realizedPnL >= 0}
          subtext="Closed trades"
        />
      </div>

      {/* 1B. INTRADAY CANDLESTICK & DAY-WISE PORTFOLIO PERFORMANCE PANEL */}
      <PortfolioPerformancePanel
        selectedSymbol={currentStock.symbol}
        portfolio={portfolio}
        metrics={metrics}
        isAuthenticated={Boolean(user && !isDemo)}
        marketVersion={marketVersion}
      />

      {/* 2. MAIN TRADING INTERACTION: TWO-COLUMN LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: ORDER TICKET (5 COLS) */}
        <Card hoverable={false} className="lg:col-span-5 p-6 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
            <div className="flex items-center gap-2">
              <h2 className="font-serif text-lg text-[#F2F5FB]">
                Order Execution Ticket
              </h2>
            </div>
            <DataTag type="simulated" label="Simulated order" />
          </div>

          {/* Professional Separate BUY & SELL Modal Launchers (Market & Limit Orders) */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => openOrderModal('BUY', currentStock.symbol, quantityInput)}
              className="py-2.5 px-3 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#030407] font-mono text-xs font-bold flex items-center justify-center gap-1.5 shadow-[0_4px_16px_rgba(34,197,94,0.25)] transition-all"
            >
              <ArrowUpRight className="w-4 h-4" strokeWidth={2} />
              <span>BUY {currentStock.symbol}</span>
            </button>
            <button
              type="button"
              onClick={() => openOrderModal('SELL', currentStock.symbol, quantityInput)}
              disabled={ownedShares === 0}
              className="py-2.5 px-3 rounded-xl bg-[#FF5C70] hover:bg-[#E11D48] text-white font-mono text-xs font-bold flex items-center justify-center gap-1.5 shadow-[0_4px_16px_rgba(255,92,112,0.25)] transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ArrowDownRight className="w-4 h-4" strokeWidth={2} />
              <span>SELL {currentStock.symbol}</span>
            </button>
          </div>

          <p className="text-[11px] font-mono text-[#8A94AB] text-center">
            Opens full Market / Limit order panel with confirmation &amp; order tracking
          </p>

          {/* Buy / Sell Segmented Toggle */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-white/[0.03] border border-white/[0.06] text-xs font-mono font-medium">
            <button
              onClick={() => {
                setOrderType('BUY');
                setQuantityInput('');
              }}
              className={`py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                orderType === 'BUY'
                  ? 'bg-[#d4ff24] text-[#030407] font-semibold shadow-[0_2px_10px_rgba(212,255,36,0.22)]'
                  : 'text-[#A3ADC2] hover:text-[#F2F5FB]'
              }`}
            >
              <ArrowUpRight className="w-4 h-4" strokeWidth={1.5} />
              <span>BUY</span>
            </button>

            <button
              onClick={() => {
                setOrderType('SELL');
                setQuantityInput('');
              }}
              className={`py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                orderType === 'SELL'
                  ? 'bg-[#FF5C70] text-white font-semibold shadow-[0_2px_10px_rgba(255,92,112,0.25)]'
                  : 'text-[#A3ADC2] hover:text-[#F2F5FB]'
              }`}
            >
              <ArrowDownRight className="w-4 h-4" strokeWidth={1.5} />
              <span>SELL</span>
            </button>
          </div>

          {/* Stock Selector Dropdown */}
          <div className="space-y-1.5">
            <label className="text-xs text-[#A3ADC2] font-medium flex items-center justify-between">
              <span>Target Equity</span>
              <span className="text-[11px] text-[#6C9CF5] font-mono">16 Listed</span>
            </label>

            <select
              value={selectedSymbol}
              onChange={(e) => {
                setSelectedSymbol(e.target.value);
                setQuantityInput('');
              }}
              className="w-full px-3.5 py-2.5 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-xs sm:text-sm focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 cursor-pointer"
            >
              {STOCKS.map((stock) => (
                <option key={stock.symbol} value={stock.symbol} className="bg-[#080B12] text-[#F2F5FB] py-1">
                  {stock.symbol} — {stock.name} ({formatINR(stock.price, true)})
                </option>
              ))}
            </select>
          </div>

          {/* Stock Mini Overview Card */}
          <div className="p-3.5 rounded-xl glass-1 border border-white/[0.06] flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-bold text-[#F2F5FB]">
                  {currentStock.symbol}
                </span>
                <span className="text-[11px] text-[#A3ADC2]">
                  {currentStock.sector}
                </span>
              </div>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="font-mono text-base font-normal text-[#F2F5FB] tabular-nums">
                  {formatINR(currentStock.price, true)}
                </span>
                <span
                  className={`text-xs font-mono font-medium tabular-nums flex items-center gap-0.5 ${
                    currentStock.change >= 0 ? 'text-[#d4ff24]' : 'text-[#FF5C70]'
                  }`}
                >
                  {currentStock.change >= 0 ? (
                    <ArrowUpRight className="w-3 h-3" strokeWidth={1.5} />
                  ) : (
                    <ArrowDownRight className="w-3 h-3" strokeWidth={1.5} />
                  )}
                  {formatPercent(currentStock.changePercent)}
                </span>
              </div>
              <p className="text-[10px] text-[#A3ADC2] mt-0.5 font-mono">
                Owned: <strong className="text-[#F2F5FB] font-medium">{ownedShares}</strong> shares
                {ownedShares > 0 && ` (Avg: ${formatINR(currentHolding.avgPrice, true)})`}
              </p>
            </div>

            <div className="flex flex-col items-end">
              <Sparkline
                data={currentStock.sparkline}
                isPositive={currentStock.change >= 0}
                width={85}
                height={24}
              />
              <Link
                to={`/discover/${currentStock.symbol}`}
                className="text-[10px] text-[#6C9CF5] hover:text-[#F2F5FB] mt-2 flex items-center gap-0.5 font-mono"
              >
                <span>Analysis</span>
                <ExternalLink className="w-2.5 h-2.5" strokeWidth={1.5} />
              </Link>
            </div>
          </div>

          {/* Quantity Input with Quick Buttons */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="qty-input" className="text-[#A3ADC2] font-medium">
                Share Quantity (whole units)
              </label>
              <span className="text-[11px] text-[#A3ADC2] font-mono">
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
                className="w-full px-3.5 py-2.5 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-base focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 font-mono tabular-nums"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-[#A3ADC2] pointer-events-none font-mono">
                Shares
              </span>
            </div>

            {/* Quick buttons */}
            <div className="flex items-center gap-1.5 flex-wrap pt-1 font-mono text-xs">
              {[1, 5, 10, 25].map((qty) => (
                <button
                  key={qty}
                  onClick={() => handleSetQuickQty(qty)}
                  className="px-2.5 py-1 rounded-lg glass-1 hover:border-white/[0.15] text-[#A3ADC2] hover:text-[#F2F5FB] transition-colors"
                >
                  +{qty}
                </button>
              ))}
              <button
                onClick={handleSetMax}
                className="px-3 py-1 rounded-lg glass-1 hover:border-[#3C7BEA]/45 text-[#6C9CF5] font-semibold transition-colors ml-auto"
              >
                Max
              </button>
            </div>
          </div>

          {/* Live Order Summary Box */}
          <div className="p-4 rounded-xl glass-2 border border-white/[0.06] space-y-2 text-xs font-mono">
            <div className="flex items-center justify-between text-[#A3ADC2]">
              <span>Price per share</span>
              <span className="text-[#F2F5FB] tabular-nums">
                {formatINR(currentStock.price, true)}
              </span>
            </div>

            <div className="flex items-center justify-between text-[#A3ADC2]">
              <span>Quantity</span>
              <span className="text-[#F2F5FB] tabular-nums">
                {isWholePositiveInteger ? numQuantity : 0}
              </span>
            </div>

            <div className="flex items-center justify-between text-[#A3ADC2]">
              <span>Simulated Fees</span>
              <span className="text-[#d4ff24]">₹0.00 (Zero Fee)</span>
            </div>

            <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-sm">
              <span className="text-[#F2F5FB] font-sans font-medium">Estimated Total</span>
              <span className="font-mono text-[#d4ff24] tabular-nums font-semibold">
                {formatINR(estimatedTotal, true)}
              </span>
            </div>

            <div className="pt-1 flex items-center justify-between text-[11px] text-[#A3ADC2]">
              <span>Cash After Trade</span>
              <span className="text-[#F2F5FB] tabular-nums">
                {formatINR(projectedCash)}
              </span>
            </div>

            {orderType === 'SELL' && currentHolding && isWholePositiveInteger && (
              <div className="pt-1 flex items-center justify-between text-[11px] text-[#A3ADC2]">
                <span>Estimated Realized P&amp;L</span>
                <span
                  className={`font-semibold tabular-nums ${
                    estimatedSellPnl >= 0 ? 'text-[#d4ff24]' : 'text-[#FF5C70]'
                  }`}
                >
                  {estimatedSellPnl >= 0 ? `+${formatINR(estimatedSellPnl)}` : `-${formatINR(Math.abs(estimatedSellPnl))}`}
                </span>
              </div>
            )}
          </div>

          {/* Validation Inline Message */}
          {!orderValidation.valid && quantityInput !== '' && (
            <div className="p-3 rounded-xl bg-[#FF5C70]/10 border border-[#FF5C70]/20 text-xs text-[#FF5C70] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
              <span>{orderValidation.message}</span>
            </div>
          )}

          {/* Primary Action Button */}
          <Button
            onClick={() => setIsConfirmOpen(true)}
            variant={orderType === 'BUY' ? 'primary' : 'danger'}
            size="lg"
            disabled={!orderValidation.valid}
            className="w-full font-semibold"
          >
            {orderType === 'BUY' ? 'Place Buy Order' : 'Place Sell Order'}
          </Button>
        </Card>

        {/* RIGHT COLUMN: HOLDINGS & ALLOCATION & TRANSACTIONS (7 COLS) */}
        <div className="lg:col-span-7 space-y-6">
          {/* A. HOLDINGS SECTION */}
          <Card hoverable={false} className="p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
              <div className="flex items-center gap-2">
                <h2 className="font-serif text-lg text-[#F2F5FB] flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-[#6C9CF5]" strokeWidth={1.5} />
                  Your Open Positions ({metrics.holdings.length})
                </h2>
              </div>
              <span className="text-xs font-mono text-[#A3ADC2]">
                Total: <strong className="text-[#F2F5FB] font-medium">{formatINR(metrics.holdingsValue)}</strong>
              </span>
            </div>

            {metrics.holdings.length === 0 ? (
              <div className="py-10 text-center flex flex-col items-center">
                <div className="w-12 h-12 rounded-2xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-center text-[#A3ADC2] mb-3">
                  <Briefcase className="w-5 h-5" strokeWidth={1.5} />
                </div>
                <h3 className="font-serif text-base text-[#F2F5FB] mb-1">
                  No active holdings
                </h3>
                <p className="text-xs text-[#A3ADC2] max-w-sm mb-4">
                  Select an equity from the ticket and place a paper order to start your simulated portfolio.
                </p>
                <button
                  onClick={() => {
                    setSelectedSymbol('RELIANCE');
                    setOrderType('BUY');
                    setQuantityInput('10');
                  }}
                  className="text-xs text-[#6C9CF5] hover:text-[#F2F5FB] font-mono transition-colors"
                >
                  Quick test: Pre-fill 10 shares of RELIANCE
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left text-xs whitespace-nowrap min-w-[620px]">
                  <thead className="bg-[#080B12]/90 border-b border-white/[0.06] text-[#A3ADC2] uppercase text-[10px] font-mono tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3">Symbol</th>
                      <th className="py-2.5 px-3 text-right">Qty</th>
                      <th className="py-2.5 px-3 text-right">Avg Price</th>
                      <th className="py-2.5 px-3 text-right">Current</th>
                      <th className="py-2.5 px-3 text-right">Value</th>
                      <th className="py-2.5 px-3 text-right">Today&apos;s P&amp;L</th>
                      <th className="py-2.5 px-3 text-right">Unrealized P&amp;L</th>
                      <th className="py-2.5 px-3 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.04]">
                    {metrics.holdings.map((holding) => {
                      const isHoldingPos = holding.unrealizedPnl >= 0;
                      const isTodayPos = (holding.todayPnl ?? 0) >= 0;
                      return (
                        <tr key={holding.symbol} className="hover:bg-[#1558c9]/[0.06] transition-colors">
                          <td className="py-3 px-3">
                            <button
                              type="button"
                              onClick={() => setSelectedSymbol(holding.symbol)}
                              className="flex flex-col text-left group"
                              title={`View ${holding.symbol} intraday candlestick chart`}
                            >
                              <span className="font-mono text-xs font-semibold text-[#F2F5FB] group-hover:text-[#6C9CF5] transition-colors">
                                {holding.symbol}
                              </span>
                              <span className="text-[10px] text-[#A3ADC2] truncate max-w-[140px]">
                                {holding.stockName}
                              </span>
                            </button>
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-[#F2F5FB]">
                            {holding.qty}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-[#A3ADC2]">
                            {formatINR(holding.avgPrice, true)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-[#F2F5FB]">
                            {formatINR(holding.currentPrice, true)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-medium text-[#F2F5FB]">
                            {formatINR(holding.value)}
                          </td>
                          <td className="py-3 px-3 text-right">
                            <div className="flex flex-col items-end font-mono">
                              <span
                                className={`font-medium tabular-nums ${
                                  isTodayPos ? 'text-[#22C55E]' : 'text-[#FF5C70]'
                                }`}
                              >
                                {isTodayPos
                                  ? `+${formatINR(holding.todayPnl ?? 0, true)}`
                                  : `-${formatINR(Math.abs(holding.todayPnl ?? 0), true)}`}
                              </span>
                              <span
                                className={`text-[10px] tabular-nums ${
                                  isTodayPos ? 'text-[#22C55E]/80' : 'text-[#FF5C70]/80'
                                }`}
                              >
                                {formatPercent(holding.todayPnlPercent ?? 0)}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right">
                            <div className="flex flex-col items-end font-mono">
                              <span
                                className={`font-medium tabular-nums ${
                                  isHoldingPos ? 'text-[#d4ff24]' : 'text-[#FF5C70]'
                                }`}
                              >
                                {isHoldingPos ? `+${formatINR(holding.unrealizedPnl)}` : formatINR(holding.unrealizedPnl)}
                              </span>
                              <span
                                className={`text-[10px] tabular-nums ${
                                  isHoldingPos ? 'text-[#d4ff24]/80' : 'text-[#FF5C70]/80'
                                }`}
                              >
                                {formatPercent(holding.unrealizedPnlPercent)}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openOrderModal('BUY', holding.symbol)}
                                className="px-2.5 py-1 rounded-lg text-xs font-mono bg-[#22C55E]/12 hover:bg-[#22C55E]/22 text-[#22C55E] border border-[#22C55E]/25 transition-all"
                              >
                                Buy
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSelectHoldingToSell(holding.symbol)}
                                className="px-2.5 py-1 rounded-lg text-xs font-mono bg-[#FF5C70]/10 hover:bg-[#FF5C70]/20 text-[#FF5C70] border border-[#FF5C70]/20 transition-all"
                              >
                                Sell
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* B. ALLOCATION MINI DONUT */}
          {metrics.hasHoldings && (
            <Card hoverable={false} className="p-6">
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/[0.06]">
                <h3 className="font-serif text-base text-[#F2F5FB] flex items-center gap-2">
                  <PieIcon className="w-4 h-4 text-[#6C9CF5]" strokeWidth={1.5} />
                  Portfolio Holdings Allocation
                </h3>
                <span className="text-[10px] text-[#A3ADC2] font-mono">By Value</span>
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
                        innerRadius={45}
                        outerRadius={68}
                        paddingAngle={3}
                        stroke="#030407"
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
                    <span className="text-[10px] text-[#A3ADC2] font-mono">Holdings</span>
                    <span className="font-serif text-lg text-[#F2F5FB]">
                      {metrics.holdings.length}
                    </span>
                  </div>
                </div>

                {/* Legend list */}
                <div className="w-full sm:flex-1 grid grid-cols-2 gap-2 max-h-36 overflow-y-auto pr-1">
                  {metrics.holdings.map((h, idx) => (
                    <div
                      key={h.symbol}
                      className="p-2 rounded-lg glass-1 border border-white/[0.06] flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-1.5 truncate">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{
                            backgroundColor:
                              ALLOCATION_COLORS[idx % ALLOCATION_COLORS.length],
                          }}
                        />
                        <span className="font-mono text-xs text-[#F2F5FB] truncate">
                          {h.symbol}
                        </span>
                      </div>
                      <span className="text-[#A3ADC2] font-mono text-[11px]">
                        {h.allocationPercent}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          )}

          {/* B2. PROFESSIONAL ORDER HISTORY & PENDING ORDERS */}
          <OrderHistorySection
            orders={metrics.orders || []}
            onCancelOrder={handleCancelOrder}
            isSubmitting={isSubmitting}
          />

          {/* C. TRANSACTION HISTORY SECTION */}
          <Card hoverable={false} className="p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
              <div className="flex items-center gap-2">
                <h3 className="font-serif text-base text-[#F2F5FB] flex items-center gap-2">
                  <History className="w-4 h-4 text-[#6C9CF5]" strokeWidth={1.5} />
                  Simulated Trade Log ({metrics.transactions.length})
                </h3>
              </div>

              {/* All / Buy / Sell segmented control */}
              <div className="flex items-center p-1 rounded-xl bg-white/[0.03] border border-white/[0.06] text-xs font-mono">
                {['ALL', 'BUY', 'SELL'].map((type) => (
                  <button
                    key={type}
                    onClick={() => setTxFilter(type)}
                    className={`px-2.5 py-1 rounded-lg transition-all ${
                      txFilter === type
                        ? 'bg-[#1558c9]/22 text-[#F2F5FB] border border-[#3C7BEA]/35 shadow-sm font-semibold'
                        : 'text-[#A3ADC2] hover:text-[#F2F5FB]'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            {filteredTransactions.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#A3ADC2] font-mono">
                No simulated transactions recorded yet. Completed orders appear here with timestamped execution prices.
              </div>
            ) : (
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left text-xs whitespace-nowrap min-w-[620px]">
                  <thead className="bg-[#080B12]/90 border-b border-white/[0.06] text-[#A3ADC2] uppercase text-[10px] font-mono tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3">Date / Time</th>
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3">Equity</th>
                      <th className="py-2.5 px-3 text-right">Shares</th>
                      <th className="py-2.5 px-3 text-right">Exec Price</th>
                      <th className="py-2.5 px-3 text-right">Total Flow</th>
                      <th className="py-2.5 px-3 text-right">Realized P&amp;L</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.04]">
                    {filteredTransactions.map((tx) => {
                      const isBuy = tx.type === 'BUY';
                      const dateStr = new Date(tx.timestamp).toLocaleString('en-IN', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      });

                      return (
                        <tr key={tx.id} className="hover:bg-[#1558c9]/[0.06] transition-colors">
                          <td className="py-2.5 px-3 text-[#A3ADC2] font-mono text-[11px]">
                            {dateStr}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`text-[10px] font-mono font-medium px-2 py-0.5 rounded ${
                                isBuy
                                  ? 'bg-[#d4ff24]/15 text-[#d4ff24]'
                                  : 'bg-[#FF5C70]/15 text-[#FF5C70]'
                              }`}
                            >
                              {tx.type}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono font-semibold text-[#F2F5FB]">
                            {tx.symbol}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-[#F2F5FB]">
                            {tx.qty}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-[#A3ADC2]">
                            {formatINR(tx.price, true)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-medium text-[#F2F5FB]">
                            {formatINR(tx.total, true)}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            {!isBuy && typeof tx.realizedPnl === 'number' ? (
                              <span
                                className={`font-mono font-medium ${
                                  tx.realizedPnl >= 0 ? 'text-[#d4ff24]' : 'text-[#FF5C70]'
                                }`}
                              >
                                {tx.realizedPnl >= 0
                                  ? `+${formatINR(tx.realizedPnl, true)}`
                                  : formatINR(tx.realizedPnl, true)}
                              </span>
                            ) : (
                              <span className="text-[#6B7690] font-mono">—</span>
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

          {/* D. PERSONAL TRADE JOURNAL SECTION */}
          <TradeJournalSection />
        </div>
      </div>

      {/* PROFESSIONAL BUY / SELL ORDER EXECUTION MODAL (MARKET & LIMIT) */}
      {orderModal.isOpen && (
        <OrderExecutionModal
          key={`${orderModal.symbol}-${orderModal.side}-${orderModal.nonce}`}
          isOpen={orderModal.isOpen}
          onClose={() => setOrderModal((prev) => ({ ...prev, isOpen: false }))}
          side={orderModal.side}
          stock={STOCKS.find((s) => s.symbol === orderModal.symbol) || currentStock}
          holding={
            metrics.holdings.find(
              (h) => h.symbol.toUpperCase() === orderModal.symbol.toUpperCase()
            ) || null
          }
          metrics={metrics}
          isSubmitting={isSubmitting}
          onExecuteOrder={handleExecuteModalOrder}
          initialQty={orderModal.initialQty}
        />
      )}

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
          <p className="text-[#A3ADC2]">
            Please review the details of your simulated trade before executing:
          </p>

          <div className="p-4 rounded-xl glass-2 border border-white/[0.06] space-y-2.5 font-mono text-xs">
            <div className="flex justify-between">
              <span className="text-[#A3ADC2]">Order Action:</span>
              <span className={`font-semibold ${orderType === 'BUY' ? 'text-[#d4ff24]' : 'text-[#FF5C70]'}`}>
                {orderType} {numQuantity} {currentStock.symbol}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-[#A3ADC2]">Company:</span>
              <span className="text-[#F2F5FB] font-sans">{currentStock.name}</span>
            </div>

            <div className="flex justify-between">
              <span className="text-[#A3ADC2]">Execution Price:</span>
              <span className="text-[#F2F5FB]">{formatINR(currentStock.price, true)}</span>
            </div>

            <div className="flex justify-between">
              <span className="text-[#A3ADC2]">Commission &amp; Taxes:</span>
              <span className="text-[#d4ff24]">₹0.00 (Demo Sandbox)</span>
            </div>

            <div className="pt-2 border-t border-white/[0.06] flex justify-between font-semibold text-sm">
              <span className="text-[#F2F5FB] font-sans font-medium">Total Transaction:</span>
              <span className="text-[#d4ff24] tabular-nums">
                {formatINR(estimatedTotal, true)}
              </span>
            </div>
          </div>

          <p className="text-[11px] text-[#6B7690] italic font-mono">
            Simulated immediate settlement using latest NSE session snapshot prices.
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
        <div className="space-y-3 text-xs sm:text-sm text-[#A3ADC2]">
          <div className="p-3 rounded-xl bg-[#FF5C70]/10 border border-[#FF5C70]/20 text-[#FF5C70] flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 shrink-0 text-[#FF5C70]" strokeWidth={1.5} />
            <div>
              <p className="font-semibold text-[#F2F5FB]">Are you sure you want to reset?</p>
              <p className="text-xs text-[#A3ADC2] mt-0.5">
                This will erase all active holdings, transaction histories, and chart snapshots. Your virtual cash balance will be restored to ₹10,00,000.
              </p>
            </div>
          </div>
          <p className="text-[#6B7690] text-xs font-mono">
            This action cannot be undone. All local storage records for this demo wallet will be re-initialized.
          </p>
        </div>
      </Modal>
    </div>
  );
}

export default Trading;
