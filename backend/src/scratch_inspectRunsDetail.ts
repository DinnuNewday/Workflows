import { initDb, getDb } from './db';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(__dirname, '../.env') });

async function main() {
  await initDb();
  const db = getDb();
  
  const runIds = ['1d05847b-fdbf-43c2-ab12-c7e2461468aa', '341a8c3e-0eed-44de-b391-7f6a886d7ccb', 'e4dcc2fb-a480-4d40-a841-c3ae6a4505a5'];
  for (const id of runIds) {
    const run = await db.get("SELECT * FROM workflow_runs WHERE id = ?", [id]);
    console.log(`\n================ RUN ${id} ===============`);
    console.log('Run details:', JSON.stringify(run, null, 2));
    
    const execs = await db.all("SELECT * FROM node_executions WHERE run_id = ?", [id]);
    console.log('Node executions:');
    for (const e of execs) {
      console.log(`- Node: ${e.node_id} (${e.node_name}) | Type: ${e.node_type} | Status: ${e.status} | Error: ${e.error_message}`);
      console.log(`  Logs: ${e.logs}`);
    }
  }
}

main().catch(console.error);
