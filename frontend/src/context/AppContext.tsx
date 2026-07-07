/**
 * AppContext — central state provider for FlowOrchestra
 *
 * All shared state, handlers, and computed values are available
 * to any component via `useAppContext()`.
 *
 * The context is populated by the App component which remains the
 * single source of truth for state management.
 */
import { createContext, useContext } from 'react';

// ── Type ──────────────────────────────────────────────────────────────────────
export interface AppContextType {
  // ── Navigation ──────────────────────────────────────────────────────────────
  page: string;
  setPage: (page: string) => void;
  activeProject: any;
  setActiveProject: (p: any) => void;
  activeWorkflow: any;
  setActiveWorkflow: (w: any) => void;
  activeRunId: string | null;

  // ── Data ─────────────────────────────────────────────────────────────────────
  projects: any[];
  setProjects: (p: any[]) => void;
  workflows: any[];
  setWorkflows: (w: any[]) => void;
  runs: any[];
  nodeExecutions: any[];
  auditLogs: any[];
  showAuditLog: boolean;
  setShowAuditLog: (v: any) => void;
  filteredProjects: any[];

  // ── Pagination / Search ──────────────────────────────────────────────────────
  runsTotal: number;
  runsPage: number;
  setRunsPage: (n: any) => void;
  runsLimit: number;
  setRunsLimit: (n: any) => void;
  runSearch: string;
  setRunSearch: (s: any) => void;
  runSort: string;
  setRunSort: (s: any) => void;
  auditTotal: number;
  auditPage: number;
  setAuditPage: (n: any) => void;
  auditLimit: number;
  setAuditLimit: (n: any) => void;
  auditSearch: string;
  setAuditSearch: (s: any) => void;
  auditSort: string;
  projectSort: string;
  setProjectSort: (s: any) => void;
  projectSearch: string;
  setProjectSearch: (s: any) => void;
  workflowSearch: string;
  setWorkflowSearch: (s: any) => void;
  workflowSort: string;
  setWorkflowSort: (s: any) => void;
  workflowView: 'list' | 'card';
  setWorkflowView: (v: 'list' | 'card') => void;

  // ── Toast & Confirm ──────────────────────────────────────────────────────────
  toasts: { id: string; message: string; type: 'success' | 'error' | 'info' }[];
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  confirmDialog: any;
  setConfirmDialog: (d: any) => void;
  triggerConfirm: (title: string, message: string, onConfirm: () => void, confirmText?: string, cancelText?: string, warning?: string) => void;

  // ── Modal States ─────────────────────────────────────────────────────────────
  showProjectModal: boolean;
  setShowProjectModal: (v: any) => void;
  newProject: { name: string; description: string };
  setNewProject: (p: any) => void;
  isEditingProject: boolean;
  setIsEditingProject: (v: any) => void;
  editingProjectId: string | null;
  setEditingProjectId: (id: string | null) => void;

  showWorkflowModal: boolean;
  setShowWorkflowModal: (v: any) => void;
  newWorkflow: any;
  setNewWorkflow: (w: any) => void;

  showWorkflowConfigModal: any;
  setShowWorkflowConfigModal: (v: any) => void;
  editingConfigWf: any;
  setEditingConfigWf: (w: any) => void;

  showRunWarningModal: boolean;
  setShowRunWarningModal: (v: any) => void;
  showSaveVersionModal: boolean;
  setShowSaveVersionModal: (v: any) => void;
  postSaveAction: (() => void) | null;
  setPostSaveAction: (fn: (() => void) | null) => void;

  // ── Canvas State ─────────────────────────────────────────────────────────────
  nodes: any[];
  setNodes: (n: any) => void;
  edges: any[];
  setEdges: (e: any) => void;
  selectedNode: any;
  setSelectedNode: (n: any) => void;
  isDirty: boolean;
  setIsDirty: (v: any) => void;
  isLocked: boolean;
  setIsLocked: (v: any) => void;
  reactFlowInstance: any;
  pastStates: any[];
  futureStates: any[];
  editorPaletteCollapsed: boolean;
  setEditorPaletteCollapsed: (v: any) => void;
  workspacePopoverOpen: boolean;
  setWorkspacePopoverOpen: (v: any) => void;
  selectedRunIds: string[];
  setSelectedRunIds: (ids: any) => void;
  nodeTypes: any;

  // ── Inspector State ───────────────────────────────────────────────────────────
  inspectorRun: any;
  selectedInspectorNode: any;
  setSelectedInspectorNode: (n: any) => void;
  inspectorViewMode: 'canvas' | 'table';
  setInspectorViewMode: (m: 'canvas' | 'table') => void;
  expandedExecId: string | null;
  setExpandedExecId: (id: string | null) => void;
  inspectorFlowInstance: any;
  setInspectorFlowInstance: (i: any) => void;

  // ── Auth State ────────────────────────────────────────────────────────────────
  currentUser: any;
  setCurrentUser: (u: any) => void;
  authToken: string | null;
  setAuthToken: (t: string | null) => void;
  loginUsername: string;
  setLoginUsername: (s: any) => void;
  loginPassword: string;
  setLoginPassword: (s: any) => void;
  loginError: string;
  loginLoading: boolean;
  showLoginPwd: boolean;
  setShowLoginPwd: (v: any) => void;

