/**
 * FlowOrchestra REST API Alias Trigger Application
 * 
 * This Node.js client triggers a workflow via its custom URL Alias endpoint,
 * authenticates using an Authorization Bearer token, polls the execution state
 * until completion, and prints the step-by-step outcomes.
 * 
 * Prerequisites:
 * 1. The FlowOrchestra server running on http://localhost:3000
 * 2. An active workflow with an Alias (e.g., 'process-leads') and Auth Token
 * 3. Node.js installed locally
 * 
 * Usage:
 *   node rest-trigger.js [aliasName] [authToken]
 */

const http = require('http');

// Configuration
const DEFAULT_ALIAS = 'process-leads';
const DEFAULT_TOKEN = 'custom_token_xyz';
const BASE_URL = 'http://localhost:3000';

const alias = process.argv[2] || DEFAULT_ALIAS;
const token = process.argv[3] || DEFAULT_TOKEN;

console.log('====================================================');
console.log('       FLOWORCHESTRA REST API ALIAS TRIGGER CLIENT  ');
console.log('====================================================');
console.log(`URL Alias:     ${alias}`);
console.log(`Auth Token:    ${token ? '***' + token.slice(-4) : 'None'}`);
console.log(`Server:        ${BASE_URL}`);

// HTTP JSON Request Helper
function request(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const dataStr = body ? JSON.stringify(body) : '';
    const reqHeaders = {
      'Content-Type': 'application/json',
      ...headers
    };
    if (body) {
      reqHeaders['Content-Length'] = Buffer.byteLength(dataStr);
    }

    const options = {
      hostname: 'localhost',
      port: 3000,
      path: path,
      method: method,
      headers: reqHeaders
    };

    const req = http.request(options, (res) => {
      let responseBody = '';
      res.on('data', (chunk) => {
        responseBody += chunk;
      });
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try {
            resolve(JSON.parse(responseBody));
          } catch (e) {
            resolve(responseBody);
          }
        } else {
          reject(new Error(`HTTP status ${res.statusCode}: ${responseBody}`));
        }
      });
    });

    req.on('error', (err) => reject(err));
    if (body) req.write(dataStr);
    req.end();
  });
}

async function run() {
  try {
    // 1. Send trigger request
    console.log('\n🚀 Dispatching trigger payload...');
    const payload = {
      leadSource: 'rest_client_sample',
      minConfidence: 0.9,
      notificationEmail: 'alert@company.org'
    };

    const headers = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const triggerRes = await request('POST', `/api/workflows/alias/${alias}`, payload, headers);
    const runId = triggerRes.runId;
    console.log(`✓ Trigger acknowledged successfully! Run ID: ${runId}`);

    // 2. Poll status
    console.log('\n⏳ Polling run progress...');
    let status = 'running';
    let details = null;

    while (status === 'running') {
      await new Promise(resolve => setTimeout(resolve, 800));
      details = await request('GET', `/api/runs/${runId}`);
      status = details.status;
      console.log(`   - State: [${status.toUpperCase()}]`);
    }

    console.log(`\n🎉 Workflow execution finished with status: ${status.toUpperCase()}`);

    // 3. Output Step Logs
    console.log('\n📥 Extracting step logs...');
    const steps = await request('GET', `/api/runs/${runId}/details`);

    console.log('\n====================================================');
    console.log('              STEP EXECUTION TABLE                  ');
    console.log('====================================================');
    console.log('Index | Name                  | Type       | Status');
    console.log('----------------------------------------------------');

    steps.forEach((step, idx) => {
      const idxStr = String(idx + 1).padEnd(5);
      const nameStr = step.node_name.substring(0, 21).padEnd(21);
      const typeStr = step.node_type.padEnd(10);
      const statusStr = step.status.toUpperCase();
      console.log(`${idxStr} | ${nameStr} | ${typeStr} | ${statusStr}`);
    });
    console.log('====================================================');

  } catch (err) {
    console.error('\n❌ Execution of rest client trigger failed:', err.message);
    console.log('Ensure that:');
    console.log('  1. The FlowOrchestra backend server is running (npm start).');
    console.log(`  2. A workflow with alias "${alias}" exists, is Active, and matches the auth token.`);
  }
}

run();
