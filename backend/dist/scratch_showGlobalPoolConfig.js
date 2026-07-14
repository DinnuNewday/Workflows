"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const sql = require('mssql');
const connectionString = "Server=Devopssql99;Initial Catalog=CRMDevInt;TrustServerCertificate=true;Persist Security Info=False;Integrated Security=true;MultipleActiveResultSets=True";
async function main() {
    console.log('Connecting...');
    const pool = await sql.connect(connectionString);
    console.log('Pool config:', JSON.stringify(pool.config, null, 2));
    await sql.close();
}
main().catch(console.error);
