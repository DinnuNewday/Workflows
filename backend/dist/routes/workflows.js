"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const db_1 = require("../db");
const uuid_1 = require("uuid");
const queueWorker_1 = require("../queue/queueWorker");
const triggerManager_1 = require("../triggers/triggerManager");
const router = (0, express_1.Router)();
// GET all workflows
router.get('/', async (req, res) => {
    try {
        const db = (0, db_1.getDb)();
        const workflows = await db.all('SELECT * FROM workflows ORDER BY updated_at DESC');
        res.json(workflows.map(w => ({
            ...w,
            trigger_config: w.trigger_config ? JSON.parse(w.trigger_config) : {},
            settings: w.settings ? JSON.parse(w.settings) : {},
            nodes: JSON.parse(w.nodes),
            edges: JSON.parse(w.edges)
        })));
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// GET workflows by project
router.get('/project/:projectId', async (req, res) => {
    try {
        const db = (0, db_1.getDb)();
        const workflows = await db.all('SELECT * FROM workflows WHERE project_id = ? ORDER BY updated_at DESC', [req.params.projectId]);
        res.json(workflows.map(w => ({
            ...w,
            trigger_config: w.trigger_config ? JSON.parse(w.trigger_config) : {},
            settings: w.settings ? JSON.parse(w.settings) : {},
            nodes: JSON.parse(w.nodes),
            edges: JSON.parse(w.edges)
        })));
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// GET single workflow
router.get('/:id', async (req, res) => {
    try {
        const db = (0, db_1.getDb)();
        const w = await db.get('SELECT * FROM workflows WHERE id = ?', [req.params.id]);
        if (!w) {
            return res.status(404).json({ error: 'Workflow not found' });
        }
        res.json({
            ...w,
            trigger_config: w.trigger_config ? JSON.parse(w.trigger_config) : {},
            settings: w.settings ? JSON.parse(w.settings) : {},
            nodes: JSON.parse(w.nodes),
            edges: JSON.parse(w.edges)
        });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// CREATE workflow
router.post('/', async (req, res) => {
    try {
        const { project_id, name, description, trigger_type, trigger_config, input_schema, result_schema, alias, auth_token, settings } = req.body;
        if (!project_id || !name || !trigger_type) {
            return res.status(400).json({ error: 'Missing required fields: project_id, name, trigger_type' });
        }
        const id = (0, uuid_1.v4)();
        const db = (0, db_1.getDb)();
        await db.run(`INSERT INTO workflows (id, project_id, name, description, trigger_type, trigger_config, nodes, edges, active, version, input_schema, result_schema, alias, auth_token, settings, created_at, updated_at) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`, [
            id,
            project_id,
            name,
            description || '',
            trigger_type,
            JSON.stringify(trigger_config || {}),
            JSON.stringify([]),
            JSON.stringify([]),
            0, // inactive by default
            1, // version 1
            input_schema || '',
            result_schema || '',
            alias || null,
            auth_token || null,
            JSON.stringify(settings || {})
        ]);
        // Initial version snapshot
        await db.run(`INSERT INTO workflow_versions (id, workflow_id, version, nodes, edges, trigger_config, created_at) 
       VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`, [(0, uuid_1.v4)(), id, 1, JSON.stringify([]), JSON.stringify([]), JSON.stringify(trigger_config || {})]);
        const workflow = await db.get('SELECT * FROM workflows WHERE id = ?', [id]);
        res.status(201).json({
            ...workflow,
            trigger_config: workflow.trigger_config ? JSON.parse(workflow.trigger_config) : {},
            settings: workflow.settings ? JSON.parse(workflow.settings) : {},
            nodes: JSON.parse(workflow.nodes),
            edges: JSON.parse(workflow.edges)
        });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// UPDATE workflow
router.put('/:id', async (req, res) => {
    try {
        const { name, description, trigger_type, trigger_config, nodes, edges, input_schema, result_schema, alias, auth_token, settings, active, createNewVersion } = req.body;
        const db = (0, db_1.getDb)();
        // Check if workflow exists
        const existing = await db.get('SELECT * FROM workflows WHERE id = ?', [req.params.id]);
        if (!existing) {
            return res.status(404).json({ error: 'Workflow not found' });
        }
        const currentVersion = existing.version || 1;
        const nextVersion = createNewVersion ? currentVersion + 1 : currentVersion;
        const targetActive = active !== undefined ? (active ? 1 : 0) : existing.active;
        await db.run(`UPDATE workflows 
       SET name = ?, description = ?, trigger_type = ?, trigger_config = ?, nodes = ?, edges = ?, 
           input_schema = ?, result_schema = ?, alias = ?, auth_token = ?, settings = ?, version = ?, active = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`, [
            name || existing.name,
            description !== undefined ? description : existing.description,
            trigger_type || existing.trigger_type,
            trigger_config ? JSON.stringify(trigger_config) : existing.trigger_config,
            nodes ? JSON.stringify(nodes) : existing.nodes,
            edges ? JSON.stringify(edges) : existing.edges,
            input_schema !== undefined ? input_schema : existing.input_schema,
            result_schema !== undefined ? result_schema : existing.result_schema,
            alias !== undefined ? alias : existing.alias,
            auth_token !== undefined ? auth_token : existing.auth_token,
            settings ? JSON.stringify(settings) : existing.settings,
            nextVersion,
            targetActive,
            req.params.id
        ]);
        // Update or insert into version snapshot table
        const targetNodes = nodes ? JSON.stringify(nodes) : existing.nodes;
        const targetEdges = edges ? JSON.stringify(edges) : existing.edges;
        const targetTriggerConfig = trigger_config ? JSON.stringify(trigger_config) : existing.trigger_config;
        if (createNewVersion) {
            const versionExists = await db.get('SELECT id FROM workflow_versions WHERE workflow_id = ? AND version = ?', [req.params.id, currentVersion]);
            if (versionExists) {
                await db.run(`INSERT INTO workflow_versions (id, workflow_id, version, nodes, edges, trigger_config, created_at) 
           VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`, [(0, uuid_1.v4)(), req.params.id, nextVersion, targetNodes, targetEdges, targetTriggerConfig]);
            }
            else {
                await db.run(`INSERT INTO workflow_versions (id, workflow_id, version, nodes, edges, trigger_config, created_at) 
           VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`, [(0, uuid_1.v4)(), req.params.id, currentVersion, targetNodes, targetEdges, targetTriggerConfig]);
            }
        }
        // Register or unregister watchers based on the new active state
        const updated = await db.get('SELECT * FROM workflows WHERE id = ?', [req.params.id]);
        const wParsed = {
            ...updated,
            trigger_config: JSON.parse(updated.trigger_config),
            nodes: JSON.parse(updated.nodes),
            edges: JSON.parse(updated.edges)
        };
        if (targetActive === 1) {
            await (0, triggerManager_1.unregisterWatcher)(req.params.id);
            await (0, triggerManager_1.registerWatcher)(wParsed);
        }
        else {
            await (0, triggerManager_1.unregisterWatcher)(req.params.id);
        }
        const workflow = await db.get('SELECT * FROM workflows WHERE id = ?', [req.params.id]);
        res.json({
            ...workflow,
            trigger_config: workflow.trigger_config ? JSON.parse(workflow.trigger_config) : {},
            settings: workflow.settings ? JSON.parse(workflow.settings) : {},
            nodes: JSON.parse(workflow.nodes),
            edges: JSON.parse(workflow.edges)
        });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// TOGGLE active state
router.put('/:id/toggle', async (req, res) => {
    try {
        const db = (0, db_1.getDb)();
        const workflow = await db.get('SELECT * FROM workflows WHERE id = ?', [req.params.id]);
        if (!workflow) {
            return res.status(404).json({ error: 'Workflow not found' });
        }
        const newActive = workflow.active === 1 ? 0 : 1;
        await db.run('UPDATE workflows SET active = ? WHERE id = ?', [newActive, req.params.id]);
        const updated = await db.get('SELECT * FROM workflows WHERE id = ?', [req.params.id]);
        const wParsed = {
            ...updated,
            trigger_config: JSON.parse(updated.trigger_config),
            nodes: JSON.parse(updated.nodes),
            edges: JSON.parse(updated.edges)
        };
        if (newActive === 1) {
            await (0, triggerManager_1.registerWatcher)(wParsed);
        }
        else {
            await (0, triggerManager_1.unregisterWatcher)(req.params.id);
        }
        res.json({ id: req.params.id, active: newActive });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// TRIGGER workflow manually
router.post('/:id/trigger', async (req, res) => {
    try {
        const payload = req.body || {};
        // SSO token comes via X-SSO-Token; Authorization header is reserved for JWT auth
        const userSsoToken = req.headers['x-sso-token'] || null;
        const triggeredBy = req.user?.username || 'manual';
        const runId = await (0, queueWorker_1.triggerWorkflow)(req.params.id, payload, {
            allowInactive: true,
            userSsoToken: userSsoToken || undefined,
            triggeredBy
        });
        res.json({ message: 'Workflow triggered successfully', runId });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// TRIGGER workflow by user-friendly alias with authentication token check
router.post('/alias/:alias', async (req, res) => {
    try {
        const db = (0, db_1.getDb)();
        const w = await db.get('SELECT * FROM workflows WHERE alias = ?', [req.params.alias]);
        if (!w) {
            return res.status(404).json({ error: `Workflow with alias "${req.params.alias}" not found` });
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
            workflowVersion: w.version,
            triggeredBy: 'webhook:alias'
        });
        res.json({ message: 'Workflow triggered successfully via alias url', runId });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// Webhook trigger endpoint
router.post('/:id/webhook', async (req, res) => {
    try {
        const db = (0, db_1.getDb)();
        const w = await db.get('SELECT * FROM workflows WHERE id = ?', [req.params.id]);
        if (!w) {
            return res.status(404).json({ error: 'Workflow not found' });
        }
        if (w.active === 0) {
            return res.status(400).json({ error: 'Workflow is inactive' });
        }
        if (w.trigger_type !== 'webhook') {
            return res.status(400).json({ error: 'Workflow is not configured for webhook trigger' });
        }
        const payload = {
            headers: req.headers,
            query: req.query,
            body: req.body
        };
        const runId = await (0, queueWorker_1.triggerWorkflow)(req.params.id, payload);
        res.json({ message: 'Webhook received. Run started.', runId });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// DUPLICATE workflow
router.post('/:id/duplicate', async (req, res) => {
    try {
        const db = (0, db_1.getDb)();
        const existing = await db.get('SELECT * FROM workflows WHERE id = ?', [req.params.id]);
        if (!existing) {
            return res.status(404).json({ error: 'Workflow not found' });
        }
        const id = (0, uuid_1.v4)();
        await db.run(`INSERT INTO workflows (id, project_id, name, description, trigger_type, trigger_config, nodes, edges, active, settings, version, input_schema, result_schema, auth_token, alias, created_at, updated_at) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`, [
            id,
            existing.project_id,
            `${existing.name} (Copy)`,
            existing.description,
            existing.trigger_type,
            existing.trigger_config,
            existing.nodes,
            existing.edges,
            0, // inactive by default
            existing.settings,
            1, // version 1
            existing.input_schema,
            existing.result_schema,
            existing.auth_token,
            existing.alias ? `${existing.alias}-copy` : null
        ]);
        // Initial version snapshot for the cloned workflow
        await db.run(`INSERT INTO workflow_versions (id, workflow_id, version, nodes, edges, trigger_config, created_at) 
       VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`, [(0, uuid_1.v4)(), id, 1, existing.nodes, existing.edges, existing.trigger_config]);
        const duplicated = await db.get('SELECT * FROM workflows WHERE id = ?', [id]);
        res.status(201).json({
            ...duplicated,
            trigger_config: duplicated.trigger_config ? JSON.parse(duplicated.trigger_config) : {},
            settings: duplicated.settings ? JSON.parse(duplicated.settings) : {},
            nodes: JSON.parse(duplicated.nodes),
            edges: JSON.parse(duplicated.edges)
        });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// DELETE workflow
router.delete('/:id', async (req, res) => {
    try {
        const db = (0, db_1.getDb)();
        // Stop watcher if running
        await (0, triggerManager_1.unregisterWatcher)(req.params.id);
        const result = await db.run('DELETE FROM workflows WHERE id = ?', [req.params.id]);
        if (result.changes === 0) {
            return res.status(404).json({ error: 'Workflow not found' });
        }
        res.json({ message: 'Workflow deleted successfully' });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
exports.default = router;
