"use strict";
/**
 * Migration script: SQLite → SQL Server (Workflow-Admin)
 *
 * Usage (from backend/ folder):
 *   npx ts-node src/migrateSqliteToMssql.ts
 *
 * Reads all rows from the local SQLite file and upserts them into
 * the target SQL Server database configured in backend/.env
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const dotenv_1 = __importDefault(require("dotenv"));
const sqlite3_1 = __importDefault(require("sqlite3"));
const sqlite_1 = require("sqlite");
dotenv_1.default.config({ path: path_1.default.join(__dirname, '..', '.env') });
const SQLITE_PATH = process.env.SQLITE_MIGRATE_SOURCE
    || path_1.default.join(__dirname, '..', 'data', 'workflows.db');
// ── MSSQL config from .env ───────────────────────────────────────────────────
const mssqlConfig = {
    server: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 1433,
    database: process.env.DB_DATABASE || 'Workflow-Admin',
    authentication: {
        type: 'default',
        options: {
            userName: process.env.DB_USER || 'WorkflowAdmin',
            password: process.env.DB_PASSWORD ?? ''
        }
    },
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};
// ── Tables to migrate (order matters for FK dependencies) ───────────────────
const TABLES = [
    'projects',
    'workflows',
    'workflow_versions',
    'workflow_runs',
    'node_executions',
    'queue_jobs',
    'deleted_runs_audit',
    'processed_leads'
];
// ── Schema DDL for SQL Server ─────────────────────────────────────────────────
const SCHEMA_SQL = `
IF OBJECT_ID('projects', 'U') IS NULL
CREATE TABLE projects (
  id VARCHAR(255) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  expected_input TEXT,
  expected_output TEXT,
  active INT DEFAULT 1,
  created_at DATETIME DEFAULT GETDATE(),
  updated_at DATETIME DEFAULT GETDATE()
);

IF OBJECT_ID('workflows', 'U') IS NULL
CREATE TABLE workflows (
  id VARCHAR(255) PRIMARY KEY,
  project_id VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  trigger_type VARCHAR(50) NOT NULL,
  trigger_config TEXT,
  nodes TEXT NOT NULL,
  edges TEXT NOT NULL,
  active INT DEFAULT 0,
  version INT DEFAULT 1,
  input_schema TEXT,
  result_schema TEXT,
  auth_token TEXT,
  alias VARCHAR(255),
  settings TEXT,
  created_at DATETIME DEFAULT GETDATE(),
  updated_at DATETIME DEFAULT GETDATE()
);

IF OBJECT_ID('workflow_versions', 'U') IS NULL
CREATE TABLE workflow_versions (
  id VARCHAR(255) PRIMARY KEY,
  workflow_id VARCHAR(255) NOT NULL,
  version INT NOT NULL,
  nodes TEXT NOT NULL,
  edges TEXT NOT NULL,
  trigger_config TEXT,
  version_note TEXT,
  created_at DATETIME DEFAULT GETDATE()
);

IF OBJECT_ID('workflow_runs', 'U') IS NULL
CREATE TABLE workflow_runs (
  id VARCHAR(255) PRIMARY KEY,
  workflow_id VARCHAR(255) NOT NULL,
  status VARCHAR(50) NOT NULL,
  trigger_data TEXT,
  workflow_version INT DEFAULT 1,
  run_version INT DEFAULT 1,
  correlation_id VARCHAR(255),
  variables TEXT,
  started_at DATETIME DEFAULT GETDATE(),
  completed_at DATETIME NULL
);

IF OBJECT_ID('node_executions', 'U') IS NULL
CREATE TABLE node_executions (
  id VARCHAR(255) PRIMARY KEY,
  run_id VARCHAR(255) NOT NULL,
  node_id VARCHAR(255) NOT NULL,
  node_name VARCHAR(255) NOT NULL,
  node_type VARCHAR(50) NOT NULL,
  status VARCHAR(50) NOT NULL,
  input_data TEXT,
  output_data TEXT,
  logs TEXT,
  error_message TEXT,
  started_at DATETIME DEFAULT GETDATE(),
  completed_at DATETIME NULL
);

IF OBJECT_ID('queue_jobs', 'U') IS NULL
CREATE TABLE queue_jobs (
  id INT IDENTITY(1,1) PRIMARY KEY,
  run_id VARCHAR(255) NOT NULL,
  workflow_id VARCHAR(255) NOT NULL,
  node_id VARCHAR(255) NOT NULL,
  status VARCHAR(50) NOT NULL,
  payload TEXT,
  attempts INT DEFAULT 0,
  max_attempts INT DEFAULT 3,
  created_at DATETIME DEFAULT GETDATE(),
  updated_at DATETIME DEFAULT GETDATE()
);

IF OBJECT_ID('deleted_runs_audit', 'U') IS NULL
CREATE TABLE deleted_runs_audit (
  id VARCHAR(255) PRIMARY KEY,
  original_run_id VARCHAR(255) NOT NULL,
  workflow_id VARCHAR(255) NOT NULL,
  workflow_name VARCHAR(255),
  project_name VARCHAR(255),
  original_status VARCHAR(50),
  trigger_data TEXT,
  step_count INT DEFAULT 0,
  original_started_at DATETIME NULL,
  original_completed_at DATETIME NULL,
  deleted_at DATETIME DEFAULT GETDATE(),
  deleted_reason TEXT
);

IF OBJECT_ID('processed_leads', 'U') IS NULL
CREATE TABLE processed_leads (
  id VARCHAR(255) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  city VARCHAR(255) NOT NULL,
  status VARCHAR(50) NOT NULL,
  processed_at DATETIME DEFAULT GETDATE()
);
`;
// ── Helpers ───────────────────────────────────────────────────────────────────
function buildInsertSql(table, row) {
    const cols = Object.keys(row);
    // Skip IDENTITY column for queue_jobs
    const filteredCols = table === 'queue_jobs' ? cols.filter(c => c !== 'id') : cols;
    const paramNames = filteredCols.map((_, i) => `@p${i + 1}`);
    const sql = `INSERT INTO ${table} (${filteredCols.join(', ')}) VALUES (${paramNames.join(', ')})`;
    const vals = filteredCols.map(c => row[c] ?? null);
    return { sql, vals };
}
async function runWithRetry(sql, config, fn) {
    const pool = await sql.connect(config);
    try {
        await fn(pool);
    }
    finally {
        await sql.close();
    }
}
// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
    if (!fs_1.default.existsSync(SQLITE_PATH)) {
        console.error(`SQLite file not found: ${SQLITE_PATH}`);
        process.exit(1);
    }
    console.log(`Source SQLite: ${SQLITE_PATH}`);
    console.log(`Target MSSQL:  ${mssqlConfig.server} / ${mssqlConfig.database}`);
    console.log('');
    // Open SQLite
    const sqlite = await (0, sqlite_1.open)({ filename: SQLITE_PATH, driver: sqlite3_1.default.Database });
    console.log('Connected to SQLite.');
    // Load mssql dynamically (avoids import-time issues if not installed)
    const sql = require('mssql');
    // Connect to MSSQL and create schema
    console.log('Connecting to SQL Server...');
    await sql.connect(mssqlConfig);
    console.log('Connected to SQL Server. Creating schema...');
    // Execute schema DDL one statement at a time
    const schemaSql = SCHEMA_SQL.split('\n\n').map(s => s.trim()).filter(s => s.length > 0);
    for (const stmt of schemaSql) {
        try {
            await new sql.Request().query(stmt);
        }
        catch (e) {
            console.warn(`  Schema warning: ${e.message}`);
        }
    }
    console.log('Schema ready.\n');
    // Migrate each table
    for (const table of TABLES) {
        let rows = [];
        try {
            rows = await sqlite.all(`SELECT * FROM ${table}`);
        }
        catch {
            console.log(`  [${table}] Table not found in SQLite, skipping.`);
            continue;
        }
        if (rows.length === 0) {
            console.log(`  [${table}] No rows, skipping.`);
            continue;
        }
        console.log(`  [${table}] Migrating ${rows.length} rows...`);
        let inserted = 0;
        let skipped = 0;
        for (const row of rows) {
            const { sql: insertSql, vals } = buildInsertSql(table, row);
            try {
                const req = new sql.Request();
                vals.forEach((v, i) => req.input(`p${i + 1}`, v));
                await req.query(insertSql);
                inserted++;
            }
            catch (e) {
                // Skip duplicate primary key errors
                if (e?.number === 2627 || e?.number === 2601 || /duplicate|PRIMARY KEY/i.test(e?.message || '')) {
                    skipped++;
                }
                else {
                    console.warn(`    Row error (${table}): ${e.message}`);
                    skipped++;
                }
            }
        }
        console.log(`  [${table}] Done — inserted: ${inserted}, skipped/duplicate: ${skipped}`);
    }
    await sql.close();
    await sqlite.close();
    console.log('\nMigration complete.');
}
main().catch(err => {
    console.error('Migration failed:', err);
    process.exit(1);
});
