"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.triggerWorkflow = triggerWorkflow;
exports.startQueueWorker = startQueueWorker;
exports.stopQueueWorker = stopQueueWorker;
const db_1 = require("../db");
const uuid_1 = require("uuid");
const nodeExecutor_1 = require("../executor/nodeExecutor");
let workerInterval = null;
let isProcessing = false;
// HIGH #12 — Retry configuration
const MAX_ATTEMPTS = 3;
const RETRY_BACKOFF_MS = [0, 10_000, 60_000]; // immediate, 10s, 60s
/**
 * Triggers a workflow by creating a run and enqueuing the start nodes
 */
function sanitizeIdentifier(name) {
    if (!name)
        return 'step';
    return name
        .replace(/[^a-zA-Z0-9_$]/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_+|_+$/g, '');
}
/**
 * Triggers a workflow by creating a run and enqueuing the start nodes
 */
async function triggerWorkflow(workflowId, triggerData, options) {
    const db = (0, db_1.getDb)();
    const runId = (0, uuid_1.v4)();
    // Get workflow details
    const workflow = await db.get('SELECT * FROM workflows WHERE id = ?', [workflowId]);
    if (!workflow) {
        throw new Error('Workflow not found');
    }
    const allowInactive = options?.allowInactive ?? false;
    if (workflow.active !== 1 && !allowInactive) {
        throw new Error(`Workflow is currently inactive and cannot be automatically triggered`);
    }
    const workflowVersion = options?.workflowVersion ?? workflow.version ?? 1;
    const runVersion = options?.runVersion ?? 1;
    const correlationId = options?.correlationId ?? (0, uuid_1.v4)();
    // Initialize variables from schema defaults and merge triggerData
    let variables = {};
    if (workflow.input_schema) {
        try {
            const schema = JSON.parse(workflow.input_schema);
            Object.keys(schema).forEach(key => {
                if (schema[key] && schema[key].default !== undefined) {
                    variables[key] = schema[key].default;
                }
            });
        }
        catch { }
    }
    variables = { ...variables, ...(triggerData || {}) };
    if (options?.userSsoToken) {
        variables._userSsoToken = options.userSsoToken;
    }
    // Create workflow run entry
    await db.run(`INSERT INTO workflow_runs (id, workflow_id, status, trigger_data, workflow_version, run_version, correlation_id, variables, triggered_by, started_at) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`, [
        runId,
        workflowId,
        'running',
        JSON.stringify(triggerData),
        workflowVersion,
        runVersion,
        correlationId,
        JSON.stringify(variables),
        options?.triggeredBy || null
    ]);
    const nodes = JSON.parse(workflow.nodes);
    const edges = JSON.parse(workflow.edges);
    // Find start nodes: nodes that have no incoming edges
    const targetNodeIds = new Set(edges.map((e) => e.target));
    const startNodes = nodes.filter((n) => !targetNodeIds.has(n.id));
    // If there are no nodes at all
    if (nodes.length === 0) {
        await db.run('UPDATE workflow_runs SET status = ?, completed_at = CURRENT_TIMESTAMP WHERE id = ?', ['completed', runId]);
        return runId;
    }
    // Enqueue jobs for start nodes
    const actualStartNodes = startNodes.length > 0 ? startNodes : [nodes[0]];
    for (const startNode of actualStartNodes) {
        await db.run(`INSERT INTO queue_jobs (run_id, workflow_id, node_id, status, payload, created_at, updated_at) 
       VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`, [
            runId,
            workflowId,
            startNode.id,
            'queued',
            JSON.stringify({ source_node_id: null })
        ]);
    }
    console.log(`Workflow run ${runId} started with ${actualStartNodes.length} starter nodes.`);
    // Proactively kick off queue execution
    triggerQueueTick();
    return runId;
}
/**
 * Force running a tick of the queue
 */
function triggerQueueTick() {
    if (workerInterval) {
        // If running, we let the interval tick, or run it immediately
        processQueue().catch(err => console.error('Error during manual queue tick:', err));
    }
}
/**
 * Starts the polling worker to run jobs from the database
 */
function startQueueWorker() {
    if (workerInterval)
        return;
    // Poll database every 500ms for new jobs
    workerInterval = setInterval(async () => {
        try {
            await processQueue();
        }
        catch (error) {
            console.error('Error in queue worker:', error);
        }
    }, 500);
    console.log('Database-backed Workflow Queue Worker started.');
}
/**
 * Stops the queue worker
 */
function stopQueueWorker() {
    if (workerInterval) {
        clearInterval(workerInterval);
        workerInterval = null;
    }
}
/**
 * Process pending jobs in the queue
 */
