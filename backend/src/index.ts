import express from 'express';
import cors from 'cors';
import path from 'path';
import dotenv from 'dotenv';
import { initDb } from './db';
import projectsRouter from './routes/projects';
import workflowsRouter from './routes/workflows';
import runsRouter from './routes/runs';
import { startQueueWorker } from './queue/queueWorker';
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
