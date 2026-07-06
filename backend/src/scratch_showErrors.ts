import { initDb, getDb } from './db';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load .env explicitly
dotenv.config({ path: path.join(__dirname, '../.env') });

async function main() {
  await initDb();
  const db = getDb();
  
  // Fetch latest failed node executions
  const execs = await db.all("SELECT TOP 10 * FROM node_executions ORDER BY started_at DESC");
  console.log('--- LATEST NODE EXECUTIONS ---');
  for (const e of execs) {
    console.log(`Time: ${e.started_at} | Node: ${e.node_id} (${e.node_name}) | Status: ${e.status} | Error: ${e.error_message}`);
    console.log(`Logs:\n${e.logs}\n-----------------------------------------`);
  }
}

main().catch(console.error);
