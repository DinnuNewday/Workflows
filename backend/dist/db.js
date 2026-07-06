"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.initDb = initDb;
exports.getDb = getDb;
const sqlite3_1 = __importDefault(require("sqlite3"));
const sqlite_1 = require("sqlite");
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
let activeDb = null;
// Helper to translate SQLite '?' placeholders to Postgres '$1, $2' or MSSQL '@p1, @p2'
function translatePlaceholders(sql, type) {
    if (type === 'sqlite')
        return sql;
    if (type === 'postgres') {
        let index = 1;
        return sql.replace(/\?/g, () => `$${index++}`);
    }
    if (type === 'mssql') {
        let index = 1;
        return sql.replace(/\?/g, () => `@p${index++}`);
    }
    return sql;
}
// Wrapper for SQLite
class SqliteDbWrapper {
    db;
    constructor(db) {
        this.db = db;
    }
    async all(sql, params = []) {
        return this.db.all(sql, params);
    }
    async get(sql, params = []) {
        return this.db.get(sql, params);
    }
    async run(sql, params = []) {
        const res = await this.db.run(sql, params);
        return { lastID: res.lastID, changes: res.changes };
    }
    async exec(sql) {
        await this.db.exec(sql);
    }
}
// Wrapper for PostgreSQL (loaded dynamically)
class PostgresDbWrapper {
    pool;
    constructor() {
        const { Pool } = require('pg');
        const config = process.env.DB_CONNECTION_STRING
            ? { connectionString: process.env.DB_CONNECTION_STRING }
            : {
                host: process.env.DB_HOST || 'localhost',
                port: Number(process.env.DB_PORT) || 5432,
                user: process.env.DB_USER || 'postgres',
                password: process.env.DB_PASSWORD || 'postgres',
                database: process.env.DB_DATABASE || 'workflow',
            };
        this.pool = new Pool(config);
    }
    async all(sql, params = []) {
        const translated = translatePlaceholders(sql, 'postgres');
        const res = await this.pool.query(translated, params);
        return res.rows;
    }
    async get(sql, params = []) {
        const translated = translatePlaceholders(sql, 'postgres');
        const res = await this.pool.query(translated, params);
        return res.rows[0] || null;
    }
    async run(sql, params = []) {
        const translated = translatePlaceholders(sql, 'postgres');
        const res = await this.pool.query(translated, params);
        return {
            lastID: res.rows[0]?.id || null,
            changes: res.rowCount ?? 0
        };
    }
    async exec(sql) {
        // Split script by semicolons and run as queries
        const queries = sql
            .split(';')
            .map(q => q.trim())
            .filter(q => q.length > 0);
        for (const q of queries) {
            await this.pool.query(q);
        }
    }
}
// Wrapper for MS-SQL (loaded dynamically)
class MssqlDbWrapper {
    sql;
    config;
    constructor() {
        this.sql = require('mssql');
        if (process.env.DB_CONNECTION_STRING) {
            // Parse ADO.NET-style connection string into mssql config object
            this.config = parseMssqlEnvConnectionString(process.env.DB_CONNECTION_STRING);
        }
        else {
            const password = process.env.DB_PASSWORD ?? '';
            this.config = {
                server: process.env.DB_HOST || 'localhost',
                port: Number(process.env.DB_PORT) || 1433,
                database: process.env.DB_DATABASE || 'workflow',
                authentication: {
                    type: 'default',
                    options: {
                        userName: process.env.DB_USER || 'sa',
                        password
                    }
                },
                options: {
                    encrypt: false,
                    trustServerCertificate: true
                }
            };
        }
    }
    async execute(sqlQuery, params = []) {
        await this.sql.connect(this.config);
        const request = new this.sql.Request();
        // Bind sequential parameters as @p1, @p2, etc.
        params.forEach((val, index) => {
            request.input(`p${index + 1}`, val);
        });
        const translated = translatePlaceholders(sqlQuery, 'mssql');
        const res = await request.query(translated);
        await this.sql.close();
        return res;
    }
    async all(sql, params = []) {
        const res = await this.execute(sql, params);
        return res.recordset || [];
    }
    async get(sql, params = []) {
        const res = await this.execute(sql, params);
        return res.recordset?.[0] || null;
    }
    async run(sql, params = []) {
        const res = await this.execute(sql, params);
        return {
            lastID: null,
            changes: res.rowsAffected?.[0] ?? 0
        };
    }
    async exec(sql) {
        // Convert "CREATE TABLE IF NOT EXISTS tablename" to MSSQL-compatible form
        const mssqlSql = sql.replace(/CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+(\w+)\s*\(/gi, (_match, tableName) => `IF OBJECT_ID('${tableName}', 'U') IS NULL CREATE TABLE ${tableName} (`);
        // Split by semicolons and execute individually so failures don't abort the batch
        const statements = mssqlSql
            .split(';')
            .map(s => s.trim())
            .filter(s => s.length > 0);
        await this.sql.connect(this.config);
        for (const stmt of statements) {
            try {
                const req = new this.sql.Request();
                await req.query(stmt);
            }
            catch (e) {
                // Suppress "object already exists" errors from ALTER TABLE / CREATE TABLE
                if (e?.number === 2705 || // duplicate column name
                    e?.number === 2714 || // object already exists
                    e?.number === 4902 || // cannot find table (ALTER on missing table)
                    /already exists|There is already an object/i.test(e?.message || '')) {
                    continue;
                }
                await this.sql.close();
                throw e;
            }
        }
        await this.sql.close();
    }
}
// Parse ADO.NET connection string into an mssql config object
function parseMssqlEnvConnectionString(connStr) {
    const pairs = {};
    connStr.split(';').forEach(part => {
        const idx = part.indexOf('=');
        if (idx > 0) {
            pairs[part.slice(0, idx).trim().toLowerCase()] = part.slice(idx + 1).trim();
        }
    });
    const server = pairs['server'] || pairs['data source'] || 'localhost';
    const database = pairs['initial catalog'] || pairs['database'] || 'workflow';
    const userName = pairs['user id'] || pairs['uid'] || pairs['user'] || '';
    const password = pairs['password'] || pairs['pwd'] || '';
    const integratedSecurity = ['true', 'sspi'].includes((pairs['integrated security'] || '').toLowerCase());
    const trustServerCertificate = ['true', 'yes'].includes((pairs['trustservercertificate'] || '').toLowerCase());
    const port = parseInt(pairs['port'] || '') || undefined;
    const config = {
        server,
        database,
        port,
        options: { trustServerCertificate: trustServerCertificate || true, encrypt: false }
    };
    if (integratedSecurity) {
        config.authentication = {
            type: 'ntlm',
            options: {
                domain: pairs['domain'] || process.env.USERDOMAIN || '',
                userName: userName || process.env.USERNAME || '',
                password: password || process.env.MSSQL_PASSWORD || ''
            }
        };
    }
    else {
        config.authentication = { type: 'default', options: { userName, password } };
    }
    return config;
}
async function initDb() {
    if (activeDb)
        return activeDb;
    const dbType = (process.env.DB_TYPE || 'sqlite').toLowerCase();
    if (dbType === 'postgres' || dbType === 'postgresql') {
        activeDb = new PostgresDbWrapper();
    }
    else if (dbType === 'mssql' || dbType === 'sqlserver') {
        activeDb = new MssqlDbWrapper();
    }
    else {
        // Default SQLite
        const dataDir = path_1.default.join(__dirname, '..', 'data');
        const dbPath = process.env.DB_PATH
            ? path_1.default.resolve(process.env.DB_PATH)
            : path_1.default.join(dataDir, 'workflows.db');
        const parentDir = path_1.default.dirname(dbPath);
        if (!fs_1.default.existsSync(parentDir)) {
            fs_1.default.mkdirSync(parentDir, { recursive: true });
        }
        const sqliteDb = await (0, sqlite_1.open)({
            filename: dbPath,
            driver: sqlite3_1.default.Database
        });
        // Enable foreign keys
        await sqliteDb.run('PRAGMA foreign_keys = ON;');
        activeDb = new SqliteDbWrapper(sqliteDb);
    }
    // SQLite: Ensure queue_jobs schema has autoincrement integer primary key
    if (dbType === 'sqlite') {
        try {
            const tableInfo = await activeDb.all("PRAGMA table_info(queue_jobs);");
            if (tableInfo && tableInfo.length > 0) {
                const idCol = tableInfo.find((c) => c.name === 'id');
                if (!idCol || idCol.type !== 'INTEGER') {
                    console.log('Dropping queue_jobs table with legacy/invalid ID schema.');
                    await activeDb.exec('DROP TABLE IF EXISTS queue_jobs;');
                }
            }
        }
        catch (e) {
            console.warn('Failed to verify queue_jobs schema on startup:', e.message);
        }
    }
    // Create tables using compatible syntax (Standard ANSI SQL)
    await activeDb.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id VARCHAR(255) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      description TEXT,
      expected_input TEXT,
      expected_output TEXT,
      active INT DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS workflows (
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
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS workflow_versions (
      id VARCHAR(255) PRIMARY KEY,
      workflow_id VARCHAR(255) NOT NULL,
      version INT NOT NULL,
      nodes TEXT NOT NULL,
      edges TEXT NOT NULL,
      trigger_config TEXT,
      version_note TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS workflow_runs (
      id VARCHAR(255) PRIMARY KEY,
      workflow_id VARCHAR(255) NOT NULL,
      status VARCHAR(50) NOT NULL,
      trigger_data TEXT,
      workflow_version INT DEFAULT 1,
      run_version INT DEFAULT 1,
      correlation_id VARCHAR(255),
      variables TEXT,
      started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      completed_at TIMESTAMP NULL
    );

    CREATE TABLE IF NOT EXISTS node_executions (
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
      started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      completed_at TIMESTAMP NULL
    );

    CREATE TABLE IF NOT EXISTS queue_jobs (
      id ${dbType === 'postgres' || dbType === 'postgresql' ? 'SERIAL' : dbType === 'sqlite' ? 'INTEGER' : 'INT IDENTITY(1,1)'} PRIMARY KEY,
      run_id VARCHAR(255) NOT NULL,
      workflow_id VARCHAR(255) NOT NULL,
      node_id VARCHAR(255) NOT NULL,
      status VARCHAR(50) NOT NULL,
      payload TEXT,
      attempts INT DEFAULT 0,
      max_attempts INT DEFAULT 3,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS deleted_runs_audit (
      id VARCHAR(255) PRIMARY KEY,
      original_run_id VARCHAR(255) NOT NULL,
      workflow_id VARCHAR(255) NOT NULL,
      workflow_name VARCHAR(255),
      project_name VARCHAR(255),
      original_status VARCHAR(50),
      trigger_data TEXT,
      step_count INT DEFAULT 0,
      original_started_at TIMESTAMP NULL,
      original_completed_at TIMESTAMP NULL,
      deleted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      deleted_reason TEXT
    );

    CREATE TABLE IF NOT EXISTS processed_leads (
      id VARCHAR(255) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL,
      city VARCHAR(255) NOT NULL,
      status VARCHAR(50) NOT NULL,
      processed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
    // Handle identity mapping on SQLite if needed since IDENTITY(1,1) works in MSSQL/Postgres but SQLite uses AUTOINCREMENT.
    // In SQLite, identity columns are handled natively. We execute table migrations as safe try-catch queries.
    // Dynamic migrations
    const runMigration = async (sql) => {
        try {
            await activeDb.exec(sql);
        }
        catch (e) {
            // Column already exists or table setup failed, ignore.
        }
    };
    // Add missing columns across drivers
    await runMigration('ALTER TABLE projects ADD COLUMN active INT DEFAULT 1;');
    await runMigration('ALTER TABLE projects ADD COLUMN expected_input TEXT;');
    await runMigration('ALTER TABLE projects ADD COLUMN expected_output TEXT;');
    await runMigration('ALTER TABLE projects ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;');
    await runMigration('ALTER TABLE workflows ADD COLUMN input_schema TEXT;');
    await runMigration('ALTER TABLE workflows ADD COLUMN result_schema TEXT;');
    await runMigration('ALTER TABLE workflows ADD COLUMN version INT DEFAULT 1;');
    await runMigration('ALTER TABLE workflows ADD COLUMN auth_token TEXT;');
    await runMigration('ALTER TABLE workflows ADD COLUMN alias VARCHAR(255);');
    await runMigration('ALTER TABLE workflows ADD COLUMN settings TEXT;');
    await runMigration('ALTER TABLE workflow_runs ADD COLUMN workflow_version INT DEFAULT 1;');
    await runMigration('ALTER TABLE workflow_runs ADD COLUMN run_version INT DEFAULT 1;');
    await runMigration('ALTER TABLE workflow_runs ADD COLUMN correlation_id VARCHAR(255);');
    await runMigration('ALTER TABLE workflow_runs ADD COLUMN variables TEXT;');
    // Seed default example if empty
    const projectCount = await activeDb.get('SELECT COUNT(*) as count FROM projects');
    const count = projectCount?.count ?? 0;
    if (count === 0) {
        const projId = 'leads-project';
        const sampleInput = JSON.stringify({
            leadSource: 'public_leads_api',
            minConfidence: 0.85,
            notificationEmail: 'alerts@floworchestra.org'
        }, null, 2);
        const sampleOutput = JSON.stringify({
            success: true,
            processedCount: 10,
            insertedCount: 2,
            skippedCount: 8
        }, null, 2);
        await activeDb.run('INSERT INTO projects (id, name, description, expected_input, expected_output, active) VALUES (?, ?, ?, ?, ?, ?)', [projId, 'Lead Processing Workspace', 'Automated public API lead generation, condition routing, loops, and database inserts.', sampleInput, sampleOutput, 1]);
        const flowId = 'leads-workflow';
        const nodes = [
            {
                id: 'fetch_leads',
                type: 'customNode',
                position: { x: 80, y: 150 },
                data: {
                    label: 'Fetch Raw Leads',
                    type: 'api',
                    config: {
                        url: 'https://jsonplaceholder.typicode.com/users',
                        method: 'GET',
                        authType: 'none'
                    }
                }
            },
            {
                id: 'process_loop',
                type: 'customNode',
                position: { x: 280, y: 150 },
                data: {
                    label: 'Process Leads Loop',
                    type: 'loop',
                    config: {
                        arrayExpression: 'nodes.fetch_leads.output.data'
                    }
                }
            },
            {
                id: 'verify_domain',
                type: 'customNode',
                position: { x: 480, y: 150 },
                data: {
                    label: 'Verify .org Email',
                    type: 'condition',
                    config: {
                        expression: "item.email.endsWith('.org')"
                    }
                }
            },
            {
                id: 'save_lead',
                type: 'customNode',
                position: { x: 700, y: 80 },
                data: {
                    label: 'Save Valid Lead',
                    type: 'db_sp',
                    config: {
                        dbType: 'mssql',
                        connectionString: `Server=${process.env.DB_HOST || 'localhost'};Initial Catalog=${process.env.DB_DATABASE || 'Workflow-Admin'};User Id=${process.env.DB_USER || 'WorkflowAdmin'};Password=${process.env.DB_PASSWORD || ''};TrustServerCertificate=true;`,
                        query: "IF NOT EXISTS (SELECT 1 FROM processed_leads WHERE id = 'lead-{{item.id}}') INSERT INTO processed_leads (id, name, email, city, status) VALUES ('lead-{{item.id}}', '{{item.name}}', '{{item.email}}', '{{item.address.city}}', 'verified')"
                    }
                }
            },
            {
                id: 'log_non_org',
                type: 'customNode',
                position: { x: 700, y: 220 },
                data: {
                    label: 'Log Other Leads',
                    type: 'db_sp',
                    config: {
                        dbType: 'mssql',
                        connectionString: `Server=${process.env.DB_HOST || 'localhost'};Initial Catalog=${process.env.DB_DATABASE || 'Workflow-Admin'};User Id=${process.env.DB_USER || 'WorkflowAdmin'};Password=${process.env.DB_PASSWORD || ''};TrustServerCertificate=true;`,
                        query: "IF NOT EXISTS (SELECT 1 FROM processed_leads WHERE id = 'lead-{{item.id}}') INSERT INTO processed_leads (id, name, email, city, status) VALUES ('lead-{{item.id}}', '{{item.name}}', '{{item.email}}', '{{item.address.city}}', 'other')"
                    }
                }
            }
        ];
        const edges = [
            {
                id: 'e1',
                source: 'fetch_leads',
                target: 'process_loop',
                animated: true,
                style: { stroke: 'var(--accent-light)', strokeWidth: 2 },
                markerEnd: { type: 'arrowclosed', color: 'var(--accent-light)' }
            },
            {
                id: 'e2',
                source: 'process_loop',
                sourceHandle: 'loopBody',
                target: 'verify_domain',
                animated: true,
                style: { stroke: 'var(--accent-light)', strokeWidth: 2 },
                markerEnd: { type: 'arrowclosed', color: 'var(--accent-light)' }
            },
            {
                id: 'e3',
                source: 'verify_domain',
                sourceHandle: 'true',
                target: 'save_lead',
                animated: true,
                style: { stroke: 'var(--success)', strokeWidth: 2 },
                label: 'TRUE',
                markerEnd: { type: 'arrowclosed', color: 'var(--success)' }
            },
            {
                id: 'e4',
                source: 'verify_domain',
                sourceHandle: 'false',
                target: 'log_non_org',
                animated: true,
                style: { stroke: 'var(--danger)', strokeWidth: 2 },
                label: 'FALSE',
                markerEnd: { type: 'arrowclosed', color: 'var(--danger)' }
            },
            {
                id: 'e5',
                source: 'save_lead',
                target: 'process_loop',
                animated: true,
                style: { stroke: 'var(--accent-light)', strokeWidth: 2 },
                markerEnd: { type: 'arrowclosed', color: 'var(--accent-light)' }
            },
            {
                id: 'e6',
                source: 'log_non_org',
                target: 'process_loop',
                animated: true,
                style: { stroke: 'var(--accent-light)', strokeWidth: 2 },
                markerEnd: { type: 'arrowclosed', color: 'var(--accent-light)' }
            }
        ];
        const wfInputSchema = JSON.stringify({
            leadSource: { type: 'string', description: 'Source tag for this run', example: 'public_api' },
            minConfidence: { type: 'number', description: 'Minimum confidence score to include a lead (0-1)', example: 0.85 },
            notificationEmail: { type: 'string', description: 'Email to notify when run finishes', example: 'ops@company.com' }
        }, null, 2);
        const wfResultSchema = JSON.stringify({
            success: { type: 'boolean', description: 'True if the run completed without fatal errors' },
            processedCount: { type: 'number', description: 'Total number of leads evaluated' },
            insertedCount: { type: 'number', description: 'Number of leads saved to DB' },
            skippedCount: { type: 'number', description: 'Leads that did not meet the min confidence threshold' },
            correlationId: { type: 'string', description: 'Unique run identifier for status polling' }
        }, null, 2);
        await activeDb.run(`INSERT INTO workflows (id, project_id, name, description, trigger_type, trigger_config, nodes, edges, active, input_schema, result_schema) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
            flowId,
            projId,
            'Public Leads Aggregator',
            'Fetch user accounts from jsonplaceholder, loop over each lead, check if their email is in the .org domain, and save valid leads to the SQLite database.',
            'manual',
            JSON.stringify({}),
            JSON.stringify(nodes),
            JSON.stringify(edges),
            0,
            wfInputSchema,
            wfResultSchema
        ]);
        console.log('Seeded default leads processing project and workflow into database.');
    }
    console.log(`Database initialized successfully. Type: ${dbType}`);
    return activeDb;
}
function getDb() {
    if (!activeDb) {
        throw new Error('Database not initialized. Call initDb() first.');
    }
    return activeDb;
}
