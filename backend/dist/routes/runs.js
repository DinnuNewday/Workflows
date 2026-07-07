"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const uuid_1 = require("uuid");
const db_1 = require("../db");
const queueWorker_1 = require("../queue/queueWorker");
const router = (0, express_1.Router)();
// ─── GET all runs ──────────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
    try {
        const db = (0, db_1.getDb)();
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 50;
        const offset = (page - 1) * limit;
        const search = (req.query.search || '').trim();
        const sort = req.query.sort || 'date-desc';
        let whereClause = '';
        const params = [];
        if (search) {
            whereClause = `
        WHERE r.id LIKE ? 
           OR w.name LIKE ? 
           OR r.status LIKE ?
      `;
            const searchParam = `%${search}%`;
            params.push(searchParam, searchParam, searchParam);
        }
        // Get total count
        const countQuery = `
      SELECT COUNT(*) as count
      FROM workflow_runs r
      JOIN workflows w ON r.workflow_id = w.id
      JOIN projects p ON w.project_id = p.id
      ${whereClause}
    `;
        const countRow = await db.get(countQuery, params);
        const total = countRow?.count || 0;
        // Sorting order
        let orderBy = 'ORDER BY r.started_at DESC';
        if (sort === 'date-asc') {
            orderBy = 'ORDER BY r.started_at ASC';
        }
        else if (sort === 'status-asc') {
            orderBy = 'ORDER BY r.status ASC, r.started_at DESC';
        }
        else if (sort === 'status-desc') {
            orderBy = 'ORDER BY r.status DESC, r.started_at DESC';
        }
        else if (sort === 'workflow-asc') {
            orderBy = 'ORDER BY w.name ASC, r.started_at DESC';
        }
        else if (sort === 'workflow-desc') {
            orderBy = 'ORDER BY w.name DESC, r.started_at DESC';
        }
        else if (sort === 'run-asc') {
            orderBy = 'ORDER BY r.id ASC';
        }
        else if (sort === 'run-desc') {
            orderBy = 'ORDER BY r.id DESC';
        }
        else if (sort === 'trigger-asc') {
            orderBy = 'ORDER BY r.trigger_type ASC, r.started_at DESC';
        }
        else if (sort === 'trigger-desc') {
            orderBy = 'ORDER BY r.trigger_type DESC, r.started_at DESC';
        }
        else if (sort === 'duration-asc') {
            orderBy = 'ORDER BY CASE WHEN r.completed_at IS NULL THEN 1 ELSE 0 END, (CAST(r.completed_at AS float) - CAST(r.started_at AS float)) ASC';
        }
        else if (sort === 'duration-desc') {
            orderBy = 'ORDER BY CASE WHEN r.completed_at IS NULL THEN 1 ELSE 0 END, (CAST(r.completed_at AS float) - CAST(r.started_at AS float)) DESC';
        }
        // Runs query
        const runsQuery = `
      SELECT r.*, w.name as workflow_name, p.id as project_id, p.name as project_name
      FROM workflow_runs r
      JOIN workflows w ON r.workflow_id = w.id
      JOIN projects p ON w.project_id = p.id
      ${whereClause}
      ${orderBy}
      OFFSET ? ROWS FETCH NEXT ? ROWS ONLY
    `;
        const runs = await db.all(runsQuery, [...params, offset, limit]);
        res.json({
            runs: runs.map(r => ({
                ...r,
                trigger_data: r.trigger_data ? JSON.parse(r.trigger_data) : null
            })),
            total,
            page,
            limit
        });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// ─── GET runs by workflow ID ───────────────────────────────────────────────────
router.get('/workflow/:workflowId', async (req, res) => {
    try {
        const db = (0, db_1.getDb)();
        const workflowId = req.params.workflowId;
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 50;
        const offset = (page - 1) * limit;
        const search = (req.query.search || '').trim();
        const sort = req.query.sort || 'date-desc';
        let whereClause = 'WHERE r.workflow_id = ?';
        const params = [workflowId];
        if (search) {
            whereClause += `
        AND (r.id LIKE ? 
          OR r.status LIKE ?
          OR w.name LIKE ?)
      `;
            const searchParam = `%${search}%`;
            params.push(searchParam, searchParam, searchParam);
        }
        // Get total count
        const countQuery = `
      SELECT COUNT(*) as count
      FROM workflow_runs r
      JOIN workflows w ON r.workflow_id = w.id
      ${whereClause}
    `;
        const countRow = await db.get(countQuery, params);
        const total = countRow?.count || 0;
        // Sorting order
        let orderBy = 'ORDER BY r.started_at DESC';
        if (sort === 'date-asc') {
            orderBy = 'ORDER BY r.started_at ASC';
        }
        else if (sort === 'status-asc') {
            orderBy = 'ORDER BY r.status ASC, r.started_at DESC';
        }
        else if (sort === 'status-desc') {
            orderBy = 'ORDER BY r.status DESC, r.started_at DESC';
        }
        else if (sort === 'workflow-asc') {
            orderBy = 'ORDER BY w.name ASC, r.started_at DESC';
        }
        else if (sort === 'workflow-desc') {
            orderBy = 'ORDER BY w.name DESC, r.started_at DESC';
        }
        else if (sort === 'run-asc') {
            orderBy = 'ORDER BY r.id ASC';
        }
        else if (sort === 'run-desc') {
            orderBy = 'ORDER BY r.id DESC';
        }
        else if (sort === 'trigger-asc') {
            orderBy = 'ORDER BY r.trigger_type ASC, r.started_at DESC';
        }
        else if (sort === 'trigger-desc') {
            orderBy = 'ORDER BY r.trigger_type DESC, r.started_at DESC';
        }
        else if (sort === 'duration-asc') {
            orderBy = 'ORDER BY CASE WHEN r.completed_at IS NULL THEN 1 ELSE 0 END, (CAST(r.completed_at AS float) - CAST(r.started_at AS float)) ASC';
        }
        else if (sort === 'duration-desc') {
            orderBy = 'ORDER BY CASE WHEN r.completed_at IS NULL THEN 1 ELSE 0 END, (CAST(r.completed_at AS float) - CAST(r.started_at AS float)) DESC';
        }
        // Runs query
        const runsQuery = `
      SELECT r.*, w.name as workflow_name
      FROM workflow_runs r
      JOIN workflows w ON r.workflow_id = w.id
      ${whereClause}
      ${orderBy}
      OFFSET ? ROWS FETCH NEXT ? ROWS ONLY
    `;
        const runs = await db.all(runsQuery, [...params, offset, limit]);
        res.json({
            runs: runs.map(r => ({
                ...r,
                trigger_data: r.trigger_data ? JSON.parse(r.trigger_data) : null
            })),
            total,
            page,
            limit
        });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// ─── GET audit log of deleted runs ────────────────────────────────────────────
router.get('/audit', async (req, res) => {
    try {
        const db = (0, db_1.getDb)();
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 50;
        const search = req.query.search || '';
        const sort = req.query.sort || 'deleted-desc';
        const offset = (page - 1) * limit;
        let orderBy = 'deleted_at DESC';
        if (sort === 'deleted-asc')
            orderBy = 'deleted_at ASC';
        if (sort === 'workflow-asc')
            orderBy = 'workflow_name ASC';
        if (sort === 'workflow-desc')
            orderBy = 'workflow_name DESC';
        if (sort === 'status-asc')
            orderBy = 'original_status ASC';
        if (sort === 'status-desc')
            orderBy = 'original_status DESC';
        if (sort === 'project-asc')
            orderBy = 'project_name ASC';
        if (sort === 'project-desc')
            orderBy = 'project_name DESC';
        if (sort === 'run-asc')
            orderBy = 'original_run_id ASC';
        if (sort === 'run-desc')
            orderBy = 'original_run_id DESC';
        if (sort === 'steps-asc')
            orderBy = 'step_count ASC';
        if (sort === 'steps-desc')
            orderBy = 'step_count DESC';
        if (sort === 'started-asc')
            orderBy = 'original_started_at ASC';
        if (sort === 'started-desc')
            orderBy = 'original_started_at DESC';
        if (sort === 'reason-asc')
            orderBy = 'deleted_reason ASC';
        if (sort === 'reason-desc')
            orderBy = 'deleted_reason DESC';
        let countQuery = 'SELECT COUNT(*) as count FROM deleted_runs_audit';
        let dataQuery = 'SELECT * FROM deleted_runs_audit';
        const params = [];
        if (search.trim()) {
            const filter = ` WHERE original_run_id LIKE ? OR workflow_name LIKE ? OR project_name LIKE ? OR deleted_reason LIKE ?`;
            countQuery += filter;
            dataQuery += filter;
            const match = `%${search}%`;
            params.push(match, match, match, match);
        }
        dataQuery += ` ORDER BY ${orderBy} OFFSET ? ROWS FETCH NEXT ? ROWS ONLY`;
        const countRow = await db.get(countQuery, params);
        const total = countRow?.count || 0;
        const audit = await db.all(dataQuery, [...params, offset, limit]);
        res.json({
            audit: audit.map(a => ({
                ...a,
                trigger_data: a.trigger_data ? JSON.parse(a.trigger_data) : null
            })),
            total,
            page,
            limit
        });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// ─── DELETE all audit log entries ─────────────────────────────────────────────
router.delete('/audit', async (req, res) => {
    try {
        const db = (0, db_1.getDb)();
        await db.run('DELETE FROM deleted_runs_audit');
        res.json({ message: 'Audit log cleared.' });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// ─── GET run metadata ─────────────────────────────────────────────────────────
router.get('/:runId', async (req, res) => {
    try {
        const db = (0, db_1.getDb)();
        const run = await db.get(`SELECT r.*, w.name as workflow_name, w.nodes, w.edges
       FROM workflow_runs r
       JOIN workflows w ON r.workflow_id = w.id
       WHERE r.id = ?`, [req.params.runId]);
        if (!run)
            return res.status(404).json({ error: 'Run not found' });
        res.json({
            ...run,
            trigger_data: run.trigger_data ? JSON.parse(run.trigger_data) : null,
            nodes: JSON.parse(run.nodes),
            edges: JSON.parse(run.edges)
        });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// ─── GET detailed node executions for a run ───────────────────────────────────
router.get('/:runId/details', async (req, res) => {
    try {
        const db = (0, db_1.getDb)();
        const executions = await db.all('SELECT * FROM node_executions WHERE run_id = ? ORDER BY started_at ASC', [req.params.runId]);
        res.json(executions.map(e => ({
            ...e,
            input_data: e.input_data ? JSON.parse(e.input_data) : null,
            output_data: e.output_data ? JSON.parse(e.output_data) : null
        })));
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// ─── DELETE a run → snapshot to audit table first ─────────────────────────────
router.delete('/:runId', async (req, res) => {
    try {
        const db = (0, db_1.getDb)();
        // Fetch full run details (with workflow + project names for audit)
        const run = await db.get(`SELECT r.*, w.name as workflow_name, p.name as project_name
       FROM workflow_runs r
       JOIN workflows w ON r.workflow_id = w.id
       JOIN projects p ON w.project_id = p.id
       WHERE r.id = ?`, [req.params.runId]);
        if (!run)
            return res.status(404).json({ error: 'Run not found' });
        // Count step executions for summary
        const stepCountRow = await db.get('SELECT COUNT(*) as cnt FROM node_executions WHERE run_id = ?', [req.params.runId]);
        // Insert audit snapshot BEFORE deleting
        const auditId = (0, uuid_1.v4)();
        const reason = req.body?.reason || 'User deleted from UI';
        const deletedBy = req.headers['x-username'] || 'unknown';
        await db.run(`INSERT INTO deleted_runs_audit
         (id, original_run_id, workflow_id, workflow_name, project_name,
          original_status, trigger_data, step_count, triggered_by,
          original_started_at, original_completed_at, deleted_reason, deleted_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
            auditId,
            run.id,
            run.workflow_id,
            run.workflow_name,
            run.project_name,
            run.status,
            run.trigger_data,
            stepCountRow?.cnt || 0,
            run.triggered_by || null,
            run.started_at,
            run.completed_at,
            reason,
            deletedBy
        ]);
        // Cascade-delete: node_executions first, then the run itself
        await db.run('DELETE FROM node_executions WHERE run_id = ?', [req.params.runId]);
        await db.run('DELETE FROM workflow_runs WHERE id = ?', [req.params.runId]);
        res.json({
            message: 'Run deleted and archived to audit log.',
            deletedRunId: req.params.runId,
            auditId
        });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// ─── RE-RUN a past execution using the LATEST workflow definition ──────────────
// The original trigger payload is replayed; any overrides can be sent in body
router.post('/:runId/rerun', async (req, res) => {
    try {
        const db = (0, db_1.getDb)();
        const run = await db.get('SELECT * FROM workflow_runs WHERE id = ?', [req.params.runId]);
        if (!run)
            return res.status(404).json({ error: 'Original run not found' });
        if (run.status !== 'failed') {
            return res.status(400).json({ error: 'Only runs with a "failed" status can be re-run.' });
        }
        // Check if the existing workflow is active, otherwise prevent rerun
        const workflow = await db.get('SELECT * FROM workflows WHERE id = ?', [run.workflow_id]);
        if (!workflow) {
            return res.status(404).json({ error: 'Workflow associated with this run not found' });
        }
        if (workflow.active !== 1) {
            return res.status(400).json({ error: 'Cannot re-run workflow because it is currently inactive. Please activate it first.' });
        }
        // Replay original trigger payload merged with overrides
        const originalPayload = run.trigger_data ? JSON.parse(run.trigger_data) : {};
        const mergedPayload = {
            ...originalPayload,
            ...(req.body || {}),
            _rerunOf: run.id,
            _rerunAt: new Date().toISOString()
        };
        const nextRunVersion = (run.run_version || 1) + 1;
        let correlationId = run.correlation_id;
        if (!correlationId) {
            correlationId = run.id;
            await db.run('UPDATE workflow_runs SET correlation_id = ? WHERE id = ?', [correlationId, run.id]);
        }
        const authHeader = req.headers.authorization;
        const userSsoToken = authHeader ? authHeader.replace(/^Bearer\s+/i, '') : null;
        const triggeredBy = req.headers['x-username'] || 'rerun';
        const newRunId = await (0, queueWorker_1.triggerWorkflow)(run.workflow_id, mergedPayload, {
            workflowVersion: workflow.version,
            runVersion: nextRunVersion,
            correlationId: correlationId,
            userSsoToken: userSsoToken || undefined,
            triggeredBy
        });
        res.status(201).json({
            message: 'Re-run started with the current active workflow definition.',
            newRunId,
            rerunOf: run.id,
            workflowId: run.workflow_id
        });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// bulk delete runs
router.post('/bulk-delete', async (req, res) => {
    try {
        const { runIds } = req.body;
        if (!Array.isArray(runIds) || runIds.length === 0) {
            return res.status(400).json({ error: 'Run IDs must be a non-empty array' });
        }
        const db = (0, db_1.getDb)();
        const reason = req.body?.reason || 'Bulk deleted from UI';
        const deletedBy = req.headers['x-username'] || 'unknown';
        for (const runId of runIds) {
            const run = await db.get(`SELECT r.*, w.name as workflow_name, p.name as project_name
         FROM workflow_runs r
         JOIN workflows w ON r.workflow_id = w.id
         JOIN projects p ON w.project_id = p.id
         WHERE r.id = ?`, [runId]);
            if (!run)
                continue;
            const stepCountRow = await db.get('SELECT COUNT(*) as cnt FROM node_executions WHERE run_id = ?', [runId]);
            // Audit snapshot
            await db.run(`INSERT INTO deleted_runs_audit
           (id, original_run_id, workflow_id, workflow_name, project_name,
            original_status, trigger_data, step_count, triggered_by,
            original_started_at, original_completed_at, deleted_reason, deleted_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
                (0, uuid_1.v4)(),
                run.id,
                run.workflow_id,
                run.workflow_name,
                run.project_name,
                run.status,
                run.trigger_data,
                stepCountRow?.cnt || 0,
                run.triggered_by || null,
                run.started_at,
                run.completed_at,
                reason,
                deletedBy
            ]);
            await db.run('DELETE FROM node_executions WHERE run_id = ?', [runId]);
            await db.run('DELETE FROM workflow_runs WHERE id = ?', [runId]);
        }
        res.json({ message: `Successfully deleted ${runIds.length} runs.` });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// bulk archive runs
router.post('/bulk-archive', async (req, res) => {
    try {
        const { runIds } = req.body;
        if (!Array.isArray(runIds) || runIds.length === 0) {
            return res.status(400).json({ error: 'Run IDs must be a non-empty array' });
        }
        const db = (0, db_1.getDb)();
        for (const runId of runIds) {
            await db.run("UPDATE workflow_runs SET status = 'archived' WHERE id = ?", [runId]);
        }
        res.json({ message: `Successfully archived ${runIds.length} runs.` });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
exports.default = router;
