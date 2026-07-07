import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import net from 'net';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { initDb, getDb } from './db';
import projectsRouter from './routes/projects';
import workflowsRouter from './routes/workflows';
import runsRouter from './routes/runs';
import authRouter from './routes/auth';
import { startQueueWorker, triggerWorkflow } from './queue/queueWorker';
import { initAllTriggers } from './triggers/triggerManager';
import { seedCrmPushNotification } from './seedCrmPushNotification';

// Load .env from the backend folder regardless of where the process is started from
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const app = express();

function normalizePort(value: string | number | undefined): number | null {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 65535) return null;
  return parsed;
}

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const tester = net.createServer();

    tester.once('error', (err: any) => {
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

async function selectServerPort(): Promise<{ selectedPort: number; preferredPort: number; usedFallback: boolean }> {
  const envPort = normalizePort(process.env.PORT);
  const defaultPorts = [5173, 5174, 5175, 3000, 3002];
  const candidatePorts = Array.from(new Set([envPort, ...defaultPorts].filter((p): p is number => p !== null)));
  const preferredPort = candidatePorts[0];

  for (const port of candidatePorts) {
    if (await isPortAvailable(port)) {
      return { selectedPort: port, preferredPort, usedFallback: port !== preferredPort };
    }
    console.warn(`Port ${port} is already in use. Trying next fallback port...`);
  }

  throw new Error(`No available ports found in fallback list: ${candidatePorts.join(', ')}`);
}

app.use(cors({
  // HIGH #18 — restrict CORS to known origins
  origin: process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim())
    : ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:3000'],
  credentials: true,  // required for httpOnly cookie auth
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(cookieParser());

// ── Rate limiting — HIGH #19 ────────────────────────────────────────────────
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please wait 15 minutes.' },
});
const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/auth/login', authLimiter);

// ── Health check — MEDIUM #25 ───────────────────────────────────────────────
app.get('/health', async (_req, res) => {
  try {
    const db = getDb();
    await db.get('SELECT 1 as ok');
    res.json({ status: 'ok', uptime: process.uptime(), timestamp: new Date().toISOString() });
  } catch {
    res.status(503).json({ status: 'unhealthy', error: 'Database unreachable' });
  }
});

// ── API Routes ──────────────────────────────────────────────────────────────
// Auth routes are public (login endpoint must be unauthenticated)
app.use('/api/auth', authRouter);

// All other API routes require a valid JWT  (Critical fix #4)
import { requireAuth } from './middleware/auth.middleware';
app.use('/api/projects', apiLimiter, requireAuth, projectsRouter);
app.use('/api/workflows', apiLimiter, requireAuth, workflowsRouter);
app.use('/api/runs', apiLimiter, requireAuth, runsRouter);

// TRIGGER workflow by friendly project name and workflow name/alias
app.post('/api/:project/:workflowname', async (req, res) => {
  try {
    const { project, workflowname } = req.params;
    const db = getDb();
    
    // Find workflow joining project
    const w = await db.get(
      `SELECT w.* FROM workflows w
       JOIN projects p ON w.project_id = p.id
       WHERE (LOWER(p.name) = LOWER(?) OR LOWER(p.id) = LOWER(?))
         AND (LOWER(w.alias) = LOWER(?) OR LOWER(w.name) = LOWER(?) OR LOWER(w.id) = LOWER(?))`,
      [project, project, workflowname, workflowname, workflowname]
    );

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

    const runId = await triggerWorkflow(w.id, payload, {
      workflowVersion: w.version
    });
    res.json({ message: 'Workflow triggered successfully via friendly url', runId });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Serve frontend static assets in production
const frontendDistPath = path.join(__dirname, '..', '..', 'frontend', 'dist');
if (!fs.existsSync(frontendDistPath)) {
  console.warn(`WARNING: Frontend dist folder not found at ${frontendDistPath}. Run 'npm run build' to compile the frontend.`);
}
app.use(express.static(frontendDistPath));

// Fallback to SPA Index for non-API requests
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  // Skip fallback for asset requests (files with extensions like .js, .css, .png)
  // so they get a proper 404 instead of index.html with wrong MIME type
  if (path.extname(req.path)) {
    return res.status(404).send('Asset not found.');
  }
  res.sendFile(path.join(frontendDistPath, 'index.html'), (err) => {
    if (err) {
      res.status(404).send("Web app UI assets not found. Please run 'npm run build' first to compile the frontend.");
    }
  });
});

// ── Global error handler — MEDIUM #15 (sanitise internal errors) ────────────
app.use((err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const correlationId = Math.random().toString(36).slice(2, 10);
  console.error(`[ERROR ${correlationId}] ${req.method} ${req.path}`, err);
  res.status(err.status || 500).json({
    error: process.env.NODE_ENV === 'production'
      ? `An internal error occurred. Reference: ${correlationId}`
      : err.message,
  });
});

// Initialization
async function startServer() {
  // ── MEDIUM #27 — Validate critical env vars at startup ────────────────────
  const required: string[] = [];
  if (process.env.NODE_ENV === 'production') {
    if (!process.env.JWT_SECRET) required.push('JWT_SECRET');
    if (!process.env.ALLOWED_ORIGINS) required.push('ALLOWED_ORIGINS');
  }
  if (required.length > 0) {
    console.error(`FATAL: Missing required environment variables: ${required.join(', ')}`);
    process.exit(1);
  }

  try {
    const { selectedPort, preferredPort, usedFallback } = await selectServerPort();
    process.env.PORT = String(selectedPort);
    process.env.APP_BASE_URL = `http://localhost:${selectedPort}`;

    if (usedFallback) {
      console.warn(`Port fallback engaged: switched from ${preferredPort} to ${selectedPort}.`);
    } else {
      console.log(`Port selection: using preferred port ${selectedPort}.`);
    }

    // 1. Initialize DB
    await initDb();

    // 2. Seed built-in workflows (idempotent — skipped if already present)
    await seedCrmPushNotification();

    // 3. Start Database Queue Worker
    startQueueWorker();

    // 3. Start Database Queue Worker
    startQueueWorker();

    // 4. Start triggers for active workflows
    await initAllTriggers();

    // 5. Start HTTP Server
    const server = app.listen(selectedPort, () => {
      console.log(`=================================================`);
      console.log(` Workflow Orchestrator running on port ${selectedPort} `);
      console.log(` REST APIs: http://localhost:${selectedPort}/api `);
      console.log(` Web App UI: http://localhost:${selectedPort} `);
      console.log(`=================================================`);
    });

    // ── Graceful shutdown — MEDIUM #26 ─────────────────────────────────────
    const shutdown = (signal: string) => {
      console.log(`\n[${signal}] Graceful shutdown initiated...`);
      server.close(async () => {
        console.log('HTTP server closed. Exiting.');
        process.exit(0);
      });
      // Force exit after 10s if server doesn't close cleanly
      setTimeout(() => {
        console.error('Forced shutdown after timeout.');
        process.exit(1);
      }, 10_000).unref();
    };
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT',  () => shutdown('SIGINT'));

  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
