import express from 'express';
import { analyzeFinfluencerClaim } from '../services/claimAnalyzer.js';

const router = express.Router();

/**
 * POST /api/claims/analyze
 * Deterministic rule-based Finfluencer Claim Analyzer with historical market data verification.
 */
router.post('/analyze', (req, res, next) => {
  try {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const symbol = typeof req.body?.symbol === 'string' ? req.body.symbol.trim() : '';
    const callDate = typeof req.body?.callDate === 'string' ? req.body.callDate.trim() : '';

    if (!text) {
      return res.status(400).json({
        ok: false,
        error: 'Please paste a finfluencer claim, post, or transcript to analyze.',
      });
    }

    if (text.length < 8) {
      return res.status(400).json({
        ok: false,
        error: 'Claim text is too short. Please enter at least 8 characters.',
      });
    }

    if (text.length > 3000) {
      return res.status(400).json({
        ok: false,
        error: 'Claim text must be 3,000 characters or fewer.',
      });
    }

    const analysis = analyzeFinfluencerClaim({ text, symbol, callDate });

    return res.status(200).json({
      ok: true,
      analysis,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
