"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const db_1 = require("./db");
const queueWorker_1 = require("./queue/queueWorker");
async function testSeeded() {
    console.log('===================================================');
    console.log('      STARTING SEEDED LEADS PIPELINE TEST          ');
    console.log('===================================================');
    // Initialize DB and clear past runs/leads for clean state
    const db = await (0, db_1.initDb)();
    await db.run('DELETE FROM workflow_runs');
    await db.run('DELETE FROM node_executions');
    await db.run('DELETE FROM queue_jobs');
    await db.run('DELETE FROM processed_leads');
    // Start the background queue worker
    (0, queueWorker_1.startQueueWorker)();
    // Trigger manual run of the seeded Leads Aggregator workflow
    const flowId = 'leads-workflow';
    const runId = await (0, queueWorker_1.triggerWorkflow)(flowId, {});
    console.log(`Triggered seeded workflow run with ID: ${runId}`);
    console.log('Waiting 10 seconds for loop nodes to query public API and insert into SQLite...');
    await new Promise(resolve => setTimeout(resolve, 10000));
    // Inspect the runs status
    const runState = await db.get('SELECT status FROM workflow_runs WHERE id = ?', [runId]);
    console.log(`Run Execution State: ${runState?.status || 'unknown'}`);
    // Print execution step counts
    const execs = await db.all('SELECT node_name, status, count(*) as count FROM node_executions WHERE run_id = ? GROUP BY node_name, status', [runId]);
    console.log('\nStep Node Executions summary:');
    execs.forEach(e => {
        console.log(` - Step [${e.node_name}] was processed with status: ${e.status} (Count: ${e.count})`);
    });
    // Query SQLite to verify leads were processed and written
    const leads = await db.all('SELECT * FROM processed_leads ORDER BY status DESC, id ASC');
    console.log('\n===================================================');
    console.log(`          SQLite PROCESSED LEADS RECORDS (${leads.length})`);
    console.log('===================================================');
    leads.forEach(l => {
        console.log(` 👤 ID: ${l.id.padEnd(8)} | Name: ${l.name.padEnd(22)} | Email: ${l.email.padEnd(25)} | City: ${l.city.padEnd(16)} | Status: ${l.status}`);
    });
    console.log('===================================================');
    process.exit(0);
}
testSeeded().catch(err => {
    console.error('Test execution failed:', err);
    process.exit(1);
});
