/**
 * Authentication & Rate-Limiting Middleware (`backend/src/middleware/auth.js`)
 *
 * Purpose:
 *   Handles JWT (JSON Web Token) signing, HTTP-only cookie management,
 *   route protection (`requireAuth`), and brute-force protection (`rateLimitAuth`).
 *
 * How authentication works:
 *   1. On login/signup, `signAuthToken(userId)` creates a signed 7-day JWT containing `{ sub: userId }`.
 *   2. `setAuthCookie(res, token)` stores the JWT in an `httpOnly` cookie (`investra_token`) so
 *      browser JavaScript cannot read or steal it via XSS attacks.
 *   3. On protected API requests, `requireAuth` extracts the cookie, verifies the JWT signature
 *      using `JWT_SECRET`, and attaches `req.userId` for downstream controllers.
 */

import jwt from 'jsonwebtoken';

export const AUTH_COOKIE_NAME = 'investra_token';
export const TOKEN_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.trim().length < 32) {
    throw new Error(
      'JWT_SECRET must be set in backend/.env and be at least 32 characters long.'
    );
  }
  return secret;
}

export function signAuthToken(userId) {
  return jwt.sign({ sub: String(userId) }, getJwtSecret(), {
    expiresIn: '7d',
    issuer: 'investra-api',
    audience: 'investra-web',
  });
}

function getCookieOptions() {
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  const configuredSameSite = (process.env.COOKIE_SAME_SITE || '').trim().toLowerCase();
  const sameSite =
    configuredSameSite === 'none' || configuredSameSite === 'strict' || configuredSameSite === 'lax'
      ? configuredSameSite
      : 'lax';

  return {
    httpOnly: true,
    // Browsers require `secure: true` whenever `sameSite: 'none'` is used
    secure: isProd || sameSite === 'none',
    sameSite,
    path: '/',
  };
}

export function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE_NAME, token, {
    ...getCookieOptions(),
    maxAge: TOKEN_MAX_AGE_MS,
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE_NAME, getCookieOptions());
}

export function extractToken(req) {
  if (req.cookies && typeof req.cookies[AUTH_COOKIE_NAME] === 'string') {
    return req.cookies[AUTH_COOKIE_NAME];
  }
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export function requireAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({
      ok: false,
      error: 'Authentication required. Please sign in to continue.',
    });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret(), {
      issuer: 'investra-api',
      audience: 'investra-web',
    });

    if (!decoded || typeof decoded.sub !== 'string' || !decoded.sub) {
      clearAuthCookie(res);
      return res.status(401).json({
        ok: false,
        error: 'Invalid session token. Please sign in again.',
      });
    }

    req.userId = decoded.sub;
    return next();
  } catch {
    clearAuthCookie(res);
    return res.status(401).json({
      ok: false,
      error: 'Your session has expired or is invalid. Please sign in again.',
    });
  }
}

// Lightweight per-IP rate limiter for auth endpoints
const attemptsByIp = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_AUTH_ATTEMPTS = 30;

export function rateLimitAuth(req, res, next) {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();

  // Periodically prune expired entries so memory never grows unbounded
  if (attemptsByIp.size > 2000) {
    for (const [key, val] of attemptsByIp.entries()) {
      if (now - val.windowStart > WINDOW_MS) {
        attemptsByIp.delete(key);
      }
    }
  }

  const entry = attemptsByIp.get(ip);

  if (!entry || now - entry.windowStart > WINDOW_MS) {
    attemptsByIp.set(ip, { count: 1, windowStart: now });
    return next();
  }

  if (entry.count >= MAX_AUTH_ATTEMPTS) {
    return res.status(429).json({
      ok: false,
      error: 'Too many authentication attempts. Please wait a few minutes and try again.',
    });
  }

  entry.count += 1;
  return next();
}
