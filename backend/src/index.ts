import express from 'express';
import cors from 'cors';
import path from 'path';
import dotenv from 'dotenv';
import { initDb, getDb } from './db';
import projectsRouter from './routes/projects';
import workflowsRouter from './routes/workflows';
import runsRouter from './routes/runs';
import { startQueueWorker, triggerWorkflow } from './queue/queueWorker';
import { initAllTriggers } from './triggers/triggerManager';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// API Routes
app.use('/api/projects', projectsRouter);
app.use('/api/workflows', workflowsRouter);
app.use('/api/runs', runsRouter);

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
app.use(express.static(frontendDistPath));

// Fallback to SPA Index for non-API requests
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  res.sendFile(path.join(frontendDistPath, 'index.html'), (err) => {
    if (err) {
      res.status(404).send("Web app UI assets not found. Please run 'npm run build' first to compile the frontend.");
    }
  });
});

// Initialization
async function startServer() {
  try {
    // 1. Initialize DB
    await initDb();

    // 2. Start Database Queue Worker
    startQueueWorker();

    // 3. Start triggers for active workflows
    await initAllTriggers();

    // 4. Start HTTP Server
    app.listen(PORT, () => {
      console.log(`=================================================`);
      console.log(` Workflow Orchestrator running on port ${PORT} `);
      console.log(` REST APIs: http://localhost:${PORT}/api `);
      console.log(` Web App UI: http://localhost:${PORT} `);
      console.log(`=================================================`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
