/**
 * FlowOrchestra Sample Trigger Application
 * 
 * This is a self-contained Node.js client script that showcases how to trigger 
 * a workflow run via API, monitor its execution progress, and inspect the outcomes.
 * 
 * Running this script requires:
 * 1. The FlowOrchestra backend server running on http://localhost:3000
 * 2. Node.js installed on your machine
 * 
 * Usage:
 *   node triggerFlow.js [workflowId]
 */

const http = require('http');

// Default target is the seeded Leads Aggregator workflow
const DEFAULT_WORKFLOW_ID = 'leads-workflow';
const workflowId = process.argv[2] || DEFAULT_WORKFLOW_ID;
const BASE_URL = 'http://localhost:3000';

console.log('===================================================');
console.log('      FLOWORCHESTRA CLIENT TRIGGER APPLICATION     ');
console.log('===================================================');
console.log(`Target Workflow: ${workflowId}`);
console.log(`Connecting to:   ${BASE_URL}`);

// Helper to perform HTTP JSON requests
function request(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const dataStr = body ? JSON.stringify(body) : '';
    const options = {
      hostname: 'localhost',
      port: 3000,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(dataStr)
      }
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
          reject(new Error(`HTTP Status ${res.statusCode}: ${responseBody}`));
        }
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    if (body) {
      req.write(dataStr);
    }
    req.end();
  });
}

async function run() {
  try {
    // 1. Trigger the workflow run
    console.log('\n🚀 Triggering workflow run...');
    const triggerPayload = {
      triggeredBy: 'External Node.js Client App',
      timestamp: new Date().toISOString(),
      metadata: { env: 'production', priority: 'high' }
    };
    
    const triggerRes = await request('POST', `/api/workflows/${workflowId}/trigger`, triggerPayload);
    const runId = triggerRes.runId;
    console.log(`✓ Workflow triggered successfully! Run ID: ${runId}`);

    // 2. Poll the run status until completion
    console.log('\n⏳ Polling run status...');
    let runStatus = 'running';
    let runDetails = null;

    while (runStatus === 'running') {
      await new Promise(resolve => setTimeout(resolve, 1000));
      runDetails = await request('GET', `/api/runs/${runId}`);
      runStatus = runDetails.status;
      console.log(` - Run state: [${runStatus.toUpperCase()}]`);
    }

    console.log(`\n🎉 Workflow execution finished with state: ${runStatus.toUpperCase()}`);

    // 3. Fetch step-by-step logs and payloads
    console.log('\n📥 Fetching step execution details...');
    const steps = await request('GET', `/api/runs/${runId}/details`);

    console.log('\n===================================================');
    console.log('              STEP-BY-STEP EXECUTION LOGS          ');
    console.log('===================================================');

    steps.forEach((step, idx) => {
      const statusIcon = step.status === 'completed' ? '🟢' : step.status === 'failed' ? '🔴' : '⚪';
      console.log(`\n${statusIcon} Step ${idx + 1}: [${step.node_name}] (${step.node_type})`);
      console.log(`   Execution ID: ${step.id}`);
      console.log(`   Status:       ${step.status.toUpperCase()}`);
      
      if (step.input_data) {
        const inStr = typeof step.input_data === 'string' ? step.input_data : JSON.stringify(step.input_data);
        console.log(`   Input Config:`);
        console.log(`     ${inStr.slice(0, 150)}${inStr.length > 150 ? '...' : ''}`);
      }

      if (step.output_data) {
        const outStr = typeof step.output_data === 'string' ? step.output_data : JSON.stringify(step.output_data);
        console.log(`   Output Data:`);
        console.log(`     ${outStr.slice(0, 150)}${outStr.length > 150 ? '...' : ''}`);
      }

      if (step.error_message) {
        console.log(`   ⚠️ Handled Exception:`);
        console.log(`     ${step.error_message}`);
      }

      if (step.logs) {
        console.log(`   Console Log Trace:`);
        const traceLines = step.logs.split('\n');
        traceLines.forEach(line => console.log(`     | ${line}`));
      }
      console.log('   -------------------------------------------------');
    });

    console.log('\n===================================================');
    console.log('               PIPELINE RUN COMPLETED              ');
    console.log('===================================================');

  } catch (err) {
    console.error('\n❌ Execution of client trigger script failed:', err.message);
    console.log('Please ensure the FlowOrchestra server is running locally on port 3000 (npm start).');
  }
}

run();
