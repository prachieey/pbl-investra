/**
 * Portfolio & Paper Trading Routes (`backend/src/routes/portfolioRoutes.js`)
 *
 * Mounted at: `/api/portfolio` in `backend/src/server.js`
 * Every route here is protected by `requireAuth` (requires a valid JWT session).
 */

import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  getPortfolio,
  getTransactions,
  getOrders,
  cancelOrder,
  getPortfolioPerformance,
  buyStock,
  sellStock,
  resetPortfolio,
  computePortfolioSummary,
} from '../controllers/portfolioController.js';

const router = express.Router();

// Protect all paper-trading endpoints with JWT authentication
router.use(requireAuth);

router.get('/', getPortfolio);
router.get('/performance', getPortfolioPerformance);
router.get('/transactions', getTransactions);
router.get('/orders', getOrders);
router.post('/orders/:orderId/cancel', cancelOrder);
router.post('/buy', buyStock);
router.post('/sell', sellStock);
router.post('/reset', resetPortfolio);

export { computePortfolioSummary };
export default router;
