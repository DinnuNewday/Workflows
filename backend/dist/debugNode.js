"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const nodeExecutor_1 = require("./executor/nodeExecutor");
async function testNode() {
    console.log('Starting direct node execution test...');
    const node = {
        id: 'api_node',
        type: 'customNode',
        data: {
            label: 'Fetch Account Data',
            type: 'api',
            config: {
                url: 'https://httpbin.org/get',
                method: 'GET',
                authType: 'bearer',
                token: '{{nodes.auth_node.output.data.json.jwtToken}}'
            }
        }
    };
    const context = {
        trigger: {},
        nodes: {
            auth_node: {
                status: 'completed',
                output: {
                    status: 200,
                    headers: {},
                    data: {
                        json: {
                            jwtToken: 'auth-header-secret-999'
                        }
                    }
                }
            }
        }
    };
    console.log('Calling executeNode...');
    const result = await (0, nodeExecutor_1.executeNode)(node, context);
    console.log('executeNode returned!');
    console.log('Result Status:', result.status);
    console.log('Result Logs:\n', result.logs.join('\n'));
    console.log('Result Output:', JSON.stringify(result.output, null, 2));
}
testNode().catch(console.error);
