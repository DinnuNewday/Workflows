"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
process.env.DB_PATH = './data/test_error.db';
const db_1 = require("./db");
const queueWorker_1 = require("./queue/queueWorker");
const uuid_1 = require("uuid");
async function testLoopErrorHandling() {
    console.log('===================================================');
    console.log('       STARTING LOOP ERROR HANDLING TEST           ');
    console.log('===================================================');
    // Initialize SQLite database
    await (0, db_1.initDb)();
    const db = (0, db_1.getDb)();
    // Create a clean dummy project
    const projectId = 'err-test-proj';
    await db.run('DELETE FROM projects WHERE id = ?', [projectId]);
    await db.run('INSERT INTO projects (id, name, description) VALUES (?, ?, ?)', [projectId, 'Error Testing Project', 'Verifying onError behavior inside loops']);
    // Setup loop workflow
    const workflowId = 'loop-error-wf';
    await db.run('DELETE FROM workflows WHERE id = ?', [workflowId]);
    // Define steps
    // 1. Loop Iterator: iterates over [1, 2, 3]
    // 2. Condition node: throws error on item === 2, configured with onError: 'continue_loop'
    // 3. Script Node (on true path): logs success
    const nodes = [
        {
            id: 'loop_init',
            type: 'customNode',
            data: {
                label: 'Loop Iterator',
                type: 'loop',
                config: { arrayExpression: '[1, 2, 3]' }
            }
        },
        {
            id: 'step_check',
            type: 'customNode',
            data: {
                label: 'Throw on 2',
                type: 'condition',
                config: {
                    expression: 'item === 2 ? (undefined).foo : true', // item === 2 throws TypeError
                    onError: 'continue_loop' // skip iteration, proceed next item
                }
            }
        },
        {
            id: 'log_success',
            type: 'customNode',
            data: {
                label: 'Log Success',
                type: 'script',
                config: {
                    language: 'javascript',
                    code: 'console.log("ITEM SUCCESSFUL:", item); return { val: item };'
                }
            }
        }
    ];
    const edges = [
        {
            id: 'e1',
            source: 'loop_init',
            sourceHandle: 'loopBody',
            target: 'step_check',
            targetHandle: 'input'
        },
        {
            id: 'e2',
            source: 'step_check',
            sourceHandle: 'true',
            target: 'log_success',
            targetHandle: 'input'
        },
        {
            id: 'e3',
            source: 'log_success',
            sourceHandle: 'output',
            target: 'loop_init',
            targetHandle: 'input'
        }
    ];
    await db.run(`INSERT INTO workflows (id, project_id, name, description, trigger_type, trigger_config, nodes, edges)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [
        workflowId,
        projectId,
        'Loop Continuation Test',
        'Test skip iteration continue loop configurations',
        'manual',
        '{}',
        JSON.stringify(nodes),
        JSON.stringify(edges)
    ]);
    console.log('Inserted loop error handling workflow.');
    // Start queue worker
    (0, queueWorker_1.startQueueWorker)();
    // Trigger manual execution
    const runId = (0, uuid_1.v4)();
    await db.run(`INSERT INTO workflow_runs (id, workflow_id, status, started_at)
     VALUES (?, ?, ?, CURRENT_TIMESTAMP)`, [runId, workflowId, 'running']);
    await db.run(`INSERT INTO queue_jobs (run_id, workflow_id, node_id, status, payload, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`, [
        runId,
        workflowId,
        'loop_init',
        'queued',
        JSON.stringify({ source_node_id: null })
    ]);
    console.log(`Triggered workflow run with ID: ${runId}`);
    console.log('Waiting 8 seconds for queue execution paths to finish...');
    await new Promise((resolve) => setTimeout(resolve, 8000));
    // Fetch results
    const runState = await db.get('SELECT status FROM workflow_runs WHERE id = ?', [runId]);
    console.log(`\n===================================================`);
    console.log(`Run Completion State: [${runState?.status?.toUpperCase()}]`);
    console.log(`===================================================`);
    const executions = await db.all('SELECT node_id, node_name, status, error_message, logs FROM node_executions WHERE run_id = ? ORDER BY started_at ASC', [runId]);
    console.log('\nStep-by-step executions logs:');
    executions.forEach((e, idx) => {
        const icon = e.status === 'completed' ? '🟢' : e.status === 'failed' ? '🔴' : '⚪';
        console.log(`\n${icon} [${e.node_name}] (${e.node_id}) -> Status: ${e.status.toUpperCase()}`);
        if (e.error_message) {
            console.log(`   ⚠️ Handled Exception: ${e.error_message}`);
        }
        if (e.logs) {
            console.log('   Logs:');
            e.logs.split('\n').forEach((line) => console.log(`     | ${line}`));
        }
    });
    console.log('\n===================================================');
    if (runState?.status === 'completed') {
        console.log(' 🎉 LOOP ERROR HANDLING TEST PASSED SUCCESSFULLY!');
    }
    else {
        console.log(' ❌ LOOP ERROR HANDLING TEST FAILED.');
    }
    console.log('===================================================');
    process.exit(runState?.status === 'completed' ? 0 : 1);
}
testLoopErrorHandling();
