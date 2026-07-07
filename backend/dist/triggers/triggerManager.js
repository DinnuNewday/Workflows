"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.initAllTriggers = initAllTriggers;
exports.registerWatcher = registerWatcher;
exports.unregisterWatcher = unregisterWatcher;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const chokidar_1 = __importDefault(require("chokidar"));
const queueWorker_1 = require("../queue/queueWorker");
const db_1 = require("../db");
// Store running watchers in memory
const fileWatchers = new Map();
const dbPollers = new Map();
const timerTriggers = new Map();
/**
 * Start triggers for all active workflows in the system.
 * Call this on backend startup.
 */
async function initAllTriggers() {
    const db = (0, db_1.getDb)();
    try {
        const activeWorkflows = await db.all('SELECT * FROM workflows WHERE active = 1');
        for (const w of activeWorkflows) {
            const parsed = {
                ...w,
                trigger_config: JSON.parse(w.trigger_config),
                nodes: JSON.parse(w.nodes),
                edges: JSON.parse(w.edges)
            };
            await registerWatcher(parsed, true);
        }
        console.log(`Initialized triggers for ${activeWorkflows.length} active workflows.`);
    }
    catch (error) {
        console.error('Failed to initialize workflow triggers:', error);
    }
}
/**
 * Register a watcher/trigger for an active workflow
 */