async function processQueue() {
    if (isProcessing)
        return;
    isProcessing = true;
    const db = (0, db_1.getDb)();
    // Find a job that is queued
    // We process one job at a time per tick to avoid concurrency collisions locally,
    // but it runs very quickly.
    const job = await db.get(`
    SELECT * FROM queue_jobs 
    WHERE status = 'queued' 
       OR (status = 'failed' AND attempts < ${MAX_ATTEMPTS} AND (retry_after IS NULL OR retry_after <= CURRENT_TIMESTAMP))
    ORDER BY created_at ASC 
    OFFSET 0 ROWS FETCH NEXT 1 ROWS ONLY
  `);
    if (!job) {
        isProcessing = false;
        return;
    }
    try {
        // Update job status to processing
        await db.run('UPDATE queue_jobs SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', ['processing', job.id]);
        await processJob(job);
        // Delete job from queue once successfully processed
        await db.run('DELETE FROM queue_jobs WHERE id = ?', [job.id]);
    }
    catch (error) {
        console.error(`Error processing job ID ${job.id} (attempt ${(job.attempts || 0) + 1}):`, error);
        const newAttempts = (job.attempts || 0) + 1;
        if (newAttempts >= MAX_ATTEMPTS) {
            // Move to permanent failure — dead-letter
            await db.run(`UPDATE queue_jobs SET status = 'dead_letter', attempts = ?, error_message = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [newAttempts, error.message?.slice(0, 500) || 'Unknown error', job.id]);
            console.error(`Job ${job.id} moved to dead-letter queue after ${MAX_ATTEMPTS} attempts.`);
        }
        else {
            // Exponential backoff retry
            const backoffMs = RETRY_BACKOFF_MS[newAttempts] ?? 60_000;
            const retryAfter = new Date(Date.now() + backoffMs).toISOString();
            await db.run(`UPDATE queue_jobs SET status = 'failed', attempts = ?, error_message = ?, retry_after = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [newAttempts, error.message?.slice(0, 500) || 'Unknown error', retryAfter, job.id]);
            console.warn(`Job ${job.id} failed. Retrying in ${backoffMs / 1000}s (attempt ${newAttempts}/${MAX_ATTEMPTS}).`);
        }
    }
    finally {
        isProcessing = false;
        // Immediately schedule next check
        setImmediate(() => processQueue().catch(err => console.error('Error in chain process:', err)));
    }
}
/**
 * Core processing logic for a single job
 */
