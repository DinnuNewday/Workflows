"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.executeNode = executeNode;
const axios_1 = __importDefault(require("axios"));
const https_1 = __importDefault(require("https"));
const vm_1 = __importDefault(require("vm"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const child_process_1 = require("child_process");
const interpolator_1 = require("./interpolator");
function parseMssqlConnectionString(connStr) {
    // Parse ADO.NET-style connection strings (e.g. "Server=...;Initial Catalog=...;Integrated Security=true;")
    const pairs = {};
    connStr.split(';').forEach(part => {
        const idx = part.indexOf('=');
        if (idx > 0) {
            const key = part.slice(0, idx).trim().toLowerCase();
            const value = part.slice(idx + 1).trim();
            pairs[key] = value;
        }
    });
    const server = pairs['server'] || pairs['data source'] || pairs['datasource'] || '';
    const database = pairs['initial catalog'] || pairs['database'] || '';
    const integratedSecurity = ['true', 'sspi', 'yes'].includes((pairs['integrated security'] || '').toLowerCase());
    const trustServerCertificate = ['true', 'yes'].includes((pairs['trustservercertificate'] || '').toLowerCase());
    const userName = pairs['user id'] || pairs['uid'] || pairs['user'] || '';
    const password = pairs['password'] || pairs['pwd'] || '';
    const domain = pairs['domain'] || '';
    const port = parseInt(pairs['port'] || '') || undefined;
    const encrypt = ['true', 'yes'].includes((pairs['encrypt'] || '').toLowerCase());
    const config = {
        server,
        database,
        port,
        options: {
            trustServerCertificate: trustServerCertificate || true,
            enableArithAbort: true,
            encrypt,
            multipleActiveResultSets: ['true', 'yes'].includes((pairs['multipleactiveresultsets'] || '').toLowerCase()),
        }
    };
    if (integratedSecurity) {
        // Windows Integrated Security via NTLM — requires domain credentials
        config.authentication = {
            type: 'ntlm',
            options: {
                domain: domain || process.env.USERDOMAIN || process.env.COMPUTERNAME || '',
                userName: userName || process.env.USERNAME || '',
                password: password || process.env.MSSQL_PASSWORD || '',
            }
        };
    }
    else if (userName) {
        config.authentication = {
            type: 'default',
            options: { userName, password }
        };
    }
    return config;
}
function normalizePemInput(value) {
    // Support PEM provided as JSON/env-style escaped text ("-----BEGIN...\\n...")
    // and normalize line endings for OpenSSL/Node consumption.
    const trimmed = value.trim();
    const unwrapped = (trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))
        ? trimmed.slice(1, -1)
        : trimmed;
    return unwrapped.replace(/\\n/g, '\n').replace(/\r\n/g, '\n');
}
function parseConnectionString(connStr, dbType) {
    const config = {};
    const trimmedConnStr = (connStr || '').trim();
    if (dbType === 'postgres' || dbType === 'postgresql' || dbType === 'mysql') {
        try {
            if (trimmedConnStr.startsWith('postgresql://') || trimmedConnStr.startsWith('postgres://') || trimmedConnStr.startsWith('mysql://')) {
                const parsed = new URL(trimmedConnStr);
                config.host = parsed.hostname;
                if (parsed.port) {
                    config.port = Number(parsed.port);
                }
                config.database = parsed.pathname.replace(/^\//, '');
                if (parsed.username) {
                    config.user = decodeURIComponent(parsed.username);
                }
                if (parsed.password) {
                    config.password = decodeURIComponent(parsed.password);
                }
                if (parsed.searchParams) {
                    if (parsed.searchParams.get('ssl') === 'true' || parsed.searchParams.get('sslmode') === 'require') {
                        config.ssl = { rejectUnauthorized: false };
                    }
                }
            }
            else {
                // Fallback for standard space-separated config parameters (Postgres connection parameter string)
                const pairs = trimmedConnStr.split(/\s+/);
                for (const pair of pairs) {
                    const eqIndex = pair.indexOf('=');
                    if (eqIndex !== -1) {
                        const key = pair.slice(0, eqIndex).trim().toLowerCase();
                        const val = pair.slice(eqIndex + 1).trim();
                        if (key === 'host')
                            config.host = val;
                        else if (key === 'port')
                            config.port = Number(val);
                        else if (key === 'dbname' || key === 'database')
                            config.database = val;
                        else if (key === 'user')
                            config.user = val;
                        else if (key === 'password')
                            config.password = val;
                    }
                }
            }
        }
        catch (e) {
            // ignore
        }
    }
    else if (dbType === 'mssql' || dbType === 'sqlserver') {
        try {
            if (trimmedConnStr.startsWith('mssql://') || trimmedConnStr.startsWith('sqlserver://')) {
                const parsed = new URL(trimmedConnStr);
                config.server = parsed.hostname;
                if (parsed.port) {
                    config.port = Number(parsed.port);
                }
                config.database = parsed.pathname.replace(/^\//, '');
                if (parsed.username) {
                    config.user = decodeURIComponent(parsed.username);
                }
                if (parsed.password) {
                    config.password = decodeURIComponent(parsed.password);
                }
            }
            else {
                config.options = {};
                const parts = trimmedConnStr.split(';');
                for (const part of parts) {
                    const eqIndex = part.indexOf('=');
                    if (eqIndex === -1)
                        continue;
                    const key = part.slice(0, eqIndex).trim().toLowerCase();
                    const value = part.slice(eqIndex + 1).trim();
                    if (!value)
                        continue;
                    if (key === 'server' || key === 'data source' || key === 'datasource') {
                        let serverName = value;
                        if (serverName.startsWith('tcp:')) {
                            serverName = serverName.slice(4);
                        }
                        const commaIndex = serverName.indexOf(',');
                        if (commaIndex !== -1) {
                            config.server = serverName.slice(0, commaIndex).trim();
                            config.port = Number(serverName.slice(commaIndex + 1).trim());
                        }
                        else {
                            config.server = serverName;
                        }
                    }
                    else if (key === 'database' || key === 'initial catalog') {
                        config.database = value;
                    }
                    else if (key === 'user id' || key === 'user') {
                        config.user = value;
                    }
                    else if (key === 'password' || key === 'pwd') {
                        config.password = value;
                    }
                    else if (key === 'encrypt') {
                        config.options.encrypt = value.toLowerCase() === 'true';
                    }
                    else if (key === 'trustservercertificate') {
                        config.options.trustServerCertificate = value.toLowerCase() === 'true';
                    }
                }
            }
        }
        catch (e) {
            // ignore
        }
    }
    return config;
}
async function executeNode(node, context) {
    const nodeType = node.data?.type || node.type;
    const logs = [];
    logs.push(`Starting execution of node [${node.name || node.id}] of type [${nodeType}]`);
    try {
        const config = (0, interpolator_1.interpolateObject)(node.data?.config || {}, context);
        logs.push(`Interpolated configuration successfully.`);
        switch (nodeType) {
            case 'api':
            case 'auth': {
                const { url, method, headers, body, authType, username, password, token } = config;
                if (!url) {
                    throw new Error('URL is required for API nodes');
                }
                const requestHeaders = {};
                if (headers) {
                    if (typeof headers === 'string') {
                        try {
                            Object.assign(requestHeaders, JSON.parse(headers));
                        }
                        catch {
                            throw new Error('Headers must be a valid JSON string');
                        }
                    }
                    else if (typeof headers === 'object') {
                        Object.assign(requestHeaders, headers);
                    }
                }
                // Apply Authentication configurations
                const authSourceNodeId = config.authSourceNodeId;
                if (authSourceNodeId) {
                    logs.push(`Configured to automatically inherit bearer token from auth step [${authSourceNodeId}]`);
                    const authStep = context.nodes[authSourceNodeId];
                    if (authStep && authStep.status === 'completed') {
                        const tokenVal = findTokenInPayload(authStep.output);
                        if (tokenVal) {
                            requestHeaders['Authorization'] = `Bearer ${tokenVal}`;
                            logs.push(`Successfully extracted bearer token from step [${authSourceNodeId}]. Added Authorization header.`);
                        }
                        else {
                            logs.push(`Warning: Auth source step [${authSourceNodeId}] completed but no token was found in its output payload.`);
                        }
                    }
                    else {
                        logs.push(`Warning: Auth source step [${authSourceNodeId}] was not completed. Cannot inherit token.`);
                    }
                }
                else if (authType === 'bearer' && token) {
                    requestHeaders['Authorization'] = `Bearer ${token}`;
                }
                else if (authType === 'basic' && username) {
                    const credentials = Buffer.from(`${username}:${password || ''}`).toString('base64');
                    requestHeaders['Authorization'] = `Basic ${credentials}`;
                }
                let requestBody = body;
                if (body && typeof body === 'string') {
                    try {
                        requestBody = JSON.parse(body);
                    }
                    catch {
                        // Keep as string if it's not valid JSON
                    }
                }
                logs.push(`Sending HTTP ${method || 'GET'} request to: ${url}`);
                const isHttps = String(url).toLowerCase().startsWith('https://');
                // Support enterprise/private certificates by allowing a custom CA cert per node.
                // This avoids global TLS bypasses and keeps trust scoped to this request.
                const tlsInsecure = config.tlsInsecure === true || String(config.tlsInsecure).toLowerCase() === 'true';
                const caCertRaw = typeof config.caCert === 'string' ? normalizePemInput(config.caCert) : '';
                const hasCustomCa = caCertRaw.length > 0;
                let httpsAgent;
                if (isHttps && (tlsInsecure || hasCustomCa)) {
                    httpsAgent = new https_1.default.Agent({
                        rejectUnauthorized: !tlsInsecure,
                        ca: hasCustomCa ? caCertRaw : undefined
                    });
                    if (tlsInsecure) {
                        logs.push('TLS verification disabled for this request (tlsInsecure=true).');
                    }
                    else if (hasCustomCa) {
                        logs.push('Using custom CA certificate for TLS verification.');
                    }
                }
                const response = await (0, axios_1.default)({
                    url,
                    method: method || 'GET',
                    headers: requestHeaders,
                    data: requestBody,
                    httpsAgent,
                    timeout: 10000, // 10 seconds timeout
                    validateStatus: () => true // Allow handling non-200 statuses downstream
                });
                logs.push(`Received response with status: ${response.status}`);
                return {
                    status: 'completed',
                    output: {
                        status: response.status,
                        headers: response.headers,
                        data: response.data
                    },
                    logs
                };
            }
            case 'db_sp': {
                const { dbType, connectionString, query, isStoredProcedure, params, authType, authSourceNodeId, token } = config;
                if (!dbType || !connectionString || !query) {
                    throw new Error('dbType, connectionString, and query are required for Database nodes');
                }
                let ssoToken = null;
                if (authType === 'sso') {
                    if (authSourceNodeId) {
                        logs.push(`Configured to inherit SSO token from step [${authSourceNodeId}]`);
                        const authStep = context.nodes[authSourceNodeId];
                        if (authStep && authStep.status === 'completed') {
                            const tokenVal = findTokenInPayload(authStep.output);
                            if (tokenVal) {
                                ssoToken = tokenVal;
                                logs.push(`Successfully extracted SSO token from step [${authSourceNodeId}].`);
                            }
                            else {
                                logs.push(`Warning: SSO source step [${authSourceNodeId}] completed but no token was found in its output payload.`);
                            }
                        }
                        else {
                            logs.push(`Warning: SSO source step [${authSourceNodeId}] was not completed. Cannot inherit token.`);
                        }
                    }
                    else if (token) {
                        ssoToken = token;
                        logs.push(`Using custom/interpolated SSO token.`);
                    }
                    else if (context.variables?._userSsoToken) {
                        ssoToken = context.variables._userSsoToken;
                        logs.push(`Inheriting Active Directory SSO token from executing user context.`);
                    }
                }
                logs.push(`Connecting to ${dbType} database...`);
                if (dbType === 'postgres') {
                    const { Client } = require('pg');
                    let client;
                    if (ssoToken) {
                        const parsedConfig = parseConnectionString(connectionString, 'postgres');
                        if (parsedConfig.host) {
                            logs.push(`Connecting to Postgres on host: ${parsedConfig.host} using SSO token.`);
                            client = new Client({
                                ...parsedConfig,
                                password: ssoToken
                            });
                        }
                        else {
                            logs.push(`Connecting to Postgres with connection string overriding password with SSO token.`);
                            client = new Client({
                                connectionString,
                                password: ssoToken
                            });
                        }
                    }
                    else {
                        client = new Client({ connectionString });
                    }
                    await client.connect();
                    logs.push(`Connected to Postgres. Executing query: ${query}`);
                    let sqlParams = [];
                    if (params) {
                        sqlParams = Array.isArray(params) ? params : [params];
                    }
                    const res = await client.query(query, sqlParams);
                    await client.end();
                    logs.push(`Query completed. Rows fetched: ${res.rowCount}`);
                    return {
                        status: 'completed',
                        output: {
                            rows: res.rows,
                            rowCount: res.rowCount
                        },
                        logs
                    };
                }
                else if (dbType === 'mysql') {
                    const mysql = require('mysql2/promise');
                    let connection;
                    if (ssoToken) {
                        const parsedConfig = parseConnectionString(connectionString, 'mysql');
                        if (parsedConfig.host) {
                            logs.push(`Connecting to MySQL on host: ${parsedConfig.host} using SSO token password.`);
                            connection = await mysql.createConnection({
                                ...parsedConfig,
                                password: ssoToken,
                                enableCleartextPlugin: true
                            });
                        }
                        else {
                            connection = await mysql.createConnection({
                                uri: connectionString,
                                password: ssoToken,
                                enableCleartextPlugin: true
                            });
                        }
                    }
                    else {
                        connection = await mysql.createConnection(connectionString);
                    }
                    logs.push(`Connected to MySQL. Executing query: ${query}`);
                    let sqlParams = [];
                    if (params) {
                        sqlParams = Array.isArray(params) ? params : [params];
                    }
                    const [rows, fields] = await connection.execute(query, sqlParams);
                    await connection.end();
                    let rowCount = 0;
                    if (Array.isArray(rows))
                        rowCount = rows.length;
                    else if (rows && rows.affectedRows !== undefined)
                        rowCount = rows.affectedRows;
                    logs.push(`Query completed. Rows affected/fetched: ${rowCount}`);
                    return {
                        status: 'completed',
                        output: {
                            rows,
                            rowCount
                        },
                        logs
                    };
                }
                else if (dbType === 'mssql') {
                    const sql = require('mssql');
                    let pool;
                    if (ssoToken) {
                        const parsedConfig = parseConnectionString(connectionString, 'mssql');
                        const mssqlConfig = {
                            ...parsedConfig,
                            authentication: {
                                type: 'azure-active-directory-access-token',
                                options: {
                                    token: ssoToken
                                }
                            },
                            options: {
                                encrypt: parsedConfig.options?.encrypt ?? true,
                                trustServerCertificate: parsedConfig.options?.trustServerCertificate ?? true,
                                ...parsedConfig.options
                            }
                        };
                        logs.push(`Connecting to SQL Server on server: ${mssqlConfig.server} using SSO/Azure AD Access Token.`);
                        pool = new sql.ConnectionPool(mssqlConfig);
                        await pool.connect();
                    }
                    else {
                        const mssqlConfig = sql.ConnectionPool.parseConnectionString(connectionString);
                        pool = new sql.ConnectionPool(mssqlConfig);
                        await pool.connect();
                    }
                    logs.push(`Connected to SQL Server. Executing ${isStoredProcedure ? 'Stored Procedure' : 'Query'}: ${query}`);
                    const request = pool.request();
                    // Add parameters if specified
                    if (params && typeof params === 'object') {
                        for (const key of Object.keys(params)) {
                            request.input(key, params[key]);
                        }
                    }
                    let result;
                    if (isStoredProcedure) {
                        result = await request.execute(query);
                    }
                    else {
                        result = await request.query(query);
                    }
                    await pool.close();
                    logs.push(`SQL Server execution completed. Rows affected: ${result.rowsAffected[0] || 0}`);
                    return {
                        status: 'completed',
                        output: {
                            rows: result.recordset,
                            rowCount: result.recordset ? result.recordset.length : 0,
                            outputs: result.output
                        },
                        logs
                    };
                }
                else if (dbType === 'sqlite') {
                    const sqlite3 = require('sqlite3');
                    const { open } = require('sqlite');
                    const db = await open({
                        filename: connectionString,
                        driver: sqlite3.Database
                    });
                    await db.run('PRAGMA busy_timeout = 10000;');
                    logs.push(`Connected to SQLite file: ${connectionString}. Executing query: ${query}`);
                    let sqlParams = [];
                    if (params) {
                        sqlParams = Array.isArray(params) ? params : [params];
                    }
                    // SQLite distinction between run (INSERT/UPDATE) and all (SELECT)
                    let rows;
                    let rowCount = 0;
                    if (query.trim().toLowerCase().startsWith('select')) {
                        rows = await db.all(query, sqlParams);
                        rowCount = rows.length;
                    }
                    else {
                        const res = await db.run(query, sqlParams);
                        rows = { lastID: res.lastID, changes: res.changes };
                        rowCount = res.changes || 0;
                    }
                    await db.close();
                    logs.push(`SQLite execution completed. Rows affected/fetched: ${rowCount}`);
                    return {
                        status: 'completed',
                        output: {
                            rows,
                            rowCount
                        },
                        logs
                    };
                }
                else {
                    throw new Error(`Unsupported database type: ${dbType}`);
                }
            }
            case 'condition': {
                const { expression } = config;
                if (!expression) {
                    throw new Error('Expression is required for condition nodes');
                }
                logs.push(`Evaluating condition expression: ${expression}`);
                const sandbox = {
                    ...context,
                    item: context.loopItem,
                    index: context.index !== undefined ? context.index : context.loopIndex,
                    trigger: context.trigger,
                    require, process, Buffer, Math, JSON, Date,
                    __result: undefined,
                };
                vm_1.default.createContext(sandbox);
                const script = new vm_1.default.Script(`__result = !!(${expression});`);
                script.runInContext(sandbox, { timeout: 5000 });
                const result = sandbox.__result;
                logs.push(`Condition evaluated to: ${result}`);
                return {
                    status: 'completed',
                    output: { result },
                    logs
                };
            }
            case 'loop': {
                const { arrayExpression } = config;
                if (!arrayExpression) {
                    throw new Error('arrayExpression is required for loop nodes');
                }
                logs.push(`Evaluating array expression for Loop: ${arrayExpression}`);
                // We check the loop status in the context.
                // We will pass loop metadata in context._loops[node.id]
                const loopState = context._loops?.[node.id] || { index: 0, array: null, outputs: [], loopNodeId: node.id };
                if (loopState.array === null) {
                    // First time executing the loop node — resolve the array expression
                    const arraySandbox = { ...context, require, process, Buffer, Math, JSON, Date, __result: undefined };
                    vm_1.default.createContext(arraySandbox);
                    const arrayScript = new vm_1.default.Script(`__result = (${arrayExpression});`);
                    arrayScript.runInContext(arraySandbox, { timeout: 5000 });
                    const evaluated = arraySandbox.__result;
                    if (!Array.isArray(evaluated)) {
                        throw new Error(`Expression [${arrayExpression}] did not resolve to an array. Resolved value: ${JSON.stringify(evaluated)}`);
                    }
                    loopState.array = evaluated;
                    loopState.index = 0;
                    loopState.outputs = [];
                    loopState.loopNodeId = node.id;
                    logs.push(`Loop initialized with array of size: ${evaluated.length}`);
                }
                else {
                    // Subsequent iterations
                    // Increment index
                    loopState.index += 1;
                    logs.push(`Loop iteration progressed. Index: ${loopState.index}/${loopState.array.length}`);
                }
                const isFinished = loopState.index >= loopState.array.length;
                if (!isFinished) {
                    const currentItem = loopState.array[loopState.index];
                    logs.push(`Loop item at index ${loopState.index} is active.`);
                    return {
                        status: 'completed',
                        output: {
                            active: true,
                            item: currentItem,
                            index: loopState.index,
                            total: loopState.array.length,
                            _loopState: loopState
                        },
                        logs
                    };
                }
                else {
                    logs.push(`Loop completed all ${loopState.array.length} iterations.`);
                    return {
                        status: 'completed',
                        output: {
                            active: false,
                            results: loopState.outputs,
                            _loopState: loopState
                        },
                        logs
                    };
                }
            }
            case 'script': {
                const { code, language } = config;
                const codeBody = code || '';
                const lang = language || 'javascript';
                const evalFuncContext = {
                    ...context,
                    item: context.loopItem,
                    index: context.index !== undefined ? context.index : context.loopIndex,
                    trigger: context.trigger
                };
                if (lang === 'csharp') {
                    // ─── C# Script Execution via .NET CLI ───────────────────────────────
                    logs.push('Preparing C# execution environment...');
                    const cacheRoot = path_1.default.resolve(__dirname, '..', '..', '..', 'data', 'csharp_cache');
                    fs_1.default.mkdirSync(cacheRoot, { recursive: true });
                    // Stable cache key: hash of the script source code
                    const crypto = require('crypto');
                    const scriptHash = crypto.createHash('sha256').update(codeBody || '').digest('hex').slice(0, 16);
                    const cacheDir = path_1.default.join(cacheRoot, scriptHash);
                    const cachedDll = path_1.default.join(cacheDir, 'bin', 'Release', 'net8.0', 'Script.dll');
                    const contextEnv = { ...process.env, WORKFLOW_CONTEXT: JSON.stringify(evalFuncContext) };
                    // ── Fast path: run from cached DLL (only .NET runtime needed) ─────────
                    if (fs_1.default.existsSync(cachedDll)) {
                        logs.push('Using cached C# executable DLL.');
                        const runResult = (0, child_process_1.spawnSync)('dotnet', [cachedDll], {
                            timeout: 60_000,
                            encoding: 'utf8',
                            env: contextEnv,
                        });
                        const stdout = (runResult.stdout || '').trim();
                        const stderr = (runResult.stderr || '').trim();
                        if (runResult.status !== 0) {
                            throw new Error(`C# script exited with code ${runResult.status}${stderr ? `:\n${stderr}` : ''}`);
                        }
                        if (stderr)
                            logs.push(`[csharp:stderr] ${stderr}`);
                        logs.push(`C# execution completed.`);
                        let output = stdout;
                        try {
                            output = JSON.parse(stdout);
                        }
                        catch { }
                        return { status: 'completed', output, logs };
                    }
                    // ── Slow path: compile (requires .NET SDK), then cache ───────────────
                    const sdkCheck = (0, child_process_1.spawnSync)('dotnet', ['--version'], { encoding: 'utf8', timeout: 10_000 });
                    if (sdkCheck.status !== 0 || sdkCheck.error) {
                        throw new Error('C# script execution requires the .NET SDK which was not found on this server. ' +
                            'Install from https://dotnet.microsoft.com/download and restart the server.');
                    }
                    logs.push(`Compiling C# script (SDK ${(sdkCheck.stdout || '').trim()})...`);
                    fs_1.default.mkdirSync(cacheDir, { recursive: true });
                    try {
                        // Write Program.cs
                        const programCs = `using System;
using System.IO;
using System.Text.Json;

class Program {
    static void Main(string[] args) {
        var contextJson = System.Environment.GetEnvironmentVariable("WORKFLOW_CONTEXT") ?? "{}";
        dynamic context = JsonSerializer.Deserialize<JsonElement>(contextJson);
        ${codeBody}
    }
}`;
                        fs_1.default.writeFileSync(path_1.default.join(cacheDir, 'Program.cs'), programCs, 'utf8');
                        fs_1.default.writeFileSync(path_1.default.join(cacheDir, 'Script.csproj'), `<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>Exe</OutputType>
    <TargetFramework>net8.0</TargetFramework>
    <Nullable>enable</Nullable>
    <ImplicitUsings>enable</ImplicitUsings>
  </PropertyGroup>
</Project>`, 'utf8');
                        const buildResult = (0, child_process_1.spawnSync)('dotnet', ['build', '-c', 'Release', '--nologo', '-v', 'q'], {
                            cwd: cacheDir,
                            timeout: 60_000,
                            encoding: 'utf8',
                        });
                        if (buildResult.status !== 0) {
                            // Remove partial cache on failure so next run retries compilation
                            try {
                                fs_1.default.rmSync(cacheDir, { recursive: true, force: true });
                            }
                            catch { }
                            const buildError = (buildResult.stderr || buildResult.stdout || '').trim();
                            throw new Error(`C# build failed:\n${buildError}`);
                        }
                        logs.push('Build succeeded. Running script...');
                        const runResult = (0, child_process_1.spawnSync)('dotnet', [cachedDll], {
                            timeout: 60_000,
                            encoding: 'utf8',
                            env: contextEnv,
                        });
                        const stdout = (runResult.stdout || '').trim();
                        const stderr = (runResult.stderr || '').trim();
                        if (runResult.status !== 0) {
                            throw new Error(`C# script exited with code ${runResult.status}${stderr ? `:\n${stderr}` : ''}`);
                        }
                        if (stderr)
                            logs.push(`[csharp:stderr] ${stderr}`);
                        logs.push('C# execution completed.');
                        let output = stdout;
                        try {
                            output = JSON.parse(stdout);
                        }
                        catch { }
                        return { status: 'completed', output, logs };
                    }
                    catch (err) {
                        throw err;
                    }
                }
                else {
                    logs.push(`Executing JavaScript script...`);
                    // Run with full Node.js access — inject require, process, Buffer, etc.
                    // Use vm.Script so the script still runs in a controlled context but with
                    // access to all built-in Node modules the workflow might need.
                    const sandbox = {
                        ...evalFuncContext,
                        __output: undefined,
                        // Node.js globals
                        require: require,
                        process: process,
                        Buffer: Buffer,
                        __dirname: __dirname,
                        __filename: __filename,
                        setTimeout,
                        clearTimeout,
                        setInterval,
                        clearInterval,
                        Promise,
                        JSON,
                        Math,
                        Date,
                        console: {
                            log: (...args) => logs.push('[script] ' + args.map(String).join(' ')),
                            warn: (...args) => logs.push('[script:warn] ' + args.map(String).join(' ')),
                            error: (...args) => logs.push('[script:error] ' + args.map(String).join(' ')),
                            info: (...args) => logs.push('[script:info] ' + args.map(String).join(' ')),
                        },
                    };
                    vm_1.default.createContext(sandbox);
                    // Wrap the user code so its return value lands on __output
                    const wrappedCode = `__output = (async function() { ${codeBody} })();`;
                    const script = new vm_1.default.Script(wrappedCode);
                    script.runInContext(sandbox, { timeout: 30000 });
                    // Await the promise if the user returned async code
                    if (sandbox.__output && typeof sandbox.__output.then === 'function') {
                        sandbox.__output = await sandbox.__output;
                    }
                    logs.push(`JavaScript execution completed.`);
                    return {
                        status: 'completed',
                        output: sandbox.__output,
                        logs
                    };
                }
            }
            case 'wait': {
                const { expression, minWaitSeconds, maxWaitSeconds } = config;
                // Default bounds
                const minVal = minWaitSeconds !== undefined ? Number(minWaitSeconds) : 1;
                const maxVal = maxWaitSeconds !== undefined ? Number(maxWaitSeconds) : 300;
                logs.push(`Evaluating wait duration expression: ${expression}`);
                let waitTime = 10; // default fallback
                if (expression !== undefined && expression !== null) {
                    const parsed = parseFloat(expression);
                    if (!isNaN(parsed)) {
                        waitTime = parsed;
                    }
                    else {
                        const trimmed = String(expression).trim();
                        const parsedTrimmed = parseFloat(trimmed);
                        if (!isNaN(parsedTrimmed)) {
                            waitTime = parsedTrimmed;
                        }
                        else {
                            logs.push(`Warning: Wait expression "${expression}" could not be parsed to a number. Defaulting to 10 seconds.`);
                        }
                    }
                }
                // Apply boundaries
                if (waitTime < minVal) {
                    logs.push(`Wait time ${waitTime}s is below minimum bound. Adjusting to ${minVal}s.`);
                    waitTime = minVal;
                }
                if (waitTime > maxVal) {
                    logs.push(`Wait time ${waitTime}s is above maximum bound. Adjusting to ${maxVal}s.`);
                    waitTime = maxVal;
                }
                logs.push(`Waiting for ${waitTime} seconds...`);
                await new Promise((resolve) => setTimeout(resolve, waitTime * 1000));
                logs.push(`Wait delay finished.`);
                return {
                    status: 'completed',
                    output: {
                        waitTimeSeconds: waitTime
                    },
                    logs
                };
            }
            default:
                throw new Error(`Unknown node type: ${node.type}`);
        }
    }
    catch (error) {
        if (error?.code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' || error?.message?.includes('unable to verify the first certificate')) {
            logs.push('TLS certificate validation failed. Configure caCert with the server/intermediate CA certificate or use tlsInsecure only for non-production debugging.');
        }
        logs.push(`Execution failed: ${error.message}`);
        return {
            status: 'failed',
            output: null,
            logs,
            errorMessage: error.message
        };
    }
}
/**
 * Recursively inspects a JSON object looking for access tokens or JWT values
 */
function findTokenInPayload(obj) {
    if (!obj || typeof obj !== 'object')
        return null;
    // Direct check common keys
    const commonKeys = ['token', 'accessToken', 'access_token', 'jwtToken', 'jwt_token', 'idToken', 'id_token'];
    for (const key of commonKeys) {
        if (obj[key] && typeof obj[key] === 'string') {
            return obj[key];
        }
    }
    // Recursively search nested objects
    for (const key of Object.keys(obj)) {
        if (typeof obj[key] === 'object') {
            const nested = findTokenInPayload(obj[key]);
            if (nested)
                return nested;
        }
    }
    return null;
}
