import { initDb, getDb } from './db';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(__dirname, '../.env') });

async function main() {
  await initDb();
  const db = getDb();
  const run = await db.get('SELECT * FROM workflow_runs WHERE id = ?', ['ca8cc432-5d95-40ce-a992-779d5c5e6e34']);
  console.log('Run details:', JSON.stringify(run, null, 2));

  const executions = await db.all('SELECT * FROM node_executions WHERE run_id = ?', ['ca8cc432-5d95-40ce-a992-779d5c5e6e34']);
  console.log('Executions detail:', JSON.stringify(executions, null, 2));
}

main().catch(console.error);
