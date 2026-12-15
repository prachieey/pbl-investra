/**
 * Professional Order History Section (`src/components/trading/OrderHistorySection.jsx`)
 *
 * Displays all paper-trading orders (MARKET & LIMIT) with:
 *   - Unique Order ID, Stock Name & Symbol, Side (BUY/SELL), Order Type, Quantity,
 *     Order/Execution Price, Total Amount, IST Timestamp, Status Badge (FILLED / PENDING / CANCELLED / REJECTED)
 *   - Filter controls: ALL, BUY, SELL, FILLED, PENDING, CANCELLED
 *   - One-click Cancel action for PENDING limit orders
 */

import React, { useState, useMemo } from 'react';
import { ClipboardList, XCircle } from 'lucide-react';
import Card from '../ui/Card.jsx';
import { formatINR } from '../../utils/format.js';

const ORDER_FILTERS = ['ALL', 'BUY', 'SELL', 'FILLED', 'PENDING', 'CANCELLED'];

const STATUS_BADGE_STYLES = {
  FILLED: 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/30',
  PENDING: 'bg-[#F5B84B]/15 text-[#F5B84B] border-[#F5B84B]/35',
  CANCELLED: 'bg-white/[0.06] text-[#A3ADC2] border-white/[0.12]',
  REJECTED: 'bg-[#FF5C70]/15 text-[#FF5C70] border-[#FF5C70]/30',
};

function formatOrderIst(order) {
  if (order.createdAtIst) return order.createdAtIst;
  const raw = order.createdAt || order.timestamp;
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return (
    new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(d) + ' IST'
  );
}

export function OrderHistorySection({ orders = [], onCancelOrder, isSubmitting = false }) {
  const [filter, setFilter] = useState('ALL');
  const [cancellingId, setCancellingId] = useState(null);

  const pendingCount = useMemo(
    () => orders.filter((o) => o?.status === 'PENDING').length,
    [orders]
  );

  const filteredOrders = useMemo(() => {
    if (filter === 'ALL') return orders;
    if (filter === 'BUY' || filter === 'SELL') {
      return orders.filter((o) => o.side === filter);
    }
    return orders.filter((o) => o.status === filter);
  }, [orders, filter]);

  const handleCancel = async (orderId) => {
    if (!onCancelOrder || cancellingId) return;
    setCancellingId(orderId);
    try {
      await onCancelOrder(orderId);
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <Card hoverable={false} className="p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h3 className="font-serif text-base sm:text-lg text-[#F2F5FB] flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-[#6C9CF5]" strokeWidth={1.6} />
            Order Book &amp; History ({orders.length})
          </h3>
          {pendingCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-[#F5B84B]/15 border border-[#F5B84B]/35 text-[10px] font-mono font-semibold text-[#F5B84B]">
              {pendingCount} Pending
            </span>
          )}
        </div>

        {/* Filter Pills: ALL | BUY | SELL | FILLED | PENDING | CANCELLED */}
        <div className="flex items-center p-1 rounded-xl bg-white/[0.03] border border-white/[0.07] text-[11px] font-mono flex-wrap gap-0.5">
          {ORDER_FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-2.5 py-1 rounded-lg transition-all ${
                filter === f
                  ? 'bg-[#1558c9]/25 text-[#F2F5FB] border border-[#3C7BEA]/40 font-semibold'
                  : 'text-[#A3ADC2] hover:text-[#F2F5FB]'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {filteredOrders.length === 0 ? (
        <div className="py-8 text-center text-xs text-[#A3ADC2] font-mono">
          {orders.length === 0
            ? 'No orders placed yet. Click BUY or SELL above to place a Market or Limit order.'
            : `No orders match the "${filter}" filter.`}
        </div>
      ) : (
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left text-xs whitespace-nowrap min-w-[820px]">
            <thead className="bg-[#080B12]/90 border-b border-white/[0.06] text-[#A3ADC2] uppercase text-[10px] font-mono tracking-wider">
              <tr>
                <th className="py-2.5 px-3">Order ID</th>
                <th className="py-2.5 px-3">Stock</th>
                <th className="py-2.5 px-3">Side</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3 text-right">Qty</th>
                <th className="py-2.5 px-3 text-right">Order Price</th>
                <th className="py-2.5 px-3 text-right">Total</th>
                <th className="py-2.5 px-3">Time (IST)</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {filteredOrders.map((order) => {
                const isBuy = order.side === 'BUY';
                const statusStyle =
                  STATUS_BADGE_STYLES[order.status] || STATUS_BADGE_STYLES.CANCELLED;

                return (
                  <tr
                    key={order.orderId}
                    className="hover:bg-[#1558c9]/[0.06] transition-colors"
                    title={order.statusReason || ''}
                  >
                    <td className="py-2.5 px-3 font-mono text-[11px] text-[#6C9CF5]">
                      {order.orderId}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex flex-col">
                        <span className="font-mono font-semibold text-[#F2F5FB]">
                          {order.symbol}
                        </span>
                        <span className="text-[10px] text-[#8A94AB] truncate max-w-[130px]">
                          {order.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded ${
                          isBuy
                            ? 'bg-[#22C55E]/15 text-[#22C55E]'
                            : 'bg-[#FF5C70]/15 text-[#FF5C70]'
                        }`}
                      >
                        {order.side}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-[#A3ADC2]">
                      {order.orderType}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-[#F2F5FB] tabular-nums">
                      {order.qty}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-[#F2F5FB] tabular-nums">
                      {formatINR(order.executionPrice ?? order.orderPrice, true)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-medium text-[#F2F5FB] tabular-nums">
                      {formatINR(order.totalAmount, true)}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[10px] text-[#A3ADC2] tabular-nums">
                      {formatOrderIst(order)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full border font-mono text-[10px] font-semibold ${statusStyle}`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {order.status === 'PENDING' ? (
                        <button
                          type="button"
                          disabled={isSubmitting || cancellingId === order.orderId}
                          onClick={() => handleCancel(order.orderId)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FF5C70]/12 hover:bg-[#FF5C70]/22 border border-[#FF5C70]/30 text-[10px] font-mono font-semibold text-[#FF5C70] transition-colors disabled:opacity-50"
                        >
                          <XCircle className="w-3 h-3" strokeWidth={1.6} />
                          {cancellingId === order.orderId ? 'Cancelling...' : 'Cancel'}
                        </button>
                      ) : (
                        <span className="text-[#6B7690] font-mono text-[11px]">—</span>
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
  );
}

export default OrderHistorySection;
