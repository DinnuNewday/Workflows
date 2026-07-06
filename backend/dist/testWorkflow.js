"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const db_1 = require("./db");
const queueWorker_1 = require("./queue/queueWorker");
const http_1 = __importDefault(require("http"));
async function runTest() {
    console.log('===================================================');
    console.log('       STARTING AUTOMATED E2E INTEGRATION TEST      ');
    console.log('===================================================');
    // 1. Spin up a local mock server to handle Auth and API requests
    const testServer = http_1.default.createServer((req, res) => {
        let body = '';
        req.on('data', chunk => {
            body += chunk.toString();
        });
        req.on('end', () => {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            if (req.url === '/auth' && req.method === 'POST') {
                // Echo back a mock JWT token inside the JSON payload
                res.end(JSON.stringify({
                    json: {
                        jwtToken: 'auth-header-secret-999'
                    }
                }));
            }
            else if (req.url === '/api' && req.method === 'GET') {
                // Return a valid account detail response
                res.end(JSON.stringify({
                    status: 'success',
                    data: {
                        accountName: 'John Doe',
                        balance: 5000
                    }
                }));
            }
            else {
                res.writeHead(404);
                res.end(JSON.stringify({ error: 'Not Found' }));
            }
        });
    });
    await new Promise((resolve) => {
        testServer.listen(9999, '127.0.0.1', () => {
            console.log('Mock HTTP server listening on http://127.0.0.1:9999');
            resolve();
        });
    });
    await (0, db_1.initDb)();
    const db = (0, db_1.getDb)();
    // Clear existing test data to start fresh
    await db.run('DELETE FROM projects WHERE id = ?', ['test-proj']);
    await db.run('DELETE FROM workflows WHERE id = ?', ['test-flow']);
    // 2. Insert Project record
    await db.run('INSERT INTO projects (id, name, description) VALUES (?, ?, ?)', ['test-proj', 'E2E Verification Project', 'Tests APIs, variables, loops, DB triggers, and conditions']);
    // 3. Setup Nodes and Edges
    // Node 1: Mock Auth login POST to local server
    const node1 = {
        id: 'auth_node',
        type: 'customNode',
        position: { x: 50, y: 150 },
        data: {
            label: 'Auth Service Login',
            type: 'auth',
            config: {
                url: 'http://127.0.0.1:9999/auth',
                method: 'POST',
                body: JSON.stringify({ username: 'admin' })
            }
        }
    };
    // Node 2: API Node that inherits the authentication token automatically from auth_node
    const node2 = {
        id: 'api_node',
        type: 'customNode',
        position: { x: 300, y: 150 },
        data: {
            label: 'Fetch Account Data',
            type: 'api',
            config: {
                url: 'http://127.0.0.1:9999/api',
                method: 'GET',
                authSourceNodeId: 'auth_node'
            }
        }
    };
    // Node 3: Condition Node checking status is 200
    const node3 = {
        id: 'cond_node',
        type: 'customNode',
        position: { x: 550, y: 150 },
        data: {
            label: 'Verify Response Status',
            type: 'condition',
            config: {
                expression: 'nodes.api_node.output.status === 200'
            }
        }
    };
    // Node 4: DB action querying projects count on MSSQL
    const node4 = {
        id: 'db_node',
        type: 'customNode',
        position: { x: 800, y: 150 },
        data: {
            label: 'Log Success to MSSQL',
            type: 'db_sp',
            config: {
                dbType: 'mssql',
                connectionString: `Server=${process.env.DB_HOST || 'localhost'};Initial Catalog=${process.env.DB_DATABASE || 'Workflow-Admin'};User Id=${process.env.DB_USER || 'WorkflowAdmin'};Password=${process.env.DB_PASSWORD || ''};TrustServerCertificate=true;`,
                query: 'SELECT COUNT(*) as projectCount FROM projects'
            }
        }
    };
    const nodes = [node1, node2, node3, node4];
    // Map edges
    const edges = [
        { id: 'e1', source: 'auth_node', target: 'api_node', sourceHandle: 'output', targetHandle: 'input' },
        { id: 'e2', source: 'api_node', target: 'cond_node', sourceHandle: 'output', targetHandle: 'input' },
        { id: 'e3_true', source: 'cond_node', target: 'db_node', sourceHandle: 'true', targetHandle: 'input' }
    ];
    // Save the workflow
    await db.run(`INSERT INTO workflows (id, project_id, name, description, trigger_type, trigger_config, nodes, edges, active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
        'test-flow',
        'test-proj',
        'Automated E2E Flow',
        'Tests full logic: login API -> authenticated API -> condition check -> DB action',
        'manual',
        JSON.stringify({}),
        JSON.stringify(nodes),
        JSON.stringify(edges),
        1
    ]);
    console.log('Inserted integration test workflow into MSSQL.');
    // 4. Turn on Queue Worker
    (0, queueWorker_1.startQueueWorker)();
    console.log('Queue worker thread started polling.');
    // 5. Trigger manual execution
    const runId = await (0, queueWorker_1.triggerWorkflow)('test-flow', { inputData: 'E2E Testing payload' });
    console.log(`Triggered workflow run with ID: ${runId}`);
    // 6. Watch execution run progression
    let secondsElapsed = 0;
    const watcher = setInterval(async () => {
        secondsElapsed++;
        const run = await db.get('SELECT * FROM workflow_runs WHERE id = ?', [runId]);
        if (!run) {
            console.log('Waiting for run entry creation...');
            return;
        }
        console.log(`[t=${secondsElapsed}s] Execution State: ${run.status}`);
        if (run.status === 'completed' || run.status === 'failed') {
            clearInterval(watcher);
            (0, queueWorker_1.stopQueueWorker)();
            testServer.close();
            console.log('\n===================================================');
            console.log('              STEP-BY-STEP NODE RUN LOGS            ');
            console.log('===================================================');
            const nodeExecs = await db.all('SELECT * FROM node_executions WHERE run_id = ? ORDER BY started_at ASC', [runId]);
            for (const exec of nodeExecs) {
                console.log(`\n🔹 Node ID: ${exec.node_id} | Label: "${exec.node_name}" | Type: ${exec.node_type}`);
                console.log(`   Status: ${exec.status.toUpperCase()}`);
                console.log(`   Logs:\n-------------------------------------------------\n${exec.logs}\n-------------------------------------------------`);
                if (exec.output_data) {
                    console.log(`   Output Data (first 250 chars): ${exec.output_data.slice(0, 250)}...`);
                }
                if (exec.error_message) {
                    console.log(`   Error Message: ${exec.error_message}`);
                }
            }
            console.log('\n===================================================');
            if (run.status === 'completed') {
                console.log(' 🎉 INTEGRATION TEST STATUS: PASSED SUCCESSFULLY!  ');
                console.log('===================================================');
                process.exit(0);
            }
            else {
                console.log(' ❌ INTEGRATION TEST STATUS: FAILED               ');
                console.log('===================================================');
                process.exit(1);
            }
        }
        if (secondsElapsed > 15) {
            clearInterval(watcher);
            (0, queueWorker_1.stopQueueWorker)();
            testServer.close();
            console.log('\n❌ INTEGRATION TEST STATUS: TIMEOUT (took more than 15s)');
            console.log('===================================================');
            process.exit(1);
        }
    }, 1000);
}
runTest().catch((err) => {
    console.error('Fatal error in integration test runner:', err);
    process.exit(1);
});
