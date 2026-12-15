/**
 * UserWorkspace Database Model (`backend/src/models/UserWorkspace.js`)
 *
 * Purpose:
 *   Stores all per-user application data in a single isolated MongoDB document linked
 *   1-to-1 with a `User` via `userId`:
 *   - `portfolio`: virtual cash (starts at ₹10,00,000), current stock holdings, trade transactions, and equity snapshots
 *   - `watchlist`: starred NSE stock symbols
 *   - `compareSymbols`: up to 3 stock symbols selected for side-by-side comparison
 *   - `tradeJournal`: user's personal trade rationales and market notes
 *   - `finfluencerProfiles` & `finfluencerCalls`: user-entered finfluencer directory and tracked calls
 */

import mongoose from 'mongoose';

export const INITIAL_USER_CASH = 1000000;

const holdingSchema = new mongoose.Schema(
  {
    symbol: { type: String, required: true, uppercase: true, trim: true },
    qty: { type: Number, required: true, min: 1 },
    avgPrice: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const transactionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    orderId: { type: String, default: null },
    orderType: { type: String, enum: ['MARKET', 'LIMIT'], default: 'MARKET' },
    timestamp: { type: String, required: true },
    type: { type: String, enum: ['BUY', 'SELL'], required: true },
    symbol: { type: String, required: true, uppercase: true, trim: true },
    name: { type: String, default: '' },
    qty: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    realizedPnl: { type: Number },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true },
    clientRequestId: { type: String, default: null },
    side: { type: String, enum: ['BUY', 'SELL'], required: true },
    orderType: { type: String, enum: ['MARKET', 'LIMIT'], default: 'MARKET', required: true },
    symbol: { type: String, required: true, uppercase: true, trim: true },
    name: { type: String, default: '' },
    qty: { type: Number, required: true, min: 1 },
    limitPrice: { type: Number, default: null },
    executionPrice: { type: Number, default: null },
    orderPrice: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    charges: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['FILLED', 'PENDING', 'CANCELLED', 'REJECTED'],
      required: true,
    },
    statusReason: { type: String, default: '' },
    realizedPnl: { type: Number, default: null },
    priceSource: { type: String, default: 'Yahoo Finance (NSE / NSI)' },
    dataType: { type: String, default: 'DELAYED' },
    createdAt: { type: String, required: true },
    createdAtIst: { type: String, default: '' },
    executedAt: { type: String, default: null },
    executedAtIst: { type: String, default: null },
    cancelledAt: { type: String, default: null },
  },
  { _id: false }
);

const snapshotSchema = new mongoose.Schema(
  {
    timestamp: { type: String, required: true },
    totalValue: { type: Number, required: true },
  },
  { _id: false }
);

const journalEntrySchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    timestamp: { type: String, required: true },
    symbol: { type: String, uppercase: true, trim: true, default: 'GENERAL' },
    sentiment: {
      type: String,
      enum: ['Bullish', 'Neutral', 'Bearish'],
      default: 'Neutral',
    },
    tradeType: {
      type: String,
      enum: ['BUY', 'SELL', 'OBSERVATION'],
      default: 'OBSERVATION',
    },
    notes: { type: String, required: true, maxlength: 600 },
  },
  { _id: false }
);

const userWorkspaceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    portfolio: {
      cash: { type: Number, default: INITIAL_USER_CASH, min: 0 },
      holdings: { type: [holdingSchema], default: [] },
      transactions: { type: [transactionSchema], default: [] },
      orders: { type: [orderSchema], default: [] },
      snapshots: {
        type: [snapshotSchema],
        default: () => [
          {
            timestamp: new Date().toISOString(),
            totalValue: INITIAL_USER_CASH,
          },
        ],
      },
    },
    watchlist: {
      type: [String],
      default: [],
    },
    compareSymbols: {
      type: [String],
      default: [],
    },
    tradeJournal: {
      type: [journalEntrySchema],
      default: [],
    },
    finfluencerProfiles: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    finfluencerCalls: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
  },
  {
    timestamps: true,
    minimize: false,
  }
);

userWorkspaceSchema.methods.toClientJSON = function toClientJSON() {
  return {
    portfolio: {
      cash: typeof this.portfolio?.cash === 'number' ? this.portfolio.cash : INITIAL_USER_CASH,
      holdings: Array.isArray(this.portfolio?.holdings) ? this.portfolio.holdings : [],
      transactions: Array.isArray(this.portfolio?.transactions) ? this.portfolio.transactions : [],
      orders: Array.isArray(this.portfolio?.orders) ? this.portfolio.orders : [],
      snapshots:
        Array.isArray(this.portfolio?.snapshots) && this.portfolio.snapshots.length > 0
          ? this.portfolio.snapshots
          : [{ timestamp: new Date().toISOString(), totalValue: INITIAL_USER_CASH }],
    },
    watchlist: Array.isArray(this.watchlist) ? this.watchlist : [],
    compareSymbols: Array.isArray(this.compareSymbols) ? this.compareSymbols : [],
    tradeJournal: Array.isArray(this.tradeJournal) ? this.tradeJournal : [],
    finfluencerProfiles: Array.isArray(this.finfluencerProfiles) ? this.finfluencerProfiles : [],
    finfluencerCalls: Array.isArray(this.finfluencerCalls) ? this.finfluencerCalls : [],
  };
};

export async function getOrCreateWorkspace(userId) {
  let workspace = await UserWorkspace.findOne({ userId });
  if (!workspace) {
    workspace = await UserWorkspace.create({
      userId,
      portfolio: {
        cash: INITIAL_USER_CASH,
        holdings: [],
        transactions: [],
        orders: [],
        snapshots: [{ timestamp: new Date().toISOString(), totalValue: INITIAL_USER_CASH }],
      },
      watchlist: [],
      compareSymbols: [],
      tradeJournal: [],
      finfluencerProfiles: [],
      finfluencerCalls: [],
    });
  }
  return workspace;
}

export const UserWorkspace =
  mongoose.models.UserWorkspace || mongoose.model('UserWorkspace', userWorkspaceSchema);

export default UserWorkspace;
