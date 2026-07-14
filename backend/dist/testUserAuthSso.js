"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const nodeExecutor_1 = require("./executor/nodeExecutor");
const db_1 = require("./db");
const dotenv = __importStar(require("dotenv"));
const path = __importStar(require("path"));
// Mock mssql connections inside require cache to see what parameters it receives
let mssqlConfigPassed = null;
const mockMssql = {
    connect: async (config) => {
        mssqlConfigPassed = config;
    },
    Request: class {
        input() { }
        async query() {
            return { recordset: [{ result: 'success' }] };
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
dotenv.config({ path: path.join(__dirname, '../.env') });
async function verifyAuthSystem() {
    console.log('===================================================');
    console.log('    VERIFYING USER AUTHENTICATION & SSO PROPAGATION ');
    console.log('===================================================');
    // 1. Initialize Database & Seed default users
    console.log('\nStep 1: Initializing Database...');
    await (0, db_1.initDb)();
    const db = (0, db_1.getDb)();
    // Validate users table has records
    const users = await db.all('SELECT id, username, role, sso_token FROM users');
    console.log('Seeded users in DB:', JSON.stringify(users, null, 2));
    if (users.length !== 3) {
        console.error('❌ Failed: Expected 3 seeded user accounts.');
        process.exit(1);
    }
    console.log('✅ Users table populated and seeded correctly.');
    // 2. Validate SSO Token propagation to Database nodes
    console.log('\nStep 2: Testing SSO database execution inheritance...');
    const userToken = 'mock-sso-user-token-111'; // dev_user's sso_token
    const mssqlNode = {
        id: 'db_node',
        type: 'db_sp',
        data: {
            config: {
                dbType: 'mssql',
                connectionString: 'Server=your-server;Database=test_db;',
                query: 'SELECT * FROM users',
                authType: 'sso'
                // Notice we do NOT define an authSourceNodeId or static token here.
                // It must fallback to context.variables._userSsoToken!
            }
        }
    };
    const context = {
        nodes: {},
        variables: {
            _userSsoToken: userToken
        }
    };
    mssqlConfigPassed = null;
    const res = await (0, nodeExecutor_1.executeNode)(mssqlNode, context);
    if (res.status !== 'completed') {
        console.error('❌ Failed: Node execution failed with error:', res.errorMessage);
        process.exit(1);
    }
    console.log('Passed SQL Server configuration object:', JSON.stringify(mssqlConfigPassed, null, 2));
    if (mssqlConfigPassed &&
        mssqlConfigPassed.authentication &&
        mssqlConfigPassed.authentication.type === 'azure-active-directory-access-token' &&
        mssqlConfigPassed.authentication.options.token === userToken) {
        console.log('✅ Success: NodeExecutor successfully inherited userSsoToken from variables context!');
    }
    else {
        console.error('❌ Failed: mssql config did not receive userSsoToken correctly.');
        process.exit(1);
    }
    console.log('\n===================================================');
    console.log(' 🎉 ALL AUTH & SSO PROPAGATION TESTS PASSED!      ');
    console.log('===================================================');
    process.exit(0);
}
verifyAuthSystem().catch(err => {
    console.error('Test execution failed:', err);
    process.exit(1);
});
