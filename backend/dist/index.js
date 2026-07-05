"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const path_1 = __importDefault(require("path"));
const dotenv_1 = __importDefault(require("dotenv"));
const db_1 = require("./db");
const projects_1 = __importDefault(require("./routes/projects"));
const workflows_1 = __importDefault(require("./routes/workflows"));
const runs_1 = __importDefault(require("./routes/runs"));
const queueWorker_1 = require("./queue/queueWorker");
const triggerManager_1 = require("./triggers/triggerManager");
dotenv_1.default.config();
const app = (0, express_1.default)();
const PORT = process.env.PORT || 3000;
app.use((0, cors_1.default)());
app.use(express_1.default.json({ limit: '50mb' }));
app.use(express_1.default.urlencoded({ limit: '50mb', extended: true }));
// API Routes
app.use('/api/projects', projects_1.default);
app.use('/api/workflows', workflows_1.default);
app.use('/api/runs', runs_1.default);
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
app.use(express_1.default.static(frontendDistPath));
// Fallback to SPA Index for non-API requests
app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
        return next();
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
        // 1. Initialize DB
        await (0, db_1.initDb)();
        // 2. Start Database Queue Worker
        (0, queueWorker_1.startQueueWorker)();
        // 3. Start triggers for active workflows
        await (0, triggerManager_1.initAllTriggers)();
        // 4. Start HTTP Server
        app.listen(PORT, () => {
            console.log(`=================================================`);
            console.log(` Workflow Orchestrator running on port ${PORT} `);
            console.log(` REST APIs: http://localhost:${PORT}/api `);
            console.log(` Web App UI: http://localhost:${PORT} `);
            console.log(`=================================================`);
        });
    }
    catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
}
startServer();
