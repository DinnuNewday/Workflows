import { executeNode } from './executor/nodeExecutor';
import { triggerWorkflow } from './queue/queueWorker';
import { initDb, getDb } from './db';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Mock mssql connections inside require cache to see what parameters it receives
let mssqlConfigPassed: any = null;
const mockMssql = {
  connect: async (config: any) => {
    mssqlConfigPassed = config;
  },
  Request: class {
    input() {}
    async query() {
      return { recordset: [{ result: 'success' }] };
    }
  },
  close: async () => {}
};
require.cache[require.resolve('mssql')] = {
  id: require.resolve('mssql'),
  filename: require.resolve('mssql'),
  loaded: true,
  exports: mockMssql
} as any;

dotenv.config({ path: path.join(__dirname, '../.env') });

async function verifyAuthSystem() {
  console.log('===================================================');
  console.log('    VERIFYING USER AUTHENTICATION & SSO PROPAGATION ');
  console.log('===================================================');

  // 1. Initialize Database & Seed default users
  console.log('\nStep 1: Initializing Database...');
  await initDb();
  const db = getDb();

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
  const res = await executeNode(mssqlNode, context);
  if (res.status !== 'completed') {
    console.error('❌ Failed: Node execution failed with error:', res.errorMessage);
    process.exit(1);
  }

  console.log('Passed SQL Server configuration object:', JSON.stringify(mssqlConfigPassed, null, 2));
  if (
    mssqlConfigPassed &&
    mssqlConfigPassed.authentication &&
    mssqlConfigPassed.authentication.type === 'azure-active-directory-access-token' &&
    mssqlConfigPassed.authentication.options.token === userToken
  ) {
    console.log('✅ Success: NodeExecutor successfully inherited userSsoToken from variables context!');
  } else {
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
