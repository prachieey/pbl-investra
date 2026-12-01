import crypto from 'node:crypto';
import express from 'express';
import bcrypt from 'bcryptjs';
import { User, EXPERIENCE_LEVELS } from '../models/User.js';
import { getOrCreateWorkspace } from '../models/UserWorkspace.js';
import {
  signAuthToken,
  setAuthCookie,
  clearAuthCookie,
  extractToken,
  getJwtSecret,
  requireAuth,
  rateLimitAuth,
} from '../middleware/auth.js';
import {
  resolveAppBaseUrl,
  sendRegistrationVerificationEmail,
} from '../services/emailService.js';
import jwt from 'jsonwebtoken';

const router = express.Router();
const BCRYPT_ROUNDS = 12;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VERIFICATION_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const RESEND_COOLDOWN_MS = 30 * 1000; // 30 seconds

export const REGISTRATION_WELCOME_MESSAGE =
  'Thank you for registering with Investra! Your account has been created successfully. Welcome to Investra.';

export function hashVerificationToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

export function generateVerificationTokenPair() {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashVerificationToken(rawToken);
  const expiresAt = new Date(Date.now() + VERIFICATION_TOKEN_TTL_MS);
  return { rawToken, tokenHash, expiresAt };
}

function validatePasswordStrength(password) {
  if (typeof password !== 'string' || !password) {
    return 'Password is required.';
  }
  if (password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (password.length > 128) {
    return 'Password must be 128 characters or fewer.';
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include at least one letter and one number.';
  }
  return null;
}

/**
 * POST /api/auth/signup
 * Registers a real user in MongoDB, hashes password with bcrypt, generates email verification token,
 * and dispatches the Investra confirmation + verification email.
 */
router.post('/signup', rateLimitAuth, async (req, res, next) => {
  try {
    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const rawEmail =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = req.body?.password;
    const rawExperience = req.body?.experienceLevel;

    const fieldErrors = {};

    if (!rawName) {
      fieldErrors.name = 'Full name is required.';
    } else if (rawName.length < 2) {
      fieldErrors.name = 'Full name must be at least 2 characters.';
    } else if (rawName.length > 60) {
      fieldErrors.name = 'Full name must be 60 characters or fewer.';
    }

    if (!rawEmail) {
      fieldErrors.email = 'Email address is required.';
    } else if (!EMAIL_REGEX.test(rawEmail)) {
      fieldErrors.email = 'Please enter a valid email address.';
    } else if (rawEmail.endsWith('@investra.sandbox')) {
      fieldErrors.email = 'Reserved sandbox domain cannot be used for real accounts.';
    }

    const passwordError = validatePasswordStrength(password);
    if (passwordError) {
      fieldErrors.password = passwordError;
    }

    const experienceLevel = EXPERIENCE_LEVELS.includes(rawExperience)
      ? rawExperience
      : 'Beginner';

    if (Object.keys(fieldErrors).length > 0) {
      const firstError = Object.values(fieldErrors)[0];
      return res.status(400).json({
        ok: false,
        error: firstError,
        errors: fieldErrors,
      });
    }

    const existing = await User.findOne({ email: rawEmail }).lean();
    if (existing) {
      return res.status(409).json({
        ok: false,
        error: 'An account with this email already exists. Please sign in instead.',
        errors: { email: 'An account with this email already exists.' },
      });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const { rawToken, tokenHash, expiresAt } = generateVerificationTokenPair();

    const user = await User.create({
      name: rawName,
      email: rawEmail,
      passwordHash,
      experienceLevel,
      isEmailVerified: false,
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpiresAt: expiresAt,
      lastVerificationEmailSentAt: new Date(),
      lastLoginAt: new Date(),
    });

    const workspace = await getOrCreateWorkspace(user._id);
    const sessionJwt = signAuthToken(user._id);
    setAuthCookie(res, sessionJwt);

    const baseUrl = resolveAppBaseUrl(req);
    const verificationUrl = `${baseUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;
    const emailDelivery = await sendRegistrationVerificationEmail({
      name: user.name,
      email: user.email,
      verificationUrl,
    });

    return res.status(201).json({
      ok: true,
      message: REGISTRATION_WELCOME_MESSAGE,
      user: user.toPublicJSON(),
      workspace: workspace.toClientJSON(),
      emailDelivery,
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({
        ok: false,
        error: 'An account with this email already exists. Please sign in instead.',
        errors: { email: 'An account with this email already exists.' },
      });
    }
    return next(err);
  }
});

/**
 * Shared handler for GET /api/auth/verify-email?token=... and POST /api/auth/verify-email
 */
async function handleVerifyEmail(req, res, next) {
  try {
    const rawToken =
      typeof req.query?.token === 'string' && req.query.token.trim()
        ? req.query.token.trim()
        : typeof req.body?.token === 'string' && req.body.token.trim()
        ? req.body.token.trim()
        : '';

    if (!rawToken || rawToken.length < 16) {
      return res.status(400).json({
        ok: false,
        code: 'INVALID_TOKEN',
        error: 'This verification link is invalid or incomplete.',
      });
    }

    const tokenHash = hashVerificationToken(rawToken);
    const user = await User.findOne({ emailVerificationTokenHash: tokenHash }).select(
      '+emailVerificationTokenHash +emailVerificationExpiresAt'
    );

    if (!user) {
      return res.status(400).json({
        ok: false,
        code: 'INVALID_TOKEN',
        error: 'This verification link is invalid or has already been used.',
      });
    }

    if (
      !user.emailVerificationExpiresAt ||
      user.emailVerificationExpiresAt.getTime() < Date.now()
    ) {
      return res.status(410).json({
        ok: false,
        code: 'EXPIRED_TOKEN',
        email: user.email,
        error:
          'This verification link has expired. Please request a new verification email below.',
      });
    }

    user.isEmailVerified = true;
    user.emailVerifiedAt = new Date();
    user.emailVerificationTokenHash = null;
    user.emailVerificationExpiresAt = null;
    await user.save();

    return res.status(200).json({
      ok: true,
      message: 'Your email address has been verified! Your Investra account is now fully verified.',
      user: user.toPublicJSON(),
    });
  } catch (err) {
    return next(err);
  }
}

router.get('/verify-email', handleVerifyEmail);
router.post('/verify-email', handleVerifyEmail);

/**
 * POST /api/auth/resend-verification
 * Generates a fresh 24-hour verification token and sends a new confirmation/verification email.
 * Works either via active session cookie OR by supplying { email }.
 */
router.post('/resend-verification', rateLimitAuth, async (req, res, next) => {
  try {
    let user = null;

    // 1. Check if caller provided an email explicitly
    const rawEmail =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';

    if (rawEmail && EMAIL_REGEX.test(rawEmail)) {
      user = await User.findOne({ email: rawEmail }).select(
        '+emailVerificationTokenHash +emailVerificationExpiresAt +lastVerificationEmailSentAt'
      );
    } else {
      // 2. Otherwise check active session cookie
      const token = extractToken(req);
      if (token) {
        try {
          const decoded = jwt.verify(token, getJwtSecret(), {
            issuer: 'investra-api',
            audience: 'investra-web',
          });
          if (decoded?.sub) {
            user = await User.findById(decoded.sub).select(
              '+emailVerificationTokenHash +emailVerificationExpiresAt +lastVerificationEmailSentAt'
            );
          }
        } catch {
          // ignore expired/invalid cookie here
        }
      }
    }

    if (!user) {
      if (!rawEmail) {
        return res.status(400).json({
          ok: false,
          error: 'Please provide your registered email address or sign in first.',
        });
      }
      return res.status(404).json({
        ok: false,
        error: 'No registered Investra account was found for that email address.',
      });
    }

    if (user.isEmailVerified) {
      return res.status(200).json({
        ok: true,
        alreadyVerified: true,
        message: 'Your email address is already verified.',
        user: user.toPublicJSON(),
      });
    }

    if (user.lastVerificationEmailSentAt) {
      const elapsed = Date.now() - user.lastVerificationEmailSentAt.getTime();
      if (elapsed < RESEND_COOLDOWN_MS) {
        const waitSec = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
        return res.status(429).json({
          ok: false,
          retryAfterSeconds: waitSec,
          error: `Please wait ${waitSec}s before requesting another verification email.`,
        });
      }
    }

    const { rawToken, tokenHash, expiresAt } = generateVerificationTokenPair();
    user.emailVerificationTokenHash = tokenHash;
    user.emailVerificationExpiresAt = expiresAt;
    user.lastVerificationEmailSentAt = new Date();
    await user.save();

    const baseUrl = resolveAppBaseUrl(req);
    const verificationUrl = `${baseUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;
    const emailDelivery = await sendRegistrationVerificationEmail({
      name: user.name,
      email: user.email,
      verificationUrl,
    });

    return res.status(200).json({
      ok: true,
      alreadyVerified: false,
      message: emailDelivery.sent
        ? `A new verification link has been sent to ${user.email}.`
        : emailDelivery.message,
      emailDelivery,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/auth/login
 * Authenticates credentials against MongoDB bcrypt hash and sets HTTP-only JWT cookie.
 */
router.post('/login', rateLimitAuth, async (req, res, next) => {
  try {
    const rawEmail =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!rawEmail || !password) {
      return res.status(400).json({
        ok: false,
        error: 'Please enter both your email address and password.',
      });
    }

    const user = await User.findOne({ email: rawEmail }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({
        ok: false,
        error: 'Invalid email or password.',
      });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({
        ok: false,
        error: 'Invalid email or password.',
      });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const workspace = await getOrCreateWorkspace(user._id);
    const token = signAuthToken(user._id);
    setAuthCookie(res, token);

    return res.status(200).json({
      ok: true,
      user: user.toPublicJSON(),
      workspace: workspace.toClientJSON(),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/auth/logout
 * Clears HTTP-only authentication cookie.
 */
router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  return res.status(200).json({ ok: true });
});

/**
 * GET /api/auth/me
 * Validates active session cookie on page load/refresh and returns fresh user + workspace.
 */
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      clearAuthCookie(res);
      return res.status(401).json({
        ok: false,
        error: 'Account no longer exists. Please sign in again.',
      });
    }

    const workspace = await getOrCreateWorkspace(user._id);
    return res.status(200).json({
      ok: true,
      user: user.toPublicJSON(),
      workspace: workspace.toClientJSON(),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/auth/profile
 * Updates authenticated user's profile fields in MongoDB.
 */
router.patch('/profile', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      clearAuthCookie(res);
      return res.status(401).json({ ok: false, error: 'Session invalid.' });
    }

    const fieldErrors = {};
    if (req.body?.name !== undefined) {
      const trimmed = typeof req.body.name === 'string' ? req.body.name.trim() : '';
      if (trimmed.length < 2 || trimmed.length > 60) {
        fieldErrors.name = 'Full name must be between 2 and 60 characters.';
      } else {
        user.name = trimmed;
      }
    }

    if (req.body?.experienceLevel !== undefined) {
      if (!EXPERIENCE_LEVELS.includes(req.body.experienceLevel)) {
        fieldErrors.experienceLevel = 'Please select a valid experience level.';
      } else {
        user.experienceLevel = req.body.experienceLevel;
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      return res.status(400).json({
        ok: false,
        error: Object.values(fieldErrors)[0],
        errors: fieldErrors,
      });
    }

    await user.save();
    return res.status(200).json({
      ok: true,
      user: user.toPublicJSON(),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/auth/change-password
 * Updates authenticated user's password after verifying current password.
 */
router.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!currentPassword) {
      return res.status(400).json({
        ok: false,
        error: 'Current password is required.',
      });
    }

    const strengthError = validatePasswordStrength(newPassword);
    if (strengthError) {
      return res.status(400).json({
        ok: false,
        error: strengthError,
      });
    }

    const user = await User.findById(req.userId).select('+passwordHash');
    if (!user) {
      clearAuthCookie(res);
      return res.status(401).json({ ok: false, error: 'Session invalid.' });
    }

    const validCurrent = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!validCurrent) {
      return res.status(401).json({
        ok: false,
        error: 'Current password is incorrect.',
      });
    }

    user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await user.save();

    return res.status(200).json({
      ok: true,
      message: 'Password updated successfully.',
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
