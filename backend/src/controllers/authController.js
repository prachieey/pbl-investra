/**
 * Auth Controller (`backend/src/controllers/authController.js`)
 *
 * Purpose:
 *   Handles all user authentication and account management business logic:
 *   - User registration (signup) with bcrypt password hashing and email verification
 *   - Email verification & resend verification link
 *   - User login with password check and HTTP-only JWT cookie creation
 *   - Session restoration (/me), logout, profile updates, and password changes
 *
 * Security notes:
 *   - Passwords are NEVER stored in plain text — we hash them with bcrypt (12 salt rounds).
 *   - Email verification tokens are stored as SHA-256 hashes in MongoDB (never raw tokens).
 *   - Session tokens are signed JWTs stored in HTTP-only cookies so frontend JS cannot steal them.
 */

import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User, EXPERIENCE_LEVELS } from '../models/User.js';
import { getOrCreateWorkspace } from '../models/UserWorkspace.js';
import {
  signAuthToken,
  setAuthCookie,
  clearAuthCookie,
  extractToken,
  getJwtSecret,
} from '../middleware/auth.js';
import {
  resolveAppBaseUrl,
  sendRegistrationVerificationEmail,
} from '../services/emailService.js';

const BCRYPT_ROUNDS = 12;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VERIFICATION_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const RESEND_COOLDOWN_MS = 30 * 1000; // 30 seconds between resend requests

export const REGISTRATION_WELCOME_MESSAGE =
  'Thank you for registering with Investra! Your account has been created successfully. Welcome to Investra.';

/**
 * Hashes a raw email verification token using SHA-256 before storing or querying in MongoDB.
 */
export function hashVerificationToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

/**
 * Creates a random 64-character hex token (sent in the email link) along with its
 * SHA-256 hash (stored in MongoDB) and a 24-hour expiry timestamp.
 */
export function generateVerificationTokenPair() {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashVerificationToken(rawToken);
  const expiresAt = new Date(Date.now() + VERIFICATION_TOKEN_TTL_MS);
  return { rawToken, tokenHash, expiresAt };
}

/**
 * Enforces basic password rules: 8–128 characters, at least one letter and one number.
 * Returns an error string if invalid, or null if the password is strong enough.
 */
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
 * Creates a new User and an empty UserWorkspace in MongoDB, sets an HTTP-only JWT cookie,
 * and sends a welcome + email verification message.
 */
export async function signup(req, res, next) {
  try {
    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const rawEmail =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = req.body?.password;
    const rawExperience = req.body?.experienceLevel;

    // Step 1: Validate all incoming form fields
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

    // Step 2: Reject duplicate email addresses (409 Conflict)
    const existing = await User.findOne({ email: rawEmail }).lean();
    if (existing) {
      return res.status(409).json({
        ok: false,
        error: 'An account with this email already exists. Please sign in instead.',
        errors: { email: 'An account with this email already exists.' },
      });
    }

    // Step 3: Hash password and generate single-use email verification token
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const { rawToken, tokenHash, expiresAt } = generateVerificationTokenPair();

    // Step 4: Save user and create their isolated paper-trading workspace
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

    // Step 5: Sign a 7-day JWT and store it in an HTTP-only cookie
    const sessionJwt = signAuthToken(user._id);
    setAuthCookie(res, sessionJwt);

    // Step 6: Send confirmation + verification email (or dev preview if SMTP is unconfigured)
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
    // Handle MongoDB unique index race condition on email
    if (err && err.code === 11000) {
      return res.status(409).json({
        ok: false,
        error: 'An account with this email already exists. Please sign in instead.',
        errors: { email: 'An account with this email already exists.' },
      });
    }
    return next(err);
  }
}

/**
 * GET / POST /api/auth/verify-email
 * Validates the verification token from the email link and marks the user as verified.
 * Tokens are single-use and expire after 24 hours.
 */
export async function verifyEmail(req, res, next) {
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

    // Look up user by SHA-256 hash of the token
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

    // Check if the 24-hour verification window has elapsed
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

    // Mark email as verified and clear the token so the link cannot be reused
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

/**
 * POST /api/auth/resend-verification
 * Issues a fresh 24-hour verification token and sends a new email (with a 30-second cooldown).
 */
export async function resendVerification(req, res, next) {
  try {
    let user = null;

    // 1. Identify user via email in request body, or fall back to active session cookie
    const rawEmail =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';

    if (rawEmail && EMAIL_REGEX.test(rawEmail)) {
      user = await User.findOne({ email: rawEmail }).select(
        '+emailVerificationTokenHash +emailVerificationExpiresAt +lastVerificationEmailSentAt'
      );
    } else {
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
          // Ignore expired or invalid cookie here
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

    // Enforce 30-second cooldown to prevent spamming the email service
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
}

/**
 * POST /api/auth/login
 * Verifies email + password against MongoDB using bcrypt.compare(),
 * then issues an HTTP-only JWT session cookie and returns the user's workspace.
 */
export async function login(req, res, next) {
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

    // Explicitly include passwordHash (it is hidden by default in the User schema)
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
}

/**
 * POST /api/auth/logout
 * Clears the HTTP-only JWT cookie so the browser session ends immediately.
 */
export function logout(_req, res) {
  clearAuthCookie(res);
  return res.status(200).json({ ok: true });
}

/**
 * GET /api/auth/me
 * Called by the frontend on page load/refresh to restore the active user's session
 * and hydrate their personal workspace from MongoDB.
 */
export async function getMe(req, res, next) {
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
}

/**
 * PATCH /api/auth/profile
 * Updates the logged-in user's name and/or investing experience level.
 */
export async function updateProfile(req, res, next) {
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
}

/**
 * POST /api/auth/change-password
 * Verifies the user's current password, validates the new password, and stores the new bcrypt hash.
 */
export async function changePassword(req, res, next) {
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
}
