"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const nodeExecutor_1 = require("./executor/nodeExecutor");
// Mock packages in require cache
let pgConfigPassed = null;
const mockPg = {
    Client: class {
        constructor(config) {
            pgConfigPassed = config;
        }
        async connect() { }
        async query() {
            return { rows: [{ result: 'success' }], rowCount: 1 };
        }
        async end() { }
    }
};
require.cache[require.resolve('pg')] = {
    id: require.resolve('pg'),
    filename: require.resolve('pg'),
    loaded: true,
    exports: mockPg
};
let mysqlConfigPassed = null;
const mockMysql = {
    createConnection: async (config) => {
        mysqlConfigPassed = config;
        return {
            execute: async () => [[{ result: 'success' }], []],
            end: async () => { }
        };
    }
};
require.cache[require.resolve('mysql2/promise')] = {
    id: require.resolve('mysql2/promise'),
    filename: require.resolve('mysql2/promise'),
    loaded: true,
    exports: mockMysql
};
let mssqlConfigPassed = null;
let mssqlQueryPassed = null;
const mockMssql = {
    connect: async (config) => {
        mssqlConfigPassed = config;
    },
    Request: class {
        input() { }
        async query(q) {
            mssqlQueryPassed = q;
            return { recordset: [{ result: 'success' }], rowsAffected: [1], output: {} };
        }
    },
    close: async () => { }
};
require.cache[require.resolve('mssql')] = {
    id: require.resolve('mssql'),
    filename: require.resolve('mssql'),
    loaded: true,
    exports: mockMssql
};
async function runSsoTests() {
    console.log('===================================================');
    console.log('      RUNNING DATABASE SSO ACTION INTEGRATION TESTS ');
    console.log('===================================================');
    const context = {
        nodes: {
            auth_step: {
                status: 'completed',
                output: {
                    data: {
                        token: 'mock-sso-access-token-xyz-123'
                    }
                }
            }
        }
    };
    // Test Case 1: PostgreSQL SSO Token Connection (Standard Connection Parameter String)
    console.log('\nTest Case 1: PostgreSQL SSO Connection (Space-separated parameters)');
    pgConfigPassed = null;
    const pgNode = {
        id: 'postgres_sso_node',
        type: 'db_sp',
        data: {
            config: {
                dbType: 'postgres',
                connectionString: 'host=postgres-db-server port=5432 dbname=customer_db user=admin_user',
                query: 'SELECT 1',
                authType: 'sso',
                authSourceNodeId: 'auth_step'
            }
        }
    };
    const pgRes = await (0, nodeExecutor_1.executeNode)(pgNode, context);
    if (pgRes.status !== 'completed') {
        console.error('❌ Test Case 1 Failed: Execution error:', pgRes.errorMessage);
        process.exit(1);
    }
    console.log('Passed config keys:', Object.keys(pgConfigPassed || {}));
    if (pgConfigPassed &&
        pgConfigPassed.host === 'postgres-db-server' &&
        pgConfigPassed.port === 5432 &&
        pgConfigPassed.database === 'customer_db' &&
        pgConfigPassed.user === 'admin_user' &&
        pgConfigPassed.password === 'mock-sso-access-token-xyz-123') {
        console.log('✅ Test Case 1 Passed! PostgreSQL successfully received parsed config and SSO token as password.');
    }
    else {
        console.error('❌ Test Case 1 Failed: config properties do not match expected parsed values.', pgConfigPassed);
        process.exit(1);
    }
    // Test Case 2: MySQL SSO Connection (URI String)
    console.log('\nTest Case 2: MySQL SSO Connection (URI format)');
    mysqlConfigPassed = null;
    const mysqlNode = {
        id: 'mysql_sso_node',
        type: 'db_sp',
        data: {
            config: {
                dbType: 'mysql',
                connectionString: 'mysql://db-admin:old-pass@mysql-cluster.net:3306/sales_db',
                query: 'SELECT 1',
                authType: 'sso',
                authSourceNodeId: 'auth_step'
            }
        }
    };
    const mysqlRes = await (0, nodeExecutor_1.executeNode)(mysqlNode, context);
    if (mysqlRes.status !== 'completed') {
        console.error('❌ Test Case 2 Failed: Execution error:', mysqlRes.errorMessage);
        process.exit(1);
    }
    console.log('Passed config keys:', Object.keys(mysqlConfigPassed || {}));
    if (mysqlConfigPassed &&
        mysqlConfigPassed.host === 'mysql-cluster.net' &&
        mysqlConfigPassed.port === 3306 &&
        mysqlConfigPassed.database === 'sales_db' &&
        mysqlConfigPassed.user === 'db-admin' &&
        mysqlConfigPassed.password === 'mock-sso-access-token-xyz-123' &&
        mysqlConfigPassed.enableCleartextPlugin === true) {
        console.log('✅ Test Case 2 Passed! MySQL successfully received parsed connection parameters, SSO token as password, and cleartext plugin enabled.');
    }
    else {
        console.error('❌ Test Case 2 Failed: config properties do not match expected parsed values.', mysqlConfigPassed);
        process.exit(1);
    }
    // Test Case 3: MS SQL Server SSO Connection (ADO.NET key-value String)
    console.log('\nTest Case 3: SQL Server SSO Connection (Semicolon separated parameters)');
    mssqlConfigPassed = null;
    const mssqlNode = {
        id: 'mssql_sso_node',
        type: 'db_sp',
        data: {
            config: {
                dbType: 'mssql',
                connectionString: 'Server=tcp:azure-sql-server.database.windows.net,1433;Database=enterprise_db;User ID=cloud_user;Encrypt=true;TrustServerCertificate=false',
                query: 'SELECT 1',
                authType: 'sso',
                authSourceNodeId: 'auth_step'
            }
        }
    };
    const mssqlRes = await (0, nodeExecutor_1.executeNode)(mssqlNode, context);
    if (mssqlRes.status !== 'completed') {
        console.error('❌ Test Case 3 Failed: Execution error:', mssqlRes.errorMessage);
        process.exit(1);
    }
    console.log('Passed SQL Server configuration object:', JSON.stringify(mssqlConfigPassed, null, 2));
    if (mssqlConfigPassed &&
        mssqlConfigPassed.server === 'azure-sql-server.database.windows.net' &&
        mssqlConfigPassed.port === 1433 &&
        mssqlConfigPassed.database === 'enterprise_db' &&
        mssqlConfigPassed.user === 'cloud_user' &&
        mssqlConfigPassed.authentication &&
        mssqlConfigPassed.authentication.type === 'azure-active-directory-access-token' &&
        mssqlConfigPassed.authentication.options.token === 'mock-sso-access-token-xyz-123' &&
        mssqlConfigPassed.options &&
        mssqlConfigPassed.options.encrypt === true &&
        mssqlConfigPassed.options.trustServerCertificate === false) {
        console.log('✅ Test Case 3 Passed! SQL Server successfully received parsed config and Azure AD SSO access token configuration.');
    }
    else {
        console.error('❌ Test Case 3 Failed: config properties do not match expected parsed values.', mssqlConfigPassed);
        process.exit(1);
    }
    // Test Case 4: Manual SSO Token Input
    console.log('\nTest Case 4: Manual SSO Token Input');
    pgConfigPassed = null;
    const pgManualNode = {
        id: 'postgres_manual_node',
        type: 'db_sp',
        data: {
            config: {
                dbType: 'postgres',
                connectionString: 'host=postgres-db-server port=5432 dbname=customer_db user=admin_user',
                query: 'SELECT 1',
                authType: 'sso',
                token: 'manual-token-value-abc'
            }
        }
    };
    const pgManualRes = await (0, nodeExecutor_1.executeNode)(pgManualNode, {});
    if (pgManualRes.status !== 'completed') {
        console.error('❌ Test Case 4 Failed: Execution error:', pgManualRes.errorMessage);
        process.exit(1);
    }
    if (pgConfigPassed && pgConfigPassed.password === 'manual-token-value-abc') {
        console.log('✅ Test Case 4 Passed! Manual token input successfully used as SSO token when no step is inherited.');
    }
    else {
        console.error('❌ Test Case 4 Failed: password field does not match the manual token.', pgConfigPassed);
        process.exit(1);
    }
    console.log('\n===================================================');
    console.log(' 🎉 ALL DATABASE SSO INTEGRATION TESTS PASSED!     ');
    console.log('===================================================');
    process.exit(0);
}
runSsoTests().catch(err => {
    console.error('Test execution failed:', err);
    process.exit(1);
});
