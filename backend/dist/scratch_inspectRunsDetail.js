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
const db_1 = require("./db");
const dotenv = __importStar(require("dotenv"));
const path = __importStar(require("path"));
dotenv.config({ path: path.join(__dirname, '../.env') });
async function main() {
    await (0, db_1.initDb)();
    const db = (0, db_1.getDb)();
    const runIds = ['1d05847b-fdbf-43c2-ab12-c7e2461468aa', '341a8c3e-0eed-44de-b391-7f6a886d7ccb', 'e4dcc2fb-a480-4d40-a841-c3ae6a4505a5'];
    for (const id of runIds) {
        const run = await db.get("SELECT * FROM workflow_runs WHERE id = ?", [id]);
        console.log(`\n================ RUN ${id} ===============`);
        console.log('Run details:', JSON.stringify(run, null, 2));
        const execs = await db.all("SELECT * FROM node_executions WHERE run_id = ?", [id]);
        console.log('Node executions:');
        for (const e of execs) {
            console.log(`- Node: ${e.node_id} (${e.node_name}) | Type: ${e.node_type} | Status: ${e.status} | Error: ${e.error_message}`);
            console.log(`  Logs: ${e.logs}`);
        }
    }
}
main().catch(console.error);
