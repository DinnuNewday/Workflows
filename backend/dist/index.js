"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const dotenv_1 = __importDefault(require("dotenv"));
const net_1 = __importDefault(require("net"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const helmet_1 = __importDefault(require("helmet"));
const uuid_1 = require("uuid");
const logger_1 = __importDefault(require("./logger"));
const db_1 = require("./db");
const projects_1 = __importDefault(require("./routes/projects"));
const workflows_1 = __importDefault(require("./routes/workflows"));
const runs_1 = __importDefault(require("./routes/runs"));
const auth_1 = __importDefault(require("./routes/auth"));
const queueWorker_1 = require("./queue/queueWorker");
const triggerManager_1 = require("./triggers/triggerManager");
const seedCrmPushNotification_1 = require("./seedCrmPushNotification");
// Load .env from the backend folder regardless of where the process is started from
dotenv_1.default.config({ path: path_1.default.join(__dirname, '..', '.env') });
const app = (0, express_1.default)();
function normalizePort(value) {
    if (value === undefined || value === null || value === '')
        return null;
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 65535)
        return null;
    return parsed;
}
function isPortAvailable(port) {
    return new Promise((resolve, reject) => {
        const tester = net_1.default.createServer();
        tester.once('error', (err) => {
            if (err?.code === 'EADDRINUSE' || err?.code === 'EACCES') {
                resolve(false);
                return;
            }
            reject(err);
        });
        tester.once('listening', () => {
            tester.close(() => resolve(true));
        });
        // Probe on the default host so the check mirrors app.listen(port)
        // and catches conflicts on IPv4/IPv6 bindings.
        tester.listen(port);
    });
}
async function selectServerPort() {
    const envPort = normalizePort(process.env.PORT);
    const defaultPorts = [5173, 5174, 5175, 3000, 3002];
    const candidatePorts = Array.from(new Set([envPort, ...defaultPorts].filter((p) => p !== null)));
    const preferredPort = candidatePorts[0];
    for (const port of candidatePorts) {
        if (await isPortAvailable(port)) {
            return { selectedPort: port, preferredPort, usedFallback: port !== preferredPort };
        }
        logger_1.default.warn({ port }, 'Port in use, trying next fallback');
    }
    throw new Error(`No available ports found in fallback list: ${candidatePorts.join(', ')}`);
}
app.use((0, cors_1.default)({
    origin: process.env.ALLOWED_ORIGINS
        ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim())
        : ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:3000'],
    credentials: true,
}));
// LOW #30 — Content Security Policy via helmet
app.use((0, helmet_1.default)({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "'unsafe-inline'"], // unsafe-inline needed for React prod build; tighten with nonce in v2
            styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
            imgSrc: ["'self'", 'data:', 'blob:'],
            connectSrc: ["'self'"],
            fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
            objectSrc: ["'none'"],
            frameAncestors: ["'none'"],
        },
    },
    crossOriginEmbedderPolicy: false, // needed for React Flow canvas
}));
app.use(express_1.default.json({ limit: '50mb' }));
app.use(express_1.default.urlencoded({ limit: '50mb', extended: true }));
app.use((0, cookie_parser_1.default)());
// MEDIUM #22 — Request correlation ID + structured access logging
app.use((req, res, next) => {
    req.correlationId = req.headers['x-correlation-id'] || (0, uuid_1.v4)();
    res.setHeader('x-correlation-id', req.correlationId);
    logger_1.default.info({ correlationId: req.correlationId, method: req.method, path: req.path }, 'Request');
    next();
});
// ── Rate limiting — HIGH #19 ────────────────────────────────────────────────
const authLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many login attempts. Please wait 15 minutes.' },
});
const apiLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60 * 1000, // 1 minute
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
});
app.use('/api/auth/login', authLimiter);
// ── Health check — MEDIUM #25 ───────────────────────────────────────────────
app.get('/health', async (_req, res) => {
    try {
        const db = (0, db_1.getDb)();
        await db.get('SELECT 1 as ok');
        res.json({ status: 'ok', uptime: process.uptime(), timestamp: new Date().toISOString() });
    }
    catch {
        res.status(503).json({ status: 'unhealthy', error: 'Database unreachable' });
    }
});
// ── API Routes ──────────────────────────────────────────────────────────────
// Auth routes are public (login endpoint must be unauthenticated)
app.use('/api/auth', auth_1.default);
// All other API routes require a valid JWT  (Critical fix #4)
const auth_middleware_1 = require("./middleware/auth.middleware");
app.use('/api/projects', apiLimiter, auth_middleware_1.requireAuth, projects_1.default);
app.use('/api/workflows', apiLimiter, auth_middleware_1.requireAuth, workflows_1.default);
app.use('/api/runs', apiLimiter, auth_middleware_1.requireAuth, runs_1.default);
// TRIGGER workflow by friendly project name and workflow name/alias
app.post('/api/:project/:workflowname', async (req, res) => {
    try {
        const { project, workflowname } = req.params;
        const db = (0, db_1.getDb)();
        // Find workflow joining project
        const w = await db.get(`SELECT w.* FROM workflows w
       JOIN projects p ON w.project_id = p.id
       WHERE (LOWER(p.name) = LOWER(?) OR LOWER(p.id) = LOWER(?))
         AND (LOWER(w.alias) = LOWER(?) OR LOWER(w.name) = LOWER(?) OR LOWER(w.id) = LOWER(?))`, [project, project, workflowname, workflowname, workflowname]);
        if (!w) {
            return res.status(404).json({ error: `Workflow "${workflowname}" in project "${project}" not found` });
        }
        if (w.active === 0) {
            return res.status(400).json({ error: 'Workflow is currently inactive' });
        }
        // Authenticate if auth_token is configured
        if (w.auth_token) {
            const authHeader = req.headers.authorization;
            const queryToken = req.query.token;
            const providedToken = authHeader ? authHeader.replace(/^Bearer\s+/i, '') : queryToken;
            if (providedToken !== w.auth_token) {
                return res.status(401).json({ error: 'Unauthorized: Invalid or missing authorization token' });
            }
        }
        const payload = {
            headers: req.headers,
            query: req.query,
            body: req.body
        };
        const runId = await (0, queueWorker_1.triggerWorkflow)(w.id, payload, {
            workflowVersion: w.version
        });
        res.json({ message: 'Workflow triggered successfully via friendly url', runId });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// Serve frontend static assets in production
const frontendDistPath = path_1.default.join(__dirname, '..', '..', 'frontend', 'dist');
if (!fs_1.default.existsSync(frontendDistPath)) {
    logger_1.default.warn({ frontendDistPath }, 'Frontend dist folder not found. Run npm run build first.');
}
app.use(express_1.default.static(frontendDistPath));
// Fallback to SPA Index for non-API requests
app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
        return next();
    }
    // Skip fallback for asset requests (files with extensions like .js, .css, .png)
    // so they get a proper 404 instead of index.html with wrong MIME type
    if (path_1.default.extname(req.path)) {
        return res.status(404).send('Asset not found.');
    }
    res.sendFile(path_1.default.join(frontendDistPath, 'index.html'), (err) => {
        if (err) {
            res.status(404).send("Web app UI assets not found. Please run 'npm run build' first to compile the frontend.");
        }
    });
});
// ── Global error handler — MEDIUM #15 (sanitise) + MEDIUM #22 (structured log) ──
app.use((err, req, res, _next) => {
    const correlationId = req.correlationId || (0, uuid_1.v4)();
    logger_1.default.error({ err, correlationId, method: req.method, path: req.path }, 'Unhandled error');
    res.status(err.status || 500).json({
        error: process.env.NODE_ENV === 'production'
            ? `An internal error occurred. Reference: ${correlationId}`
            : err.message,
    });
});
// Initialization
async function startServer() {
    // ── MEDIUM #27 — Validate critical env vars at startup ────────────────────
    const required = [];
    if (process.env.NODE_ENV === 'production') {
        if (!process.env.JWT_SECRET)
            required.push('JWT_SECRET');
        if (!process.env.ALLOWED_ORIGINS)
            required.push('ALLOWED_ORIGINS');
    }
    if (required.length > 0) {
        logger_1.default.error({ missing: required }, 'FATAL: Missing required environment variables');
        process.exit(1);
    }
    try {
        const { selectedPort, preferredPort, usedFallback } = await selectServerPort();
        process.env.PORT = String(selectedPort);
        process.env.APP_BASE_URL = `http://localhost:${selectedPort}`;
        if (usedFallback) {
            logger_1.default.warn({ preferredPort, selectedPort }, 'Port fallback engaged');
        }
        else {
            logger_1.default.info({ selectedPort }, 'Port selection: using preferred port');
        }
        // 1. Initialize DB
        await (0, db_1.initDb)();
        // 2. Seed built-in workflows (idempotent — skipped if already present)
        await (0, seedCrmPushNotification_1.seedCrmPushNotification)();
        // 3. Start Database Queue Worker
        (0, queueWorker_1.startQueueWorker)();
        // 4. Start triggers for active workflows
        await (0, triggerManager_1.initAllTriggers)();
        // 5. Start HTTP Server
        const server = app.listen(selectedPort, () => {
            logger_1.default.info({ port: selectedPort, api: `http://localhost:${selectedPort}/api`, ui: `http://localhost:${selectedPort}` }, 'Workflow Orchestrator started');
        });
        // ── Graceful shutdown — MEDIUM #26 ─────────────────────────────────────
        const shutdown = (signal) => {
            logger_1.default.info({ signal }, 'Graceful shutdown initiated');
            server.close(async () => {
                logger_1.default.info('HTTP server closed. Exiting.');
                process.exit(0);
            });
            // Force exit after 10s if server doesn't close cleanly
            setTimeout(() => {
                logger_1.default.error('Forced shutdown after timeout.');
                process.exit(1);
            }, 10_000).unref();
        };
        process.on('SIGTERM', () => shutdown('SIGTERM'));
        process.on('SIGINT', () => shutdown('SIGINT'));
    }
    catch (error) {
        logger_1.default.error({ error }, 'Failed to start server');
        process.exit(1);
    }
}
startServer();
