/**
 * Auth Routes (`backend/src/routes/authRoutes.js`)
 *
 * Mounted at: `/api/auth` in `backend/src/server.js`
 * Maps authentication and account management endpoints to `authController.js`.
 */

import express from 'express';
import { requireAuth, rateLimitAuth } from '../middleware/auth.js';
import {
  signup,
  verifyEmail,
  resendVerification,
  login,
  logout,
  getMe,
  updateProfile,
  changePassword,
  REGISTRATION_WELCOME_MESSAGE,
  hashVerificationToken,
  generateVerificationTokenPair,
} from '../controllers/authController.js';

const router = express.Router();

// Public authentication endpoints (rate-limited to prevent brute-force / spam)
router.post('/signup', rateLimitAuth, signup);
router.post('/register', rateLimitAuth, signup);
router.post('/login', rateLimitAuth, login);
router.post('/logout', logout);

// Email verification endpoints
router.get('/verify-email', verifyEmail);
router.post('/verify-email', verifyEmail);
router.post('/resend-verification', rateLimitAuth, resendVerification);

// Protected account endpoints (require valid HTTP-only JWT cookie)
router.get('/me', requireAuth, getMe);
router.patch('/profile', requireAuth, updateProfile);
router.post('/change-password', requireAuth, changePassword);

export {
  REGISTRATION_WELCOME_MESSAGE,
  hashVerificationToken,
  generateVerificationTokenPair,
};
export default router;