  // ── Profile State ─────────────────────────────────────────────────────────────
  profileDisplayName: string;
  setProfileDisplayName: (s: any) => void;
  profileCurrentPwd: string;
  setProfileCurrentPwd: (s: any) => void;
  profileNewPwd: string;
  setProfileNewPwd: (s: any) => void;
  profileConfirmPwd: string;
  setProfileConfirmPwd: (s: any) => void;
  profileShowPwd: boolean;
  setProfileShowPwd: (v: any) => void;
  profileShowToken: boolean;
  setProfileShowToken: (v: any) => void;
  profileSaving: boolean;
  showNewUserPwd: boolean;
  setShowNewUserPwd: (v: any) => void;
  showResetPwd: boolean;
  setShowResetPwd: (v: any) => void;
  isLightTheme: boolean;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: any) => void;

  // ── Admin State ───────────────────────────────────────────────────────────────
  adminUsers: any[];
  adminUsersLoading: boolean;
  showAddUserModal: boolean;
  setShowAddUserModal: (v: any) => void;
  adminActiveTab: string;
  setAdminActiveTab: (t: any) => void;
  adminUserSearch: string;
  setAdminUserSearch: (s: any) => void;
  adminUserSort: string;
  setAdminUserSort: (s: any) => void;
  newUserForm: { username: string; password: string; role: string; display_name: string; sso_token: string };
  setNewUserForm: (f: any) => void;
  newUserSaving: boolean;
  resetPwdTarget: any;
  setResetPwdTarget: (t: any) => void;
  resetPwdValue: string;
  setResetPwdValue: (s: any) => void;
  resetPwdSaving: boolean;

  // ── Handlers: Auth ────────────────────────────────────────────────────────────
  handleLoginSubmit: (e: React.FormEvent) => void;
  handleSaveProfile: () => void;
  handleThemeToggle: () => void;
  saveThemeToServer: (isLight: boolean) => void;
  savePreference: (key: string, value: any) => Promise<void>;
  handleAddUser: () => void;
  handleResetPassword: () => void;
  handleToggleUserStatus: (user: any) => void;

  // ── Missing setters ───────────────────────────────────────────────────────────
  setIsLightTheme: (v: any) => void;
  setAuditLogs: (v: any) => void;
  setAuditSort: (v: string) => void;
  setAuditTotal: (v: any) => void;

  // ── Handlers: Projects ───────────────────────────────────────────────────────
  fetchProjects: () => void;
  handleSelectProject: (project: any) => void;
  handleCreateProject: (e: React.FormEvent) => void;
  handleToggleActiveProject: (project: any, e: React.MouseEvent) => void;
  handleEditProjectClick: (project: any, e: React.MouseEvent) => void;
  handleDeleteProject: (id: string, e: React.MouseEvent) => void;

  // ── Handlers: Workflows ──────────────────────────────────────────────────────
  fetchWorkflows: (projectId: string) => void;
  handleSelectWorkflow: (workflow: any) => void;
  handleViewWorkflowHistory: (workflow: any) => void;
  handleToggleActiveWorkflow: (workflow: any, e: React.MouseEvent) => void;
  handleToggleWorkflowLock: (w: any, e: React.MouseEvent) => void;
  handleDuplicateWorkflow: (id: string, e: React.MouseEvent) => void;
  handleDeleteWorkflow: (id: string, e: React.MouseEvent) => void;
  handleRunWorkflowDirect: (w: any, e: React.MouseEvent) => void;
  handleCreateWorkflow: (e: React.FormEvent) => void;
  handleSaveWorkflowConfig: (e: React.FormEvent) => void;

  // ── Handlers: Canvas ─────────────────────────────────────────────────────────
  onNodesChange: (changes: any) => void;
  onEdgesChange: (changes: any) => void;
  onConnect: (params: any) => void;
  onNodeClick: (_: any, node: any) => void;
  onEdgeClick: (_: any, edge: any) => void;
  onInitReactFlow: (instance: any) => void;
  onDragOver: (event: React.DragEvent) => void;
  onDrop: (event: React.DragEvent) => void;
  onDragStart: (event: React.DragEvent, nodeType: string) => void;
  addNodeToCanvas: (nodeType: string) => void;
  deleteNode: (nodeId: string) => void;
  handleConfiguratorChange: (nodeId: string, updatedConfig: any, label: string, alias?: string) => void;
  handleUndo: () => void;
  handleRedo: () => void;
  saveCanvas: () => void;
  saveCanvasSilently: (createNewVersion?: boolean) => Promise<void>;
  executeSaveCanvas: (createNewVersion: boolean) => void;
  runTestWorkflow: () => void;
  executeRunFlow: () => void;

  // ── Handlers: Runs ───────────────────────────────────────────────────────────
  fetchRuns: (wId?: string, pageNum?: number, pageSize?: number, searchStr?: string, sortStr?: string) => void;
  fetchRunDetails: (runId: string, isInitial?: boolean) => void;
  fetchAuditLogs: (pageNum?: number, pageSize?: number, searchStr?: string, sortStr?: string) => void;
  handleViewRunInspector: (runId: string) => void;
  handleDeleteRun: (run: any, e: React.MouseEvent) => void;
  handleRerunRun: (run: any, e: React.MouseEvent) => void;
  handleBulkDelete: () => void;
  getSortIndicator: (field: any, currentSort: string) => string;
  getAuditSortIndicator: (field: any, currentSort: string) => string;
  handleToggleRunSort: (field: string) => void;
  handleToggleAuditSort: (field: string) => void;
}

// ── Context ───────────────────────────────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const AppContext = createContext<AppContextType>({} as AppContextType);

// ── Hook ──────────────────────────────────────────────────────────────────────
export const useAppContext = (): AppContextType => useContext(AppContext);
