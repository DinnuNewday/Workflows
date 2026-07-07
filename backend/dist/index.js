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
        console.warn(`Port ${port} is already in use. Trying next fallback port...`);
    }
    throw new Error(`No available ports found in fallback list: ${candidatePorts.join(', ')}`);
}
app.use((0, cors_1.default)());
app.use(express_1.default.json({ limit: '50mb' }));
app.use(express_1.default.urlencoded({ limit: '50mb', extended: true }));
// ── API Routes ──────────────────────────────────────────────────────────────
// Auth routes are public (login endpoint must be unauthenticated)
app.use('/api/auth', auth_1.default);
// All other API routes require a valid JWT  (Critical fix #4)
const auth_middleware_1 = require("./middleware/auth.middleware");
app.use('/api/projects', auth_middleware_1.requireAuth, projects_1.default);
app.use('/api/workflows', auth_middleware_1.requireAuth, workflows_1.default);
app.use('/api/runs', auth_middleware_1.requireAuth, runs_1.default);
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
    console.warn(`WARNING: Frontend dist folder not found at ${frontendDistPath}. Run 'npm run build' to compile the frontend.`);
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
// Initialization
async function startServer() {
    try {
        const { selectedPort, preferredPort, usedFallback } = await selectServerPort();
        process.env.PORT = String(selectedPort);
        process.env.APP_BASE_URL = `http://localhost:${selectedPort}`;
        if (usedFallback) {
            console.warn(`Port fallback engaged: switched from ${preferredPort} to ${selectedPort}.`);
        }
        else {
            console.log(`Port selection: using preferred port ${selectedPort}.`);
        }
        // 1. Initialize DB
        await (0, db_1.initDb)();
        // 2. Seed built-in workflows (idempotent — skipped if already present)
        await (0, seedCrmPushNotification_1.seedCrmPushNotification)();
        // 3. Start Database Queue Worker
        (0, queueWorker_1.startQueueWorker)();
        // 3. Start Database Queue Worker
        (0, queueWorker_1.startQueueWorker)();
        // 4. Start triggers for active workflows
        await (0, triggerManager_1.initAllTriggers)();
        // 5. Start HTTP Server
        app.listen(selectedPort, () => {
            console.log(`=================================================`);
            console.log(` Workflow Orchestrator running on port ${selectedPort} `);
            console.log(` REST APIs: http://localhost:${selectedPort}/api `);
            console.log(` Web App UI: http://localhost:${selectedPort} `);
            console.log(`=================================================`);
        });
    }
    catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
}
startServer();