async function processJob(job) {
    const db = (0, db_1.getDb)();
    const { run_id, workflow_id, node_id, payload } = job;
    const parsedPayload = payload ? JSON.parse(payload) : {};
    const sourceNodeId = parsedPayload.source_node_id;
    // 1. Get workflow details
    const workflow = await db.get('SELECT * FROM workflows WHERE id = ?', [workflow_id]);
    if (!workflow) {
        throw new Error(`Workflow ${workflow_id} not found`);
    }
    const nodes = JSON.parse(workflow.nodes);
    const edges = JSON.parse(workflow.edges);
    const node = nodes.find((n) => n.id === node_id);
    if (!node) {
        throw new Error(`Node ${node_id} not found in workflow`);
    }
    const nodeType = node.data?.type || node.type;
    // 2. Build execution context from DB
    const project = await db.get('SELECT * FROM projects WHERE id = ?', [workflow.project_id]);
    let projectInput = {};
    if (project && project.expected_input) {
        try {
            projectInput = JSON.parse(project.expected_input);
        }
        catch (e) {
            projectInput = project.expected_input;
        }
    }
    const run = await db.get('SELECT * FROM workflow_runs WHERE id = ?', [run_id]);
    if (!run) {
        throw new Error(`Run ${run_id} not found`);
    }
    const triggerData = run.trigger_data ? JSON.parse(run.trigger_data) : {};
    const variables = run.variables ? JSON.parse(run.variables) : {};
    const previousExecutions = await db.all('SELECT * FROM node_executions WHERE run_id = ? AND status = ?', [run_id, 'completed']);
    // Build context
    const context = {
        trigger: triggerData,
        projectInput: projectInput,
        variables: variables,
        nodes: {},
        _loops: {},
        loopItem: parsedPayload.item,
        loopIndex: parsedPayload.index
    };
    const nodeMap = new Map((nodes || []).map((n) => [n.id, n]));
    for (const exec of previousExecutions) {
        // Build step context — expose .result / .output as well as direct .data / .status shortcuts
        const rawOutput = exec.output_data ? (typeof exec.output_data === 'string' ? JSON.parse(exec.output_data) : exec.output_data) : null;
        const stepContext = {
            status: exec.status,
            output: rawOutput,
            result: rawOutput,
            // Convenience shortcuts: nodes.MyAlias.data, nodes.MyAlias.status_code, nodes.MyAlias.headers
            data: rawOutput?.data,
            headers: rawOutput?.headers,
            status_code: rawOutput?.status
        };
        context.nodes[exec.node_id] = stepContext;
        // Look up Node Alias from workflow nodes list definition
        const definitionNode = nodeMap.get(exec.node_id);
        if (definitionNode) {
            const alias = definitionNode.data?.alias || definitionNode.id;
            const cleanAlias = sanitizeIdentifier(alias);
            context[cleanAlias] = stepContext;
            context.nodes[cleanAlias] = stepContext;
        }
        // Add node by clean sanitized step name
        if (exec.node_name) {
            const cleanName = sanitizeIdentifier(exec.node_name);
            context[cleanName] = stepContext;
            context.nodes[cleanName] = stepContext;
        }
        // If it was a loop node, capture its loop state
        if (rawOutput && rawOutput._loopState) {
            context._loops[exec.node_id] = rawOutput._loopState;
        }
    }
    // Handle visual graph loops:
    // If the node we are running is a Loop Node, and it was triggered by a node inside the loop body,
    // we must update its loop state by appending the output of the sourceNodeId.
    if (nodeType === 'loop' && sourceNodeId) {
        const loopState = context._loops[node.id];
        if (loopState) {
            const sourceOutput = context.nodes[sourceNodeId]?.output;
            if (sourceOutput) {
                loopState.outputs.push(sourceOutput);
            }
        }
    }
    // 3. Mark Node Execution as running
    const execId = (0, uuid_1.v4)();
    await db.run(`INSERT INTO node_executions (id, run_id, node_id, node_name, node_type, status, started_at)
     VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`, [execId, run_id, node_id, node.data?.label || node.id, nodeType, 'running']);
    // 4. Execute the Node
    const result = await (0, nodeExecutor_1.executeNode)(node, context);
    // 5. Save execution results and logs
    const inputSnapshot = {
        node_config: {
            label: node.data?.label,
            type: node.data?.type,
            config: node.data?.config
        },
        context_inputs: {
            trigger: context.trigger ?? null,
            projectInput: context.projectInput ?? null,
            // Include resolved outputs from directly connected previous nodes
            prev_nodes: Object.fromEntries(Object.entries(context.nodes)
                .filter(([, v]) => v && v.output !== undefined)
                .map(([k, v]) => [k, v.output]))
        }
    };
    await db.run(`UPDATE node_executions 
     SET status = ?, input_data = ?, output_data = ?, logs = ?, error_message = ?, completed_at = CURRENT_TIMESTAMP
     WHERE id = ?`, [
        result.status,
        JSON.stringify(inputSnapshot),
        JSON.stringify(result.output),
        result.logs.join('\n'),
        result.errorMessage || null,
        execId
    ]);
    // Persist updated variables back to workflow_runs in db
    await db.run('UPDATE workflow_runs SET variables = ? WHERE id = ?', [JSON.stringify(context.variables || {}), run_id]);
    if (result.status === 'failed') {
        const onError = node.data?.config?.onError || 'stop';
        if (onError === 'continue_step') {
            console.log(`Node ${node_id} failed, but config is continue_step. Proceeding.`);
            // Override status to completed and output with error details
            result.status = 'completed';
            result.output = { _error: result.errorMessage };
            // Update execution entry to 'completed' status so it matches visual canvas and previous executions logs queries
            await db.run('UPDATE node_executions SET status = ?, output_data = ? WHERE id = ?', ['completed', JSON.stringify(result.output), execId]);
        }
        else if (onError === 'continue_loop' && parsedPayload._loopState) {
            const loopNodeId = parsedPayload._loopState.loopNodeId;
            console.log(`Node ${node_id} failed inside loop, skip iteration. Continuing loop ${loopNodeId}.`);
            if (loopNodeId) {
                // Enqueue the loop node directly to run the next item!
                const nextPayload = {
                    source_node_id: node_id,
                    item: parsedPayload.item,
                    index: parsedPayload.index,
                    _loopState: parsedPayload._loopState
                };
                await db.run(`INSERT INTO queue_jobs (run_id, workflow_id, node_id, status, payload, created_at, updated_at) 
           VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`, [
                    run_id,
                    workflow_id,
                    loopNodeId,
                    'queued',
                    JSON.stringify(nextPayload)
                ]);
                return; // Exits queue worker so it doesn't enqueue next edges of the failed node!
            }
        }
        else {
            // Default: stop
            // Stop execution path and mark workflow run as failed
            await db.run('UPDATE workflow_runs SET status = ?, completed_at = CURRENT_TIMESTAMP WHERE id = ?', ['failed', run_id]);
            await sendWorkflowFailureEmails(workflow_id, run_id, result.errorMessage);
            return;
        }
    }
    // 6. Find outgoing edges
    const outgoingEdges = edges.filter((e) => e.source === node_id);
    let nextEdges = outgoingEdges;
    // Filter based on Condition result
    if (nodeType === 'condition') {
        const condResult = result.output.result; // true or false
        nextEdges = outgoingEdges.filter((e) => e.sourceHandle === String(condResult));
    }
    // Filter based on Loop state
    if (nodeType === 'loop') {
        const loopActive = result.output.active; // true (looping) or false (completed)
        if (loopActive) {
            nextEdges = outgoingEdges.filter((e) => e.sourceHandle === 'loopBody');
        }
        else {
            nextEdges = outgoingEdges.filter((e) => e.sourceHandle === 'onComplete');
        }
    }
    // Enqueue next nodes
    for (const edge of nextEdges) {
        let nextPayload = { source_node_id: node_id };
        if (nodeType === 'loop' && result.output.active) {
            // Loop Node starting/progressing an iteration
            nextPayload.item = result.output.item;
            nextPayload.index = result.output.index;
            nextPayload._loopState = result.output._loopState;
        }
        else if (parsedPayload.item !== undefined) {
            // Propagate current loop iteration payload to descendant nodes inside loop body
            nextPayload.item = parsedPayload.item;
            nextPayload.index = parsedPayload.index;
            nextPayload._loopState = parsedPayload._loopState;
        }
        await db.run(`INSERT INTO queue_jobs (run_id, workflow_id, node_id, status, payload, created_at, updated_at) 
       VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`, [
            run_id,
            workflow_id,
            edge.target,
            'queued',
            JSON.stringify(nextPayload)
        ]);
    }
    // 7. Check if the workflow is completed
    // A run is completed if there are no more jobs in queue_jobs for this run_id
    const activeJobs = await db.get("SELECT COUNT(*) as count FROM queue_jobs WHERE run_id = ? AND id != ?", [run_id, job.id]);
    if (activeJobs.count === 0) {
        // Double check if we failed anywhere in this run (if the status has been marked as failed)
        const runStatus = await db.get("SELECT status FROM workflow_runs WHERE id = ?", [run_id]);
        if (runStatus && runStatus.status === 'running') {
            await db.run('UPDATE workflow_runs SET status = ?, completed_at = CURRENT_TIMESTAMP WHERE id = ?', ['completed', run_id]);
            console.log(`Workflow run ${run_id} completed successfully.`);
        }
    }
}
/**
 * Sends a simulated failure email to list of configured failure email addresses
 */
