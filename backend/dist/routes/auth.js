"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const db_1 = require("../db");
const uuid_1 = require("uuid");
const bcrypt_1 = __importDefault(require("bcrypt"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = (0, express_1.Router)();
const BCRYPT_ROUNDS = 12;
// ── Zod schemas — LOW #28 ────────────────────────────────────────────────────
const loginSchema = zod_1.z.object({
    username: zod_1.z.string().min(1).max(64),
    password: zod_1.z.string().min(8).max(128),
});
const createUserSchema = zod_1.z.object({
    username: zod_1.z.string().min(1).max(64),
    password: zod_1.z.string().min(8).max(128),
    role: zod_1.z.enum(['admin', 'editor', 'viewer']).default('viewer'),
    display_name: zod_1.z.string().max(128).optional(),
});
const changePasswordSchema = zod_1.z.object({
    current_password: zod_1.z.string().min(1),
    new_password: zod_1.z.string().min(8).max(128),
});
// ─── POST /api/auth/login ─────────────────────────────────────────────────────
router.post('/login', async (req, res) => {
    try {
        const parse = loginSchema.safeParse(req.body);
        if (!parse.success) {
            return res.status(400).json({ error: 'Username and password are required', details: parse.error.flatten() });
        }
        const { username, password } = parse.data;
        const db = (0, db_1.getDb)();
        const user = await db.get('SELECT id, username, password_hash, role, sso_token, display_name, theme, active, preferences FROM users WHERE username = ?', [username]);
        // Use a constant-time comparison to prevent timing attacks
        const passwordValid = user ? await bcrypt_1.default.compare(password, user.password_hash) : false;
        if (!user || !passwordValid) {
            // Return same message for missing user and wrong password (prevents username enumeration)
            return res.status(401).json({ error: 'Invalid username or password' });
        }
        if (user.active === 0 || user.active === false) {
            return res.status(403).json({ error: 'Account is deactivated. Contact your administrator.' });
        }
        // Issue a signed JWT — role is embedded in the payload (never trusted from headers)
        const payload = { sub: user.id, username: user.username, role: user.role };
        const token = jsonwebtoken_1.default.sign(payload, (0, auth_middleware_1.getJwtSecret)(), { expiresIn: '8h' });
        // HIGH #7 — Set JWT in httpOnly cookie (not accessible to JavaScript)
        const isProduction = process.env.NODE_ENV === 'production';
        res.cookie('auth_token', token, {
            httpOnly: true,
            secure: isProduction, // HTTPS only in production
            sameSite: 'strict',
            maxAge: 8 * 60 * 60 * 1000, // 8 hours in ms
            path: '/',
        });
        res.json({
            token, // also return in body for backwards-compat with existing frontend
            user: {
                id: user.id,
                username: user.username,
                role: user.role,
                sso_token: user.sso_token,
                display_name: user.display_name || user.username,
                theme: user.theme || 'dark',
                active: user.active !== 0,
                preferences: user.preferences ? JSON.parse(user.preferences) : {}
            }
        });
    }
    catch (error) {
        console.error('[auth/login]', error);
        res.status(500).json({ error: 'Authentication failed' });
    }
});
// ─── POST /api/auth/logout ───────────────────────────────────────────────────
router.post('/logout', auth_middleware_1.requireAuth, (req, res) => {
    res.clearCookie('auth_token', { httpOnly: true, sameSite: 'strict', path: '/' });
    res.json({ message: 'Logged out successfully' });
});
// ─── GET /api/auth/profile ───────────────────────────────────────────────────
router.get('/profile', auth_middleware_1.requireAuth, async (req, res) => {
    try {
        const userId = req.query.userId;
        if (!userId)
            return res.status(400).json({ error: 'userId required' });
        const db = (0, db_1.getDb)();
        const user = await db.get('SELECT id, username, role, sso_token, display_name, theme, active, preferences, created_at FROM users WHERE id = ?', [userId]);
        if (!user)
            return res.status(404).json({ error: 'User not found' });
        res.json({
            id: user.id,
            username: user.username,
            role: user.role,
            sso_token: user.sso_token,
            display_name: user.display_name || user.username,
            theme: user.theme || 'dark',
            active: user.active !== 0,
            preferences: user.preferences ? JSON.parse(user.preferences) : {},
            created_at: user.created_at
        });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// ─── PUT /api/auth/profile ───────────────────────────────────────────────────
router.put('/profile', auth_middleware_1.requireAuth, async (req, res) => {
    try {
        const { userId, display_name, theme, current_password, new_password, preferences } = req.body;
        if (!userId)
            return res.status(400).json({ error: 'userId required' });
        const db = (0, db_1.getDb)();
        const user = await db.get('SELECT id, username, password_hash, preferences FROM users WHERE id = ?', [userId]);
        if (!user)
            return res.status(404).json({ error: 'User not found' });
        // Password change
        if (new_password) {
            const pwParse = changePasswordSchema.safeParse({ current_password, new_password });
            if (!pwParse.success) {
                return res.status(400).json({ error: 'Validation failed', details: pwParse.error.flatten() });
            }
            const currentValid = await bcrypt_1.default.compare(current_password, user.password_hash);
            if (!currentValid) {
                return res.status(401).json({ error: 'Current password is incorrect' });
            }
            const hashed = await bcrypt_1.default.hash(new_password, BCRYPT_ROUNDS);
            await db.run('UPDATE users SET password_hash = ? WHERE id = ?', [hashed, userId]);
        }
        const newDisplayName = display_name !== undefined ? display_name : user.username;
        const newTheme = theme ?? 'dark';
        // Merge incoming preferences with existing ones (shallow merge)
        let mergedPreferences = {};
        if (user.preferences) {
            try {
                mergedPreferences = JSON.parse(user.preferences);
            }
            catch { }
        }
        if (preferences && typeof preferences === 'object') {
            mergedPreferences = { ...mergedPreferences, ...preferences };
        }
        await db.run('UPDATE users SET display_name = ?, theme = ?, preferences = ? WHERE id = ?', [newDisplayName, newTheme, JSON.stringify(mergedPreferences), userId]);
        const updated = await db.get('SELECT id, username, role, sso_token, display_name, theme, active, preferences, created_at FROM users WHERE id = ?', [userId]);
        res.json({
            id: updated.id,
            username: updated.username,
            role: updated.role,
            sso_token: updated.sso_token,
            display_name: updated.display_name || updated.username,
            theme: updated.theme || 'dark',
            active: updated.active !== 0,
            preferences: updated.preferences ? JSON.parse(updated.preferences) : {},
            created_at: updated.created_at
        });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// ─── ADMIN: GET /api/auth/users — list all users ─────────────────────────────
router.get('/users', auth_middleware_1.requireAuth, auth_middleware_1.requireAdmin, async (req, res) => {
    try {
        const db = (0, db_1.getDb)();
        const users = await db.all('SELECT id, username, role, display_name, theme, active, created_at FROM users ORDER BY created_at ASC', []);
        res.json(users.map(u => ({
            ...u,
            display_name: u.display_name || u.username,
            active: u.active !== 0
        })));
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// ─── ADMIN: POST /api/auth/users — create new user ───────────────────────────
router.post('/users', auth_middleware_1.requireAuth, auth_middleware_1.requireAdmin, async (req, res) => {
    try {
        const parse = createUserSchema.safeParse(req.body);
        if (!parse.success) {
            return res.status(400).json({ error: 'Validation failed', details: parse.error.flatten() });
        }
        const { username, password, role, display_name } = parse.data;
        const sso_token = typeof req.body.sso_token === 'string' ? req.body.sso_token : null;
        const db = (0, db_1.getDb)();
        const existing = await db.get('SELECT id FROM users WHERE username = ?', [username]);
        if (existing) {
            return res.status(409).json({ error: 'Username already exists' });
        }
        const id = `user-${(0, uuid_1.v4)().substring(0, 8)}`;
        const hashed = await bcrypt_1.default.hash(password, BCRYPT_ROUNDS);
        await db.run('INSERT INTO users (id, username, password_hash, role, sso_token, display_name, theme, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [id, username.toLowerCase(), hashed, role || 'user', sso_token || null, display_name || username, 'dark', 1]);
        const actor = req.user?.username || 'admin';
        await db.run(`INSERT INTO audit_log (id, action, actor, target, details, created_at) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`, [(0, uuid_1.v4)(), 'create_user', actor, username.toLowerCase(), JSON.stringify({ role: role || 'user' })]);
        res.status(201).json({ id, username: username.toLowerCase(), role: role || 'user', active: true });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// ─── ADMIN: PUT /api/auth/users/:id/status — activate / deactivate ───────────
router.put('/users/:id/status', auth_middleware_1.requireAuth, auth_middleware_1.requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const { active } = req.body;
        if (active === undefined) {
            return res.status(400).json({ error: 'active (boolean) is required' });
        }
        const db = (0, db_1.getDb)();
        const user = await db.get('SELECT id, username FROM users WHERE id = ?', [id]);
        if (!user)
            return res.status(404).json({ error: 'User not found' });
        await db.run('UPDATE users SET active = ? WHERE id = ?', [active ? 1 : 0, id]);
        const actor = req.user?.username || 'admin';
        await db.run(`INSERT INTO audit_log (id, action, actor, target, details, created_at) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`, [(0, uuid_1.v4)(), active ? 'activate_user' : 'deactivate_user', actor, user.username, null]);
        res.json({ id, username: user.username, active: !!active });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// ─── ADMIN: PUT /api/auth/users/:id/reset-password ───────────────────────────
router.put('/users/:id/reset-password', auth_middleware_1.requireAuth, auth_middleware_1.requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const { new_password } = req.body;
        if (!new_password || new_password.length < 8) {
            return res.status(400).json({ error: 'New password must be at least 8 characters' });
        }
        const db = (0, db_1.getDb)();
        const user = await db.get('SELECT id, username FROM users WHERE id = ?', [id]);
        if (!user)
            return res.status(404).json({ error: 'User not found' });
        const hashed = await bcrypt_1.default.hash(new_password, BCRYPT_ROUNDS);
        await db.run('UPDATE users SET password_hash = ? WHERE id = ?', [hashed, id]);
        const actor = req.user?.username || 'admin';
        await db.run(`INSERT INTO audit_log (id, action, actor, target, details, created_at) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`, [(0, uuid_1.v4)(), 'reset_password', actor, user.username, null]);
        res.json({ id, username: user.username, message: 'Password reset successfully' });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// ─── ADMIN: GET /api/auth/audit-log — list admin actions ─────────────────────
router.get('/audit-log', auth_middleware_1.requireAuth, auth_middleware_1.requireAdmin, async (req, res) => {
    try {
        const db = (0, db_1.getDb)();
        const logs = await db.all('SELECT * FROM audit_log ORDER BY created_at DESC', []);
        res.json(logs);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
exports.default = router;
