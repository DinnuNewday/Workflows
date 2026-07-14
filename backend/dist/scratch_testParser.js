"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const sql = require('mssql');
const connectionString = "Server=Devopssql99;Initial Catalog=CRMDevInt;TrustServerCertificate=true;Persist Security Info=False;Integrated Security=true;MultipleActiveResultSets=True";
try {
    const parsed = sql.ConnectionPool.parseConnectionString(connectionString);
    console.log('Parsed config:', JSON.stringify(parsed, null, 2));
}
catch (e) {
    console.error('Error:', e.message);
}
