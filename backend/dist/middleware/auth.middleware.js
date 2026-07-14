"use strict";
/**
 * auth.middleware.ts — JWT verification middleware
 *
 * Fixes CRITICAL issues #2, #3, #4:
 *  - Tokens are now signed JWTs verified with JWT_SECRET
 *  - Role is read from the verified token payload, never from headers
 *  - requireAuth protects all API routes; requireAdmin re-uses verified payload
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getJwtSecret = getJwtSecret;
exports.requireAuth = requireAuth;
exports.requireAdmin = requireAdmin;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
// ─── JWT secret ──────────────────────────────────────────────────────────────
function getJwtSecret() {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        // In development fall back to a fixed dev-only secret and warn loudly.
        // In production this MUST be set via environment variable.
        if (process.env.NODE_ENV === 'production') {
            throw new Error('FATAL: JWT_SECRET environment variable is not set. Refusing to start.');
        }
        console.warn('[SECURITY WARNING] JWT_SECRET is not set. ' +
            'Using an insecure development fallback. Set JWT_SECRET in production.');
        return 'dev-only-insecure-secret-change-me';
    }
    return secret;
}
// ─── requireAuth — validates JWT from cookie (preferred) or Authorization header ──
function requireAuth(req, res, next) {
    // Prefer httpOnly cookie (not readable by JS — resistant to XSS)
    let token = req.cookies?.auth_token;
    // Fall back to Authorization header for API clients / legacy compatibility
    if (!token) {
        const header = req.headers['authorization'];
        if (header?.startsWith('Bearer ')) {
            token = header.slice(7);
        }
    }
    if (!token) {
        return res.status(401).json({ error: 'Authentication required' });
    }
    try {
        const payload = jsonwebtoken_1.default.verify(token, getJwtSecret());
        req.user = payload;
        next();
    }
    catch {
        return res.status(401).json({ error: 'Invalid or expired token' });
    }
}
// ─── requireAdmin — checks role from verified token, never from headers ──────
function requireAdmin(req, res, next) {
    if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
    }
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Admin access required' });
    }
    next();
}