async function registerWatcher(workflow, isInitialStartup = false) {
    const { id, trigger_type, trigger_config } = workflow;
    // Unregister first if one exists
    await unregisterWatcher(id);
    if (trigger_type === 'file_watcher') {
        const { folderPath, pattern } = trigger_config;
        if (!folderPath) {
            console.warn(`File watcher workflow ${id} is active but has no folder path configured.`);
            return;
        }
        // HIGH #10 — Path traversal prevention
        // Resolve to absolute path and verify it stays within allowed base directories.
        const resolvedPath = path_1.default.resolve(folderPath);
        const allowedBases = (process.env.ALLOWED_WATCH_DIRS || '')
            .split(',')
            .map(d => path_1.default.resolve(d.trim()))
            .filter(Boolean);
        // In development (no ALLOWED_WATCH_DIRS set), allow any path but warn loudly.
        if (allowedBases.length > 0) {
            const isAllowed = allowedBases.some(base => resolvedPath.startsWith(base + path_1.default.sep) || resolvedPath === base);
            if (!isAllowed) {
                console.error(`[SECURITY] File watcher for workflow ${id} rejected: ` +
                    `path "${resolvedPath}" is outside allowed directories. ` +
                    `Set ALLOWED_WATCH_DIRS env var to permit specific directories.`);
                return;
            }
        }
        else if (process.env.NODE_ENV === 'production') {
            console.error(`[SECURITY] ALLOWED_WATCH_DIRS is not set in production. ` +
                `File watcher for workflow ${id} rejected.`);
            return;
        }
        else {
            console.warn(`[SECURITY WARNING] ALLOWED_WATCH_DIRS is not set. ` +
                `File watcher for workflow ${id} is unrestricted (development mode only).`);
        }
        if (!fs_1.default.existsSync(resolvedPath)) {
            try {
                fs_1.default.mkdirSync(resolvedPath, { recursive: true });
            }
            catch (err) {
                console.error(`Failed to create directory to watch: ${resolvedPath}`, err.message);
                return;
            }
        }
        console.log(`Starting file watcher for workflow ${id} on: ${resolvedPath}`);
        // Set up chokidar
        const watcher = chokidar_1.default.watch(resolvedPath, {
            ignored: /(^|[\/\\])\../, // ignore dotfiles
            persistent: true,
            ignoreInitial: true // trigger only on new files
        });
        watcher.on('add', async (filePath) => {
            const fileName = path_1.default.basename(filePath);
            // Perform simple pattern match if specified
            if (pattern && pattern !== '*.*') {
                const regexPattern = new RegExp('^' + pattern.replace(/\./g, '\\.').replace(/\*/g, '.*') + '$', 'i');
                if (!regexPattern.test(fileName)) {
                    return;
                }
            }
            console.log(`File watcher detected new file: ${filePath} for workflow ${id}`);
            let content = '';
            try {
                // Read file contents if text-based
                const stat = fs_1.default.statSync(filePath);
                if (stat.size < 1024 * 1024) { // Less than 1MB
                    content = fs_1.default.readFileSync(filePath, 'utf-8');
                }
                else {
                    content = '[File too large to parse]';
                }
            }
            catch (e) {
                content = `[Error reading file: ${e.message}]`;
            }
            const triggerPayload = {
                event: 'file_created',
                filePath,
                fileName,
                content
            };
            try {
                await (0, queueWorker_1.triggerWorkflow)(id, triggerPayload);
            }
            catch (err) {
                console.error(`Failed to run workflow ${id} from file trigger:`, err.message);
            }
        });
        fileWatchers.set(id, watcher);
    }
    else if (trigger_type === 'db_poller') {
        const { dbType, connectionString, query, markAsProcessedQuery, primaryKey, intervalMs } = trigger_config;
        if (!dbType || !connectionString || !query) {
            console.warn(`DB Poller workflow ${id} is active but has incomplete config.`);
            return;
        }
        const pollingInterval = Math.max(Number(intervalMs) || 5000, 1000);
        console.log(`Starting DB Poller for workflow ${id} on target DB ${dbType} (interval: ${pollingInterval}ms)`);
        const poll = async () => {
            try {
                const results = await executeTriggerQuery(dbType, connectionString, query);
                if (results && results.length > 0) {
                    console.log(`DB Poller for workflow ${id} found ${results.length} unprocessed entries.`);
                    for (const row of results) {
                        // Trigger workflow for each row
                        await (0, queueWorker_1.triggerWorkflow)(id, row);
                        // Mark the row as processed
                        if (markAsProcessedQuery) {
                            // Interpolate row parameters if needed, or execute SQL statement passing row primary key
                            let paramVal = null;
                            if (primaryKey && row[primaryKey] !== undefined) {
                                paramVal = row[primaryKey];
                            }
                            else {
                                // Take first column's value as default param if no primaryKey is defined
                                paramVal = Object.values(row)[0];
                            }
                            await executeUpdateQuery(dbType, connectionString, markAsProcessedQuery, [paramVal]);
                        }
                    }
                }
            }
            catch (error) {
                console.error(`DB Poller error for workflow ${id}:`, error.message);
            }
        };
        // Run first poll immediately
        setTimeout(poll, 100);
        const pollerId = setInterval(poll, pollingInterval);
        dbPollers.set(id, pollerId);
    }
    else if (trigger_type === 'timer') {
        const { type, intervalMins, repeated, time, dayOfWeek, dayOfMonth } = trigger_config;
        console.log(`Registering timer trigger for workflow ${id} (type: ${type})`);
        // Trigger run immediately if this registration is NOT during server startup
        if (!isInitialStartup) {
            try {
                console.log(`Triggering workflow ${id} immediately on start`);
                await (0, queueWorker_1.triggerWorkflow)(id, { triggeredBy: 'timer_start', timestamp: new Date().toISOString() });
            }
            catch (err) {
                console.error(`Failed to run immediate workflow trigger ${id}:`, err.message);
            }
        }
        if (type === 'interval') {
            const mins = Math.max(Number(intervalMins) || 1, 1);
            const intervalId = setInterval(async () => {
                try {
                    console.log(`Triggering interval workflow ${id} (every ${mins}m)`);
                    await (0, queueWorker_1.triggerWorkflow)(id, { triggeredBy: 'timer_interval', timestamp: new Date().toISOString() });
                }
                catch (err) {
                    console.error(`Failed to trigger interval workflow ${id}:`, err.message);
                }
            }, mins * 60 * 1000);
            timerTriggers.set(id, intervalId);
        }
        else if (type === 'schedule') {
            let lastTriggeredMin = '';
            const pollerId = setInterval(async () => {
                const now = new Date();
                const currentMin = now.toISOString().slice(0, 16);
                if (currentMin === lastTriggeredMin)
                    return;
                const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
                let shouldTrigger = false;
                if (repeated === 'daily') {
                    shouldTrigger = currentHHMM === time;
                }
                else if (repeated === 'weekly') {
                    shouldTrigger = now.getDay() === Number(dayOfWeek) && currentHHMM === time;
                }
                else if (repeated === 'monthly') {
                    shouldTrigger = now.getDate() === Number(dayOfMonth) && currentHHMM === time;
                }
                if (shouldTrigger) {
                    lastTriggeredMin = currentMin;
                    try {
                        console.log(`Triggering scheduled workflow ${id} (repeated: ${repeated}, time: ${time})`);
                        await (0, queueWorker_1.triggerWorkflow)(id, { triggeredBy: 'timer_scheduler', timestamp: now.toISOString() });
                    }
                    catch (err) {
                        console.error(`Failed to trigger scheduled workflow ${id}:`, err.message);
                    }
                }
            }, 15000); // check every 15s to be safe
            timerTriggers.set(id, pollerId);
        }
    }
}
/**
 * Unregister/stop trigger watcher
 */
