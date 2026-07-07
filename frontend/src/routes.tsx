/**
 * routes.tsx — Centralized route path constants and route definitions.
 *
 * URL structure:
 *   /                           → Projects dashboard
 *   /profile                    → User profile
 *   /admin                      → Admin panel
 *   /runs                       → Global run history (all projects)
 *   /projects/:projectId        → Workflows list for a project
 *   /projects/:projectId/editor/:workflowId  → Canvas editor
 *   /projects/:projectId/runs/:workflowId?   → Run history (optional workflow filter)
 *   /projects/:projectId/inspector/:runId    → Run inspector
 *   /projects/:projectId/settings/:workflowId → Workflow settings
 */

export const ROUTES = {
  HOME: '/',
  PROFILE: '/profile',
  ADMIN: '/admin',
  GLOBAL_RUNS: '/runs',
  WORKFLOWS: '/projects/:projectId',
  EDITOR: '/projects/:projectId/editor/:workflowId',
  RUNS: '/projects/:projectId/runs',
  WORKFLOW_RUNS: '/projects/:projectId/runs/:workflowId',
  INSPECTOR: '/projects/:projectId/inspector/:runId',
  WORKFLOW_SETTINGS: '/projects/:projectId/settings/:workflowId',
} as const;

/** Build a concrete URL from a route pattern */
export const buildRoute = {
  home: () => '/',
  profile: () => '/profile',
  admin: () => '/admin',
  globalRuns: () => '/runs',
  workflows: (projectId: string) => `/projects/${projectId}`,
  editor: (projectId: string, workflowId: string) => `/projects/${projectId}/editor/${workflowId}`,
  runs: (projectId: string, workflowId?: string) =>
    workflowId ? `/projects/${projectId}/runs/${workflowId}` : `/projects/${projectId}/runs`,
  inspector: (projectId: string, runId: string) => `/projects/${projectId}/inspector/${runId}`,
  workflowSettings: (projectId: string, workflowId: string) => `/projects/${projectId}/settings/${workflowId}`,
};
