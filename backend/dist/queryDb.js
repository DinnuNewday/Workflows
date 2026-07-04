"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const db_1 = require("./db");
async function runQuery() {
    await (0, db_1.initDb)();
    const db = (0, db_1.getDb)();
    console.log('\n--- WORKFLOW RUNS ---');
    const runs = await db.all('SELECT * FROM workflow_runs');
    console.log(JSON.stringify(runs, null, 2));
    console.log('\n--- NODE EXECUTIONS ---');
    const execs = await db.all('SELECT * FROM node_executions');
    for (const e of execs) {
        console.log(`Node: ${e.node_id} | Status: ${e.status} | Error: ${e.error_message}`);
        console.log(`Logs:\n${e.logs}\n`);
    }
    console.log('\n--- QUEUE JOBS ---');
    const jobs = await db.all('SELECT * FROM queue_jobs');
    console.log(JSON.stringify(jobs, null, 2));
}
runQuery().catch(console.error);