async function unregisterWatcher(workflowId) {
    // Stop file watcher
    if (fileWatchers.has(workflowId)) {
        const watcher = fileWatchers.get(workflowId);
        await watcher?.close();
        fileWatchers.delete(workflowId);
        console.log(`Stopped file watcher for workflow ${workflowId}`);
    }
    // Stop DB poller
    if (dbPollers.has(workflowId)) {
        const poller = dbPollers.get(workflowId);
        clearInterval(poller);
        dbPollers.delete(workflowId);
        console.log(`Stopped DB poller for workflow ${workflowId}`);
    }
    // Stop timer trigger
    if (timerTriggers.has(workflowId)) {
        const poller = timerTriggers.get(workflowId);
        if (poller)
            clearInterval(poller);
        timerTriggers.delete(workflowId);
        console.log(`Stopped timer trigger for workflow ${workflowId}`);
    }
}
/**
 * Helper to run DB queries on external databases for the trigger poller
 */
async function executeTriggerQuery(dbType, connectionString, query) {
    if (dbType === 'postgres') {
        const { Client } = require('pg');
        const client = new Client({ connectionString });
        await client.connect();
        const res = await client.query(query);
        await client.end();
        return res.rows;
    }
    else if (dbType === 'mysql') {
        const mysql = require('mysql2/promise');
        const connection = await mysql.createConnection(connectionString);
        const [rows] = await connection.execute(query);
        await connection.end();
        return Array.isArray(rows) ? rows : [];
    }
    else if (dbType === 'mssql') {
        const sql = require('mssql');
        await sql.connect(connectionString);
        const request = new sql.Request();
        const result = await request.query(query);
        await sql.close();
        return result.recordset || [];
    }
    else if (dbType === 'sqlite') {
        const sqlite3 = require('sqlite3');
        const { open } = require('sqlite');
        const db = await open({
            filename: connectionString,
            driver: sqlite3.Database
        });
        const rows = await db.all(query);
        await db.close();
        return rows;
    }
    return [];
}
/**
 * Helper to run update/mark-as-processed queries for DB poller
 */
async function executeUpdateQuery(dbType, connectionString, query, params) {
    if (dbType === 'postgres') {
        const { Client } = require('pg');
        const client = new Client({ connectionString });
        await client.connect();
        await client.query(query, params);
        await client.end();
    }
    else if (dbType === 'mysql') {
        const mysql = require('mysql2/promise');
        const connection = await mysql.createConnection(connectionString);
        await connection.execute(query, params);
        await connection.end();
    }
    else if (dbType === 'mssql') {
        const sql = require('mssql');
        await sql.connect(connectionString);
        const request = new sql.Request();
        // In mssql, params need to be mapped if using @param, but we can do a simple parameterized mapping
        // or just run query with ordinal arguments if they are passed as raw values.
        // For MSSQL, we will assume query has parameter @id which we bind.
        request.input('id', params[0]);
        await request.query(query);
        await sql.close();
    }
    else if (dbType === 'sqlite') {
        const sqlite3 = require('sqlite3');
        const { open } = require('sqlite');
        const db = await open({
            filename: connectionString,
            driver: sqlite3.Database
        });
        await db.run(query, params);
        await db.close();
    }
}
