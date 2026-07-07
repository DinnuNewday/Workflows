/**
 * auth.middleware.ts — JWT verification middleware
 *
 * Fixes CRITICAL issues #2, #3, #4:
 *  - Tokens are now signed JWTs verified with JWT_SECRET
 *  - Role is read from the verified token payload, never from headers
 *  - requireAuth protects all API routes; requireAdmin re-uses verified payload
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthPayload {
  sub: string;   // user id
  username: string;
  role: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}

// ─── JWT secret ──────────────────────────────────────────────────────────────
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    // In development fall back to a fixed dev-only secret and warn loudly.
    // In production this MUST be set via environment variable.
    if (process.env.NODE_ENV === 'production') {
      throw new Error('FATAL: JWT_SECRET environment variable is not set. Refusing to start.');
    }
    console.warn(
      '[SECURITY WARNING] JWT_SECRET is not set. ' +
      'Using an insecure development fallback. Set JWT_SECRET in production.'
    );
    return 'dev-only-insecure-secret-change-me';
  }
  return secret;
}

// ─── requireAuth — validates JWT and populates req.user ──────────────────────
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers['authorization'];
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, getJwtSecret()) as AuthPayload;
    req.user = payload;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// ─── requireAdmin — checks role from verified token, never from headers ──────
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}
