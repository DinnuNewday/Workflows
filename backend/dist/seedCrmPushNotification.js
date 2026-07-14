"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedCrmPushNotification = seedCrmPushNotification;
const db_1 = require("./db");
const uuid_1 = require("uuid");
// Use the existing Newday CRM project that is already in the database.
// Falls back to creating a standalone project if it doesn't exist.
const CRM_PROJECT_ID = '45cef4b3-1215-4e27-9e7b-8703b3ddcc0a';
const CRM_PROJECT_NAME = 'Newday CRM';
const WORKFLOW_ID = 'crm-push-notification';
/**
 * Seeds the "CRM Push Notification" workflow into the database.
 *
 * Workflow contract — POST body when triggering:
 * {
 *   "userEmail":        string  — target CRM user's email (required)
 *   "title":            string  — notification title shown in CRM (required)
 *   "message":          string  — notification body text (required)
 *   "notificationType": string  — CRM notification type identifier (default: "CustomWorkflowMessage")
 *   "crmBaseUrl":       string  — CRM API base URL  (default: "https://devcrm.newday.com")
 *   "crmApiKey":        string  — CRM internal API key for X-API-Key header (required)
 * }
 *
 * Trigger URL (after seeding):
 *   POST /api/crm-integration/crm-push-notification
 *
 * The single step calls:
 *   POST {crmBaseUrl}/api/internalplatform/push-usermessages
 * with the appropriate UserPushMessage payload, authenticated via the X-API-Key header.
 */
async function seedCrmPushNotification() {
    const db = (0, db_1.getDb)();
    // ── 1. Resolve project — prefer the existing Newday CRM project ────────────
    let projectId = CRM_PROJECT_ID;
    const existingProject = await db.get('SELECT id FROM projects WHERE id = ? OR LOWER(name) = LOWER(?)', [CRM_PROJECT_ID, CRM_PROJECT_NAME]);
    if (existingProject) {
        projectId = existingProject.id;
    }
    else {
        // Create a fallback project if the Newday CRM project doesn't exist yet
        projectId = CRM_PROJECT_ID;
        await db.run(`INSERT INTO projects (id, name, description, active, created_at, updated_at)
       VALUES (?, ?, ?, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`, [
            projectId,
            CRM_PROJECT_NAME,
            'Workflows that integrate with the NewDay CRM platform (push notifications, comms, etc.)'
        ]);
        console.log(`[Seed] Created project: ${projectId}`);
    }
    // ── 2. Workflow ──────────────────────────────────────────────────────────────
    const existingWorkflow = await db.get('SELECT id FROM workflows WHERE id = ?', [WORKFLOW_ID]);
    if (existingWorkflow) {
        console.log(`[Seed] Workflow "${WORKFLOW_ID}" already exists — skipping.`);
        return;
    }
    // ── Node: Send CRM Push Notification ────────────────────────────────────────
    // The CRM API endpoint is POST /api/internalplatform/push-usermessages
    // It expects a List<UserPushMessage>:
    //   [{ userEmail, messageData: { notificationType, parameters: { key: value } } }]
    //
    // Auth: X-API-Key header (InternalApiKey from CRM appsettings).
    //
    // All values are resolved at run-time from the webhook trigger body via
    // the {{ trigger.body.X }} interpolation syntax.
    const nodes = [
        {
            id: 'send_crm_push',
            type: 'customNode',
            position: { x: 300, y: 200 },
            data: {
                label: 'Send CRM Push Notification',
                type: 'api',
                alias: 'send_crm_push',
                config: {
                    url: '{{trigger.body.crmBaseUrl}}/api/internalplatform/push-usermessages',
                    method: 'POST',
                    authType: 'none',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-API-Key': '{{trigger.body.crmApiKey}}'
                    },
                    // Body matches List<UserPushMessage> expected by InternalPlatformController.
                    // interpolateObject will resolve all {{ }} tokens before the HTTP call is made.
                    body: [
                        {
                            userEmail: '{{trigger.body.userEmail}}',
                            messageData: {
                                notificationType: '{{trigger.body.notificationType}}',
                                parameters: {
                                    title: '{{trigger.body.title}}',
                                    message: '{{trigger.body.message}}'
                                }
                            }
                        }
                    ]
                }
            }
        }
    ];
    // Input schema — documents the expected trigger payload fields and their defaults.
    // These defaults are merged into the run's `variables` context on execution.
    const inputSchema = JSON.stringify({
        userEmail: {
            type: 'string',
            description: 'Target CRM user email address',
            required: true
        },
        title: {
            type: 'string',
            description: 'Notification title displayed in the CRM',
            required: true
        },
        message: {
            type: 'string',
            description: 'Notification message body text',
            required: true
        },
        notificationType: {
            type: 'string',
            description: 'CRM notification type identifier sent to the SignalR client',
            default: 'CustomWorkflowMessage'
        },
        crmBaseUrl: {
            type: 'string',
            description: 'Base URL of the CRM API',
            default: 'https://devcrm.newday.com'
        },
        crmApiKey: {
            type: 'string',
            description: 'CRM internal API key (value of X-API-Key header)',
            required: true
        }
    });
    await db.run(`INSERT INTO workflows
       (id, project_id, name, description, trigger_type, trigger_config,
        nodes, edges, active, version, input_schema, result_schema,
        alias, auth_token, settings, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`, [
        WORKFLOW_ID,
        projectId,
        'CRM Push Notification',
        'Sends a custom push notification to a CRM user via the NewDay CRM internal platform API. ' +
            'Accepts { userEmail, title, message, notificationType, crmBaseUrl, crmApiKey } in the request body.',
        'webhook',
        JSON.stringify({}),
        JSON.stringify(nodes),
        JSON.stringify([]),
        1, // active — enabled on creation
        1, // version
        inputSchema,
        '',
        'crm-push-notification',
        null, // no auth_token required to trigger this workflow
        JSON.stringify({})
    ]);
    // Version snapshot (mirrors what the workflow CREATE route does)
    await db.run(`INSERT INTO workflow_versions
       (id, workflow_id, version, nodes, edges, trigger_config, created_at)
     VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`, [
        (0, uuid_1.v4)(),
        WORKFLOW_ID,
        // version snapshot
        1,
        JSON.stringify(nodes),
        JSON.stringify([]),
        JSON.stringify({})
    ]);
    console.log(`[Seed] Created workflow: "${WORKFLOW_ID}" (alias: crm-push-notification)`);
    console.log(`[Seed] Trigger endpoint: POST /api/crm-integration/crm-push-notification`);
    console.log(`[Seed] Required body fields: userEmail, title, message, crmApiKey`);
    console.log(`[Seed] Optional body fields: notificationType (default: CustomWorkflowMessage), crmBaseUrl (default: https://devcrm.newday.com)`);
}