async function sendWorkflowFailureEmails(workflowId, runId, errorDetails) {
    try {
        const db = (0, db_1.getDb)();
        const workflow = await db.get('SELECT name, settings FROM workflows WHERE id = ?', [workflowId]);
        if (!workflow)
            return;
        const settings = workflow.settings ? JSON.parse(workflow.settings) : {};
        const failureEmails = settings.failureEmails;
        if (!failureEmails)
            return;
        const emails = typeof failureEmails === 'string'
            ? failureEmails.split(',').map((email) => email.trim()).filter((email) => email.length > 0)
            : Array.isArray(failureEmails) ? failureEmails : [];
        if (emails.length === 0)
            return;
        const appBaseUrl = process.env.APP_BASE_URL || `http://localhost:${process.env.PORT || '5173'}`;
        const subject = `⚠️ [ALERT] FlowOrchestra Workflow Failed: ${workflow.name}`;
        const body = `
========================================================================
🚨 FLOWORCHESTRA WORKFLOW FAILURE ALERT
========================================================================
Workflow Name:  ${workflow.name}
Workflow ID:    ${workflowId}
Run ID:         ${runId}
Timestamp:      ${new Date().toISOString()}
Status:         FAILED

Error Details:
------------------------------------------------------------------------
${errorDetails || 'No detailed error message provided.'}
------------------------------------------------------------------------

Please check the FlowOrchestra Dashboard for step-by-step logs:
${appBaseUrl}

========================================================================
    `.trim();
        console.log('\n===================================================');
        console.log('            SIMULATED EMAIL SENDER ACTIVE          ');
        console.log('===================================================');
        console.log(`To:       ${emails.join(', ')}`);
        console.log(`Subject:  ${subject}`);
        console.log(`Body:\n${body}`);
        console.log('===================================================\n');
    }
    catch (err) {
        console.error('Failed to send workflow failure emails:', err.message);
    }
}
