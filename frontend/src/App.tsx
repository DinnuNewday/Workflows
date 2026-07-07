import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  ReactFlow, 
  MiniMap, 
  Controls, 
  Background, 
  useNodesState, 
  useEdgesState, 
  addEdge,
  MarkerType
} from '@xyflow/react';
import axios from 'axios';
import { 
  Folder, Plus, Trash2, ArrowLeft, Send, Database, GitBranch, RefreshCw, 
  Key, Settings, Play, History, Activity, AlertCircle, CheckCircle, Copy, Terminal, Save, Undo, Redo, Clock,
  Sun, Moon, ChevronLeft, ChevronRight, RotateCcw, ShieldAlert, Lock, Unlock, Square, Eye, EyeOff,
  LayoutGrid, List, Zap, ExternalLink
} from 'lucide-react';
import { CustomNode } from './components/CustomNode';
import { NodeConfigurator } from './components/NodeConfigurator';

// Register custom node in React Flow
const nodeTypes = {
  customNode: CustomNode
};

type Page = 'projects' | 'workflows' | 'editor' | 'runs' | 'inspector' | 'workflow_settings' | 'profile' | 'admin';

export default function App() {
  // Navigation State
  const [page, setPage] = useState<Page>('projects');
  const [activeProject, setActiveProject] = useState<any>(null);
  const [activeWorkflow, setActiveWorkflow] = useState<any>(null);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);

  // App Data States
  const [projects, setProjects] = useState<any[]>([]);
  const [workflows, setWorkflows] = useState<any[]>([]);
  const [runs, setRuns] = useState<any[]>([]);
  const [nodeExecutions, setNodeExecutions] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [showAuditLog, setShowAuditLog] = useState(false);

  // Pagination & Search States
  const [runsTotal, setRunsTotal] = useState(0);
  const [runsPage, setRunsPage] = useState(1);
  const [runsLimit, setRunsLimit] = useState(50);
  const [debouncedRunSearch, setDebouncedRunSearch] = useState('');

  const [auditTotal, setAuditTotal] = useState(0);
  const [auditPage, setAuditPage] = useState(1);
  const [auditLimit, setAuditLimit] = useState(50);
  const [auditSearch, setAuditSearch] = useState('');
  const [debouncedAuditSearch, setDebouncedAuditSearch] = useState('');
  const [auditSort, setAuditSort] = useState('deleted-desc');
  const [projectSort, setProjectSort] = useState('name-asc');

  // Toast Stack State
  const [toasts, setToasts] = useState<{ id: string; message: string; type: 'success' | 'error' | 'info' }[]>([]);

  // Custom Confirm Modal State
  const [confirmDialog, setConfirmDialog] = useState<{ 
    isOpen: boolean; 
    title: string; 
    message: string;
    warning?: string;
    onConfirm: () => void; 
    confirmText?: string;
    cancelText?: string;
  } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Math.random().toString();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const triggerConfirm = useCallback((title: string, message: string, onConfirm: () => void, confirmText = 'Confirm', cancelText = 'Cancel', warning?: string) => {
    setConfirmDialog({
      isOpen: true,
      title,
      message,
      warning,
      onConfirm,
      confirmText,
      cancelText
    });
  }, []);

  // Modals / Creators
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [newProject, setNewProject] = useState({ name: '', description: '' }); // Schema fields removed from Project level

  const [showWorkflowModal, setShowWorkflowModal] = useState(false);
  const [newWorkflow, setNewWorkflow] = useState({
    name: '',
    description: '',
    trigger_type: 'manual',
    trigger_config: {
      folderPath: '',
      pattern: '*.*',
      dbType: 'sqlite',
      connectionString: '',
      query: '',
      markAsProcessedQuery: '',
      primaryKey: '',
      intervalMs: 5000,
      
      // Timer configurations
      type: 'interval', // interval or schedule
      intervalMins: 5,
      repeated: 'daily', // daily, weekly, monthly
      time: '12:00',
      dayOfWeek: 0,
      dayOfMonth: 1,
      layoutDirection: 'horizontal'
    },
    input_schema: '',
    result_schema: '',
    alias: '',
    auth_token: ''
  });

  // Canvas React Flow States
  const [nodes, setNodes, onNodesChangeHook] = useNodesState<any>([]);
  const [edges, setEdges, onEdgesChangeHook] = useEdgesState<any>([]);
  const [selectedNode, setSelectedNode] = useState<any>(null);

  // New states for canvas updates and warning modal
  const [isDirty, setIsDirty] = useState(false);
  const [showRunWarningModal, setShowRunWarningModal] = useState(false);
  const [showSaveVersionModal, setShowSaveVersionModal] = useState(false);
  const [postSaveAction, setPostSaveAction] = useState<(() => void) | null>(null);

  // States for workspace updates
  const [showWorkflowConfigModal, setShowWorkflowConfigModal] = useState<any>(null);
  const [editingConfigWf, setEditingConfigWf] = useState<any>(null);
  const [runSearch, setRunSearch] = useState('');
  const [runSort, setRunSort] = useState('date-desc');
  const [workflowSearch, setWorkflowSearch] = useState('');
  const [workflowSort, setWorkflowSort] = useState('date-desc');
  const [workflowView, setWorkflowView] = useState<'list' | 'card'>('list');
  const [workspacePopoverOpen, setWorkspacePopoverOpen] = useState(false);
  const [editorPaletteCollapsed, setEditorPaletteCollapsed] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [selectedRunIds, setSelectedRunIds] = useState<string[]>([]);
  const [reactFlowInstance, setReactFlowInstance] = useState<any>(null);

  // Cleanup on editor page
  useEffect(() => {
    if (page === 'editor') {
      const t = setTimeout(() => {}, 80);
      return () => clearTimeout(t);
    }
  }, [page]);
  const [inspectorFlowInstance, setInspectorFlowInstance] = useState<any>(null);

  // Read-only / Run Inspector States
  const [inspectorRun, setInspectorRun] = useState<any>(null);
  const [selectedInspectorNode, setSelectedInspectorNode] = useState<any>(null);
  const [inspectorViewMode, setInspectorViewMode] = useState<'canvas' | 'table'>('canvas');
  const [expandedExecId, setExpandedExecId] = useState<string | null>(null);

  // Authentication States
  const [currentUser, setCurrentUser] = useState<any>(() => {
    const saved = localStorage.getItem('orchestrator_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [authToken, setAuthToken] = useState<string | null>(() => {
    return localStorage.getItem('orchestrator_token') || null;
  });
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [showLoginPwd, setShowLoginPwd] = useState(false);

  useEffect(() => {
    if (authToken) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${authToken}`;
    } else {
      delete axios.defaults.headers.common['Authorization'];
    }
    if (currentUser?.role) {
      axios.defaults.headers.common['x-user-role'] = currentUser.role;
    } else {
      delete axios.defaults.headers.common['x-user-role'];
    }
    if (currentUser?.username) {
      axios.defaults.headers.common['x-username'] = currentUser.username;
    } else {
      delete axios.defaults.headers.common['x-username'];
    }
  }, [authToken, currentUser]);

  const loadAdminUsers = async () => {
    setAdminUsersLoading(true);
    try {
      const res = await axios.get('/api/auth/users');
      setAdminUsers(res.data);
    } catch (e) {
      console.warn('Could not load users', e);
    } finally {
      setAdminUsersLoading(false);
    }
  };

  const handleToggleUserStatus = async (user: any) => {
    try {
      await axios.put(`/api/auth/users/${user.id}/status`, { active: !user.active });
      setAdminUsers(prev => prev.map(u => u.id === user.id ? { ...u, active: !user.active } : u));
      showToast(`${user.username} has been ${user.active ? 'deactivated' : 'activated'}`, 'success');
    } catch (err: any) {
      showToast(err.response?.data?.error || 'Failed to update user status', 'error');
    }
  };

  const handleAddUser = async () => {
    if (!newUserForm.username || !newUserForm.password) {
      showToast('Username and password are required', 'error'); return;
    }
    setNewUserSaving(true);
    try {
      const res = await axios.post('/api/auth/users', newUserForm);
      setAdminUsers(prev => [...prev, { ...res.data, display_name: newUserForm.display_name || newUserForm.username }]);
      setShowAddUserModal(false);
      setNewUserForm({ username: '', password: '', role: 'user', display_name: '', sso_token: '' });
      showToast(`User "${res.data.username}" created successfully`, 'success');
    } catch (err: any) {
      showToast(err.response?.data?.error || 'Failed to create user', 'error');
    } finally {
      setNewUserSaving(false);
    }
  };

  const handleResetPassword = async () => {
    if (!resetPwdValue || resetPwdValue.length < 6) {
      showToast('Password must be at least 6 characters', 'error'); return;
    }
    setResetPwdSaving(true);
    try {
      await axios.put(`/api/auth/users/${resetPwdTarget.id}/reset-password`, { new_password: resetPwdValue });
      setResetPwdTarget(null);
      setResetPwdValue('');
      showToast(`Password reset for "${resetPwdTarget.username}"`, 'success');
    } catch (err: any) {
      showToast(err.response?.data?.error || 'Failed to reset password', 'error');
    } finally {
      setResetPwdSaving(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      const res = await axios.post('/api/auth/login', {
        username: loginUsername,
        password: loginPassword
      });
      const { token, user } = res.data;
      localStorage.setItem('orchestrator_token', token);
      localStorage.setItem('orchestrator_user', JSON.stringify(user));
      setCurrentUser(user);
      setAuthToken(token);
      showToast(`Welcome back, ${user.username}!`, 'success');
    } catch (err: any) {
      console.error(err);
      setLoginError(err.response?.data?.error || 'Invalid credentials or connection error');
    } finally {
      setLoginLoading(false);
    }
  };

  // Undo / Redo History States
  const [pastStates, setPastStates] = useState<{ nodes: any[]; edges: any[] }[]>([]);
  const [futureStates, setFutureStates] = useState<{ nodes: any[]; edges: any[] }[]>([]);

  const onNodesChange = useCallback((changes: any) => {
    let dimensionsChanged = false;
    changes.forEach((c: any) => {
      if (c.type === 'dimensions' && c.dimensions) {
        dimensionsChanged = true;
      }
    });

    onNodesChangeHook(changes);

    if (dimensionsChanged) {
      setNodes((nds) =>
        nds.map((node) => {
          const change = changes.find((ch: any) => ch.id === node.id && ch.type === 'dimensions');
          if (change && change.dimensions) {
            return {
              ...node,
              style: {
                ...node.style,
                width: change.dimensions.width,
                height: change.dimensions.height
              }
            };
          }
          return node;
        })
      );
    }

    const hasRealChanges = changes.some((c: any) => c.type === 'position' || c.type === 'remove' || c.type === 'dimensions');
    if (hasRealChanges) {
      setIsDirty(true);
    }
  }, [onNodesChangeHook, setNodes]);

  const onEdgesChange = useCallback((changes: any) => {
    onEdgesChangeHook(changes);
    const hasRealChanges = changes.some((c: any) => c.type === 'remove');
    if (hasRealChanges) {
      setIsDirty(true);
    }
  }, [onEdgesChangeHook]);

  const takeHistorySnapshot = useCallback((currentNodes: any[], currentEdges: any[]) => {
    setPastStates((prev) => {
      const next = [...prev, { nodes: JSON.parse(JSON.stringify(currentNodes)), edges: JSON.parse(JSON.stringify(currentEdges)) }];
      if (next.length > 30) {
        return next.slice(next.length - 30);
      }
      return next;
    });
    setFutureStates([]);
  }, []);

  const handleUndo = useCallback(() => {
    if (pastStates.length === 0) return;
    const previous = pastStates[pastStates.length - 1];
    const newPast = pastStates.slice(0, pastStates.length - 1);
    
    setFutureStates((prev) => [{ nodes: JSON.parse(JSON.stringify(nodes)), edges: JSON.parse(JSON.stringify(edges)) }, ...prev]);
    setNodes(previous.nodes);
    setEdges(previous.edges);
    setPastStates(newPast);
    showToast('Undo action successful', 'info');
  }, [pastStates, nodes, edges, setNodes, setEdges, showToast]);

  const handleRedo = useCallback(() => {
    if (futureStates.length === 0) return;
    const next = futureStates[0];
    const newFuture = futureStates.slice(1);

    setPastStates((prev) => [...prev, { nodes: JSON.parse(JSON.stringify(nodes)), edges: JSON.parse(JSON.stringify(edges)) }]);
    setNodes(next.nodes);
    setEdges(next.edges);
    setFutureStates(newFuture);
    showToast('Redo action successful', 'info');
  }, [futureStates, nodes, edges, setNodes, setEdges, showToast]);

  // Sidebar collapse & Light theme states
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('orchestrator_user');
      if (saved) return JSON.parse(saved)?.preferences?.sidebarCollapsed === true;
    } catch {}
    return false;
  });
  const [isLightTheme, setIsLightTheme] = useState<boolean>(() => {
    const saved = localStorage.getItem('orchestrator_user');
    if (saved) {
      try { return JSON.parse(saved).theme === 'light'; } catch { return false; }
    }
    return false;
  });

  // Profile page states
  const [profileDisplayName, setProfileDisplayName] = useState('');
  const [profileCurrentPwd, setProfileCurrentPwd] = useState('');
  const [profileNewPwd, setProfileNewPwd] = useState('');
  const [profileConfirmPwd, setProfileConfirmPwd] = useState('');
  const [profileShowPwd, setProfileShowPwd] = useState(false);
  const [profileShowToken, setProfileShowToken] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [showNewUserPwd, setShowNewUserPwd] = useState(false);
  const [showResetPwd, setShowResetPwd] = useState(false);

  // Admin user management states
  const [adminUsers, setAdminUsers] = useState<any[]>([]);
  const [adminUsersLoading, setAdminUsersLoading] = useState(false);
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [adminActiveTab, setAdminActiveTab] = useState<'users'>('users');
  const [adminUserSearch, setAdminUserSearch] = useState('');
  const [adminUserSort, setAdminUserSort] = useState<'username-asc' | 'username-desc' | 'role-asc' | 'role-desc' | 'created-desc' | 'created-asc' | 'status-asc' | 'status-desc'>('username-asc');
  const [newUserForm, setNewUserForm] = useState({ username: '', password: '', role: 'user', display_name: '', sso_token: '' });
  const [newUserSaving, setNewUserSaving] = useState(false);
  const [resetPwdTarget, setResetPwdTarget] = useState<any>(null);
  const [resetPwdValue, setResetPwdValue] = useState('');
  const [resetPwdSaving, setResetPwdSaving] = useState(false);

  const saveThemeToServer = async (isLight: boolean) => {
    if (!currentUser) return;
    const theme = isLight ? 'light' : 'dark';
    try {
      await axios.put('/api/auth/profile', { userId: currentUser.id, theme });
      const updated = { ...currentUser, theme };
      localStorage.setItem('orchestrator_user', JSON.stringify(updated));
      setCurrentUser(updated);
    } catch (e) {
      console.warn('Could not persist theme preference', e);
    }
  };

  // Generic helper to persist a single UI preference key to the server
  const savePreference = async (key: string, value: any) => {
    if (!currentUser) return;
    try {
      const res = await axios.put('/api/auth/profile', {
        userId: currentUser.id,
        preferences: { [key]: value }
      });
      const updated = { ...currentUser, preferences: res.data.preferences ?? { [key]: value } };
      localStorage.setItem('orchestrator_user', JSON.stringify(updated));
      setCurrentUser(updated);
    } catch (e) {
      console.warn('Could not persist preference', key, e);
    }
  };

  // @ts-ignore - available for keyboard shortcut or header toggle button
  const handleThemeToggle = () => {
    const next = !isLightTheme;
    setIsLightTheme(next);
    saveThemeToServer(next);
  };

  const handleSaveProfile = async () => {
    if (!currentUser) return;
    if (profileNewPwd && profileNewPwd !== profileConfirmPwd) {
      showToast('New passwords do not match', 'error');
      return;
    }
    setProfileSaving(true);
    try {
      const body: any = {
        userId: currentUser.id,
        display_name: profileDisplayName || currentUser.username
      };
      if (profileNewPwd) {
        body.current_password = profileCurrentPwd;
        body.new_password = profileNewPwd;
      }
      const res = await axios.put('/api/auth/profile', body);
      const updated = { ...currentUser, display_name: res.data.display_name };
      localStorage.setItem('orchestrator_user', JSON.stringify(updated));
      setCurrentUser(updated);
      setProfileCurrentPwd('');
      setProfileNewPwd('');
      setProfileConfirmPwd('');
      showToast('Profile updated successfully!', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.error || 'Failed to save profile', 'error');
    } finally {
      setProfileSaving(false);
    }
  };

  // Sync display name field whenever the profile page is opened; load admin users if admin
  useEffect(() => {
    if (page === 'profile' && currentUser) {
      setProfileDisplayName(currentUser.display_name || currentUser.username || '');
    }
    if ((page === 'admin') && currentUser?.role === 'admin') {
      loadAdminUsers();
    }
  }, [page]);

  // Bind Keyboard Undo / Redo Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Escape closes the workspace popover
      if (e.key === 'Escape') {
        setWorkspacePopoverOpen(false);
      }

      if (page !== 'editor') return;

      // Ctrl + Z (Undo)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      }
      // Ctrl + Y (Redo)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [page, handleUndo, handleRedo]);

  // Load Projects on Start
  useEffect(() => {
    if (currentUser) {
      fetchProjects();
    }
  }, [currentUser]);

  // Fetch functions
  const fetchProjects = async () => {
    try {
      const res = await axios.get('/api/projects');
      setProjects(res.data);
    } catch (err) {
      console.error('Error fetching projects:', err);
    }
  };

  const fetchWorkflows = async (projectId: string) => {
    try {
      const res = await axios.get(`/api/workflows/project/${projectId}`);
      setWorkflows(res.data);
    } catch (err) {
      console.error('Error fetching workflows:', err);
    }
  };

  const fetchRuns = async (wId?: string, pageNum = 1, pageSize = 50, searchStr = '', sortStr = 'date-desc') => {
    try {
      const url = wId ? `/api/runs/workflow/${wId}` : '/api/runs';
      const res = await axios.get(url, {
        params: {
          page: pageNum,
          limit: pageSize,
          search: searchStr,
          sort: sortStr
        }
      });
      if (res.data && typeof res.data === 'object' && 'runs' in res.data) {
        setRuns(res.data.runs);
        setRunsTotal(res.data.total);
        setRunsPage(res.data.page);
        setRunsLimit(res.data.limit);
      } else {
        setRuns(res.data);
        setRunsTotal(res.data.length);
        setRunsPage(1);
        setRunsLimit(50);
      }
    } catch (err) {
      console.error('Error fetching runs:', err);
    }
  };

  const fetchRunDetails = async (runId: string, isInitial = false) => {
    try {
      const resRun = await axios.get(`/api/runs/${runId}`);
      setInspectorRun(resRun.data);
      
      const resExec = await axios.get(`/api/runs/${runId}/details`);
      setNodeExecutions(resExec.data);

      // Reconstruct React Flow Node/Edges with colors mapped to execution statuses
      const flowNodes = resRun.data.nodes.map((node: any) => {
        // Find execution logs for this node
        const nodeExec = resExec.data.find((e: any) => e.node_id === node.id);
        return {
          ...node,
          data: {
            ...node.data,
            execState: nodeExec ? nodeExec.status : 'skipped'
          }
        };
      });

      setNodes(flowNodes);
      setEdges(resRun.data.edges);

      if (isInitial && flowNodes.length > 0) {
        const firstNode = flowNodes[0];
        const nodeExec = resExec.data.find((e: any) => e.node_id === firstNode.id);
        setSelectedInspectorNode({
          flowNode: firstNode,
          execution: nodeExec
        });
      }
    } catch (err) {
      console.error('Error fetching run details:', err);
    }
  };

  // Auto-center inspector viewport when run details are successfully loaded
  useEffect(() => {
    if (page === 'inspector' && inspectorFlowInstance && nodes.length > 0) {
      setTimeout(() => {
        inspectorFlowInstance.fitView({ maxZoom: 1.2 });
      }, 100);
    }
  }, [page, inspectorFlowInstance, nodes]);

  // Debounce search input and reset page number on search changes
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedRunSearch(runSearch);
      setRunsPage(1);
    }, 300);
    return () => clearTimeout(handler);
  }, [runSearch]);

  // Debounce audit search input and reset page number on search changes
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedAuditSearch(auditSearch);
      setAuditPage(1);
    }, 300);
    return () => clearTimeout(handler);
  }, [auditSearch]);

  // Centralized fetching for runs and audit logs
  useEffect(() => {
    if (page === 'runs') {
      if (showAuditLog) {
        fetchAuditLogs(auditPage, auditLimit, debouncedAuditSearch, auditSort);
      } else {
        fetchRuns(activeWorkflow?.id, runsPage, runsLimit, debouncedRunSearch, runSort);
      }
    }
  }, [page, showAuditLog, activeWorkflow?.id, runsPage, runsLimit, debouncedRunSearch, runSort, auditPage, auditLimit, debouncedAuditSearch, auditSort]);

  // Column Level Sorting Handlers
  const getSortIndicator = (field: 'workflow' | 'date' | 'status' | 'run' | 'trigger' | 'duration', currentSort: string) => {
    if (field === 'date') {
      if (currentSort === 'date-desc') return ' ▼';
      if (currentSort === 'date-asc') return ' ▲';
    }
    if (field === 'workflow') {
      if (currentSort === 'workflow-desc') return ' ▼';
      if (currentSort === 'workflow-asc') return ' ▲';
    }
    if (field === 'status') {
      if (currentSort === 'status-desc') return ' ▼';
      if (currentSort === 'status-asc') return ' ▲';
    }
    if (field === 'run') {
      if (currentSort === 'run-desc') return ' ▼';
      if (currentSort === 'run-asc') return ' ▲';
    }
    if (field === 'trigger') {
      if (currentSort === 'trigger-desc') return ' ▼';
      if (currentSort === 'trigger-asc') return ' ▲';
    }
    if (field === 'duration') {
      if (currentSort === 'duration-desc') return ' ▼';
      if (currentSort === 'duration-asc') return ' ▲';
    }
    return ' ↕';
  };

  const getAuditSortIndicator = (field: 'workflow' | 'project' | 'status' | 'deleted' | 'run' | 'steps' | 'started' | 'reason', currentSort: string) => {
    if (field === 'deleted') {
      if (currentSort === 'deleted-desc') return ' ▼';
      if (currentSort === 'deleted-asc') return ' ▲';
    }
    if (field === 'workflow') {
      if (currentSort === 'workflow-desc') return ' ▼';
      if (currentSort === 'workflow-asc') return ' ▲';
    }
    if (field === 'project') {
      if (currentSort === 'project-desc') return ' ▼';
      if (currentSort === 'project-asc') return ' ▲';
    }
    if (field === 'status') {
      if (currentSort === 'status-desc') return ' ▼';
      if (currentSort === 'status-asc') return ' ▲';
    }
    if (field === 'run') {
      if (currentSort === 'run-desc') return ' ▼';
      if (currentSort === 'run-asc') return ' ▲';
    }
    if (field === 'steps') {
      if (currentSort === 'steps-desc') return ' ▼';
      if (currentSort === 'steps-asc') return ' ▲';
    }
    if (field === 'started') {
      if (currentSort === 'started-desc') return ' ▼';
      if (currentSort === 'started-asc') return ' ▲';
    }
    if (field === 'reason') {
      if (currentSort === 'reason-desc') return ' ▼';
      if (currentSort === 'reason-asc') return ' ▲';
    }
    return ' ↕';
  };

  const handleToggleRunSort = (field: string) => {
    if (field === 'date') {
      setRunSort(prev => prev === 'date-desc' ? 'date-asc' : 'date-desc');
      setRunsPage(1);
    } else if (field === 'workflow') {
      setRunSort(prev => prev === 'workflow-asc' ? 'workflow-desc' : 'workflow-asc');
      setRunsPage(1);
    } else if (field === 'status') {
      setRunSort(prev => prev === 'status-asc' ? 'status-desc' : 'status-asc');
      setRunsPage(1);
    } else if (field === 'run') {
      setRunSort(prev => prev === 'run-asc' ? 'run-desc' : 'run-asc');
      setRunsPage(1);
    } else if (field === 'trigger') {
      setRunSort(prev => prev === 'trigger-asc' ? 'trigger-desc' : 'trigger-asc');
      setRunsPage(1);
    } else if (field === 'duration') {
      setRunSort(prev => prev === 'duration-asc' ? 'duration-desc' : 'duration-asc');
      setRunsPage(1);
    }
  };

  const handleToggleAuditSort = (field: string) => {
    if (field === 'deleted') {
      setAuditSort(prev => prev === 'deleted-desc' ? 'deleted-asc' : 'deleted-desc');
      setAuditPage(1);
    } else if (field === 'workflow') {
      setAuditSort(prev => prev === 'workflow-asc' ? 'workflow-desc' : 'workflow-asc');
      setAuditPage(1);
    } else if (field === 'project') {
      setAuditSort(prev => prev === 'project-asc' ? 'project-desc' : 'project-asc');
      setAuditPage(1);
    } else if (field === 'status') {
      setAuditSort(prev => prev === 'status-asc' ? 'status-desc' : 'status-asc');
      setAuditPage(1);
    } else if (field === 'run') {
      setAuditSort(prev => prev === 'run-asc' ? 'run-desc' : 'run-asc');
      setAuditPage(1);
    } else if (field === 'steps') {
      setAuditSort(prev => prev === 'steps-asc' ? 'steps-desc' : 'steps-asc');
      setAuditPage(1);
    } else if (field === 'started') {
      setAuditSort(prev => prev === 'started-asc' ? 'started-desc' : 'started-asc');
      setAuditPage(1);
    } else if (field === 'reason') {
      setAuditSort(prev => prev === 'reason-asc' ? 'reason-desc' : 'reason-asc');
      setAuditPage(1);
    }
  };

  // Navigations
  const handleSelectProject = (project: any) => {
    setActiveProject(project);
    fetchWorkflows(project.id);
    setPage('workflows');
  };

  const handleSelectWorkflow = async (workflow: any) => {
    try {
      const response = await axios.get(`/api/workflows/${workflow.id}`);
      const freshWorkflow = response.data;
      
      setActiveWorkflow(freshWorkflow);
      
      // Clean any execState from the loaded workflow nodes to ensure they render blank/clean
      const locked = !!freshWorkflow.trigger_config?.isLocked;
      const cleanNodes = (freshWorkflow.nodes || []).map((node: any) => ({
        ...node,
        data: {
          ...node.data,
          execState: undefined,
          onDelete: stableDeleteNode,
          isLocked: locked
        }
      }));
      
      setNodes(cleanNodes);
      setEdges(freshWorkflow.edges || []);
      setSelectedNode(null);
      setPastStates([]);
      setFutureStates([]);
      setPage('editor');

      // Restore lock state
      setIsLocked(locked);

      // Always fitView with constrained zoom — never restore saved viewport
      setTimeout(() => {
        if (reactFlowInstance) {
          reactFlowInstance.fitView({ maxZoom: 1.2 });
        }
      }, 80);
    } catch (err) {
      console.error('Error fetching latest workflow for editor:', err);
    }
  };

  const handleViewWorkflowHistory = (workflow: any) => {
    setActiveWorkflow(workflow);
    setRunsPage(1);
    setRunSearch('');
    setShowAuditLog(false);
    setPage('runs');
  };

  const fetchAuditLogs = async (pageNum = 1, pageSize = 50, searchStr = '', sortStr = 'deleted-desc') => {
    try {
      const res = await axios.get('/api/runs/audit', {
        params: {
          page: pageNum,
          limit: pageSize,
          search: searchStr,
          sort: sortStr
        }
      });
      if (res.data && typeof res.data === 'object' && 'audit' in res.data) {
        setAuditLogs(res.data.audit);
        setAuditTotal(res.data.total);
        setAuditPage(res.data.page);
        setAuditLimit(res.data.limit);
      } else {
        setAuditLogs(res.data);
        setAuditTotal(res.data.length);
        setAuditPage(1);
        setAuditLimit(50);
      }
    } catch (err: any) {
      console.error('Error fetching audit logs:', err);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedRunIds.length === 0) return;
    triggerConfirm(
      'Bulk Delete Runs',
      `Are you sure you want to delete and audit ${selectedRunIds.length} selected runs?`,
      async () => {
        try {
          await axios.post('/api/runs/bulk-delete', { runIds: selectedRunIds });
          showToast(`Successfully deleted ${selectedRunIds.length} runs.`, 'success');
          setSelectedRunIds([]);
          fetchRuns(activeWorkflow?.id, runsPage, runsLimit, debouncedRunSearch, runSort);
        } catch (err: any) {
          showToast('Bulk delete failed: ' + err.message, 'error');
        }
      }
    );
  };

  const handleDeleteRun = (run: any, e: React.MouseEvent) => {
    e.stopPropagation();
    triggerConfirm(
      'Delete Execution Log',
      'Delete this run? It will be archived to the Audit Log before removal.',
      async () => {
        try {
          await axios.delete('/api/runs/' + run.id, { data: { reason: 'User deleted from runs history UI' } });
          showToast('Run deleted and archived to audit log.', 'success');
          fetchRuns(activeWorkflow?.id, runsPage, runsLimit, debouncedRunSearch, runSort);
        } catch (err: any) {
          showToast('Failed to delete run: ' + err.message, 'error');
        }
      },
      'Delete & Archive'
    );
  };

  const handleRerunRun = async (run: any, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      showToast('Starting re-run with current workflow definition...', 'info');
      const headers = currentUser?.sso_token ? { Authorization: `Bearer ${currentUser.sso_token}` } : undefined;
      const res = await axios.post('/api/runs/' + run.id + '/rerun', {}, { headers });
      showToast('Re-run started! New Run ID: ' + res.data.newRunId.slice(0, 8) + '...', 'success');
      setTimeout(() => handleViewRunInspector(res.data.newRunId), 900);
    } catch (err: any) {
      showToast('Failed to re-run: ' + err.message, 'error');
    }
  };

  const handleViewRunInspector = (runId: string) => {
    setActiveRunId(runId);
    setNodes([]);
    setEdges([]);
    setSelectedInspectorNode(null);
    setInspectorViewMode('canvas');
    setExpandedExecId(null);
    setInspectorFlowInstance(null);
    fetchRunDetails(runId, true);
    setPage('inspector');
  };

  // CRUD API Calls
  const [projectSearch, setProjectSearch] = useState('');
  const [isEditingProject, setIsEditingProject] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProject.name.trim()) return;
    try {
      if (isEditingProject && editingProjectId) {
        const res = await axios.put(`/api/projects/${editingProjectId}`, newProject);
        showToast('Project updated successfully!', 'success');
        if (activeProject && activeProject.id === editingProjectId) {
          setActiveProject(res.data);
        }
      } else {
        await axios.post('/api/projects', newProject);
        showToast('Project created successfully!', 'success');
      }
      setNewProject({ name: '', description: '' });
      setIsEditingProject(false);
      setEditingProjectId(null);
      setShowProjectModal(false);
      fetchProjects();
    } catch (err: any) {
      console.error('Error saving project:', err);
      showToast('Failed to save project: ' + err.message, 'error');
    }
  };

  const handleToggleActiveProject = async (project: any, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await axios.put(`/api/projects/${project.id}/toggle`);
      showToast(res.data.active === 1 ? 'Project activated!' : 'Project deactivated!', 'success');
      fetchProjects();
    } catch (err: any) {
      console.error('Error toggling project status:', err);
      showToast('Failed to update project status: ' + err.message, 'error');
    }
  };

  const handleEditProjectClick = (project: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setNewProject({ 
      name: project.name, 
      description: project.description || ''
    });
    setEditingProjectId(project.id);
    setIsEditingProject(true);
    setShowProjectModal(true);
  };

  const handleDeleteProject = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    triggerConfirm(
      'Delete Project',
      'Are you sure you want to delete this project? All associated workflows will be permanently removed.',
      async () => {
        try {
          await axios.delete(`/api/projects/${id}`);
          fetchProjects();
          showToast('Project deleted successfully.', 'success');
        } catch (err: any) {
          console.error('Error deleting project:', err);
          showToast('Failed to delete project: ' + err.message, 'error');
        }
      }
    );
  };

  const handleSaveWorkflowConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingConfigWf) return;
    try {
      const response = await axios.put(`/api/workflows/${editingConfigWf.id}`, {
        name: editingConfigWf.name,
        description: editingConfigWf.description,
        trigger_type: editingConfigWf.trigger_type,
        trigger_config: editingConfigWf.trigger_config,
        input_schema: editingConfigWf.input_schema,
        result_schema: editingConfigWf.result_schema,
        alias: editingConfigWf.alias,
        auth_token: editingConfigWf.auth_token,
        settings: editingConfigWf.settings,
        active: editingConfigWf.active
      });
      showToast('Workflow configuration updated successfully!', 'success');
      
      const updatedWf = response.data;
      if (activeWorkflow && activeWorkflow.id === editingConfigWf.id) {
        setActiveWorkflow(updatedWf);
      }

      setShowWorkflowConfigModal(null);
      setEditingConfigWf(null);
      if (activeProject) {
        fetchWorkflows(activeProject.id);
      }
      if (page === 'workflow_settings') {
        setPage('editor');
      }
    } catch (err: any) {
      console.error('Error saving workflow config:', err);
      showToast('Failed to update config: ' + err.message, 'error');
    }
  };

  const handleCreateWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWorkflow.name.trim() || !activeProject) return;
    try {
      await axios.post('/api/workflows', {
        project_id: activeProject.id,
        name: newWorkflow.name,
        description: newWorkflow.description,
        trigger_type: newWorkflow.trigger_type,
        trigger_config: newWorkflow.trigger_config,
        input_schema: newWorkflow.input_schema,
        result_schema: newWorkflow.result_schema,
        alias: newWorkflow.alias,
        auth_token: newWorkflow.auth_token
      });
      setNewWorkflow({
        name: '',
        description: '',
        trigger_type: 'manual',
        trigger_config: {
          folderPath: '',
          pattern: '*.*',
          dbType: 'sqlite',
          connectionString: '',
          query: '',
          markAsProcessedQuery: '',
          primaryKey: '',
          intervalMs: 5000,
          type: 'interval',
          intervalMins: 5,
          repeated: 'daily',
          time: '12:00',
          dayOfWeek: 0,
          dayOfMonth: 1,
          layoutDirection: 'horizontal'
        },
        input_schema: '',
        result_schema: '',
        alias: '',
        auth_token: ''
      });
      setShowWorkflowModal(false);
      fetchWorkflows(activeProject.id);
      showToast('Workflow created successfully!', 'success');
    } catch (err: any) {
      console.error('Error creating workflow:', err);
      showToast('Failed to create workflow: ' + err.message, 'error');
    }
  };

  const handleDeleteWorkflow = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    triggerConfirm(
      'Delete Workflow',
      'Are you sure you want to delete this workflow?',
      async () => {
        try {
          await axios.delete(`/api/workflows/${id}`);
          fetchWorkflows(activeProject.id);
          showToast('Workflow deleted successfully.', 'success');
        } catch (err: any) {
          console.error('Error deleting workflow:', err);
          showToast('Failed to delete workflow: ' + err.message, 'error');
        }
      }
    );
  };

  const handleToggleActiveWorkflow = async (workflow: any, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await axios.put(`/api/workflows/${workflow.id}/toggle`);
      fetchWorkflows(activeProject.id);
    } catch (err) {
      console.error('Error toggling workflow active state:', err);
    }
  };

  const handleToggleWorkflowLock = async (w: any, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextLocked = !w.trigger_config?.isLocked;
    // Optimistic update in local list
    setWorkflows(prev => prev.map(wf =>
      wf.id === w.id
        ? { ...wf, trigger_config: { ...(wf.trigger_config || {}), isLocked: nextLocked } }
        : wf
    ));
    try {
      const updatedConfig = { ...(w.trigger_config || {}), isLocked: nextLocked };
      await axios.put(`/api/workflows/${w.id}`, {
        name: w.name,
        description: w.description,
        trigger_type: w.trigger_type,
        trigger_config: updatedConfig,
        input_schema: w.input_schema,
        result_schema: w.result_schema,
        alias: w.alias,
        auth_token: w.auth_token,
        nodes: w.nodes || [],
        edges: w.edges || [],
        createNewVersion: false
      });
      showToast(nextLocked ? `"${w.name}" locked` : `"${w.name}" unlocked`, 'info');
    } catch (err: any) {
      // Revert optimistic update on failure
      setWorkflows(prev => prev.map(wf =>
        wf.id === w.id
          ? { ...wf, trigger_config: { ...(wf.trigger_config || {}), isLocked: !nextLocked } }
          : wf
      ));
      showToast('Failed to toggle lock: ' + (err.response?.data?.error || err.message), 'error');
    }
  };

  const onInitReactFlow = (instance: any) => {
    setReactFlowInstance(instance);
    // Always fitView at a consistent zoom — never restore saved viewport
    setTimeout(() => instance.fitView({ maxZoom: 1.2 }), 100);
  };

  // Node Canvas operations
  const onConnect = useCallback((params: any) => {
    takeHistorySnapshot(nodes, edges);
    // Add modern colored edge lines with arrows
    const newEdge = {
      ...params,
      animated: true,
      style: { stroke: 'var(--accent-light)', strokeWidth: 2 },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: 'var(--accent-light)'
      }
    };
    setEdges((eds) => addEdge(newEdge, eds));
    setIsDirty(true);
  }, [setEdges, nodes, edges, takeHistorySnapshot]);

  const deleteNode = useCallback((nodeId: string) => {
    // Downstream nodes (this node is the source)
    const outgoingEdges = edges.filter(e => e.source === nodeId);
    const childNodeIds = new Set(outgoingEdges.map(e => e.target));
    const childNodes = nodes.filter(n => childNodeIds.has(n.id));

    // Nodes that will become fully orphaned (no remaining incoming edges)
    const orphanedNodes = childNodes.filter(child => {
      const otherIncoming = edges.filter(e => e.target === child.id && e.source !== nodeId);
      return otherIncoming.length === 0;
    });

    // Build warning string
    const warningParts: string[] = [];
    if (childNodes.length > 0) {
      const names = childNodes.map(n => `"${n.data?.label || n.id}"`).join(', ');
      warningParts.push(`⚠️ ${childNodes.length} downstream step${childNodes.length > 1 ? 's' : ''} will lose their incoming connection: ${names}.`);
    }
    if (orphanedNodes.length > 0) {
      const names = orphanedNodes.map(n => `"${n.data?.label || n.id}"`).join(', ');
      warningParts.push(`🔗 ${orphanedNodes.length} step${orphanedNodes.length > 1 ? 's' : ''} will become orphaned (no incoming edges): ${names}.`);
    }
    const warning = warningParts.length > 0 ? warningParts.join('\n') : undefined;

    triggerConfirm(
      'Delete Step',
      'This action cannot be undone. All edges connected to this step will also be removed.',
      () => {
        takeHistorySnapshot(nodes, edges);
        setNodes((nds) => nds.filter((n) => n.id !== nodeId));
        setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
        setSelectedNode(null);
        setIsDirty(true);
        showToast('Step deleted.', 'success');
      },
      'Delete Step',
      'Cancel',
      warning
    );
  }, [setNodes, setEdges, setSelectedNode, triggerConfirm, showToast, nodes, edges, takeHistorySnapshot]);

  // Stable ref wrapper so CustomNode can call deleteNode without stale closure
  const deleteNodeRef = useRef(deleteNode);
  useEffect(() => { deleteNodeRef.current = deleteNode; }, [deleteNode]);
  const stableDeleteNode = useCallback((id: string) => deleteNodeRef.current(id), []);

  // Sync onDelete + isLocked into all node data whenever they change
  useEffect(() => {
    setNodes(nds => nds.map(n => ({
      ...n,
      data: { ...n.data, onDelete: stableDeleteNode, isLocked }
    })));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLocked, stableDeleteNode]);

  const onEdgeClick = useCallback((_: any, edge: any) => {
    triggerConfirm(
      'Delete Connection',
      `Do you want to delete the connection from "${edge.source}" to "${edge.target}"?`,
      () => {
        takeHistorySnapshot(nodes, edges);
        setEdges((eds) => eds.filter((e) => e.id !== edge.id));
        setIsDirty(true);
        showToast('Connection deleted successfully.', 'success');
      }
    );
  }, [setEdges, triggerConfirm, showToast, nodes, edges, takeHistorySnapshot]);

  // Adding Custom nodes onto the screen
  const addNodeToCanvas = (nodeType: string) => {
    takeHistorySnapshot(nodes, edges);
    const id = `${nodeType}_${Date.now().toString().slice(-4)}`;
    
    // Default configs for node types
    let config: any = {};
    if (nodeType === 'api' || nodeType === 'auth') {
      config = { url: '', method: 'GET', authType: 'none' };
    } else if (nodeType === 'db_sp') {
      config = { dbType: 'sqlite', connectionString: '', query: '', isStoredProcedure: false };
    } else if (nodeType === 'condition') {
      config = { expression: '' };
    } else if (nodeType === 'loop') {
      config = { arrayExpression: '' };
    } else if (nodeType === 'script') {
      config = { language: 'javascript', code: '' };
    } else if (nodeType === 'wait') {
      config = { expression: '10', minWaitSeconds: '1', maxWaitSeconds: '300' };
    }

    const nameMap: any = {
      api: 'API Request',
      db_sp: 'Stored Procedure / DB',
      condition: 'Decision Check',
      loop: 'Loop Iterator',
      auth: 'Authorize Service',
      script: 'Custom Script',
      wait: 'Wait / Delay'
    };

    const newNode = {
      id,
      type: 'customNode',
      position: { 
        x: 100 + Math.random() * 200, 
        y: 100 + Math.random() * 150 
      },
      data: { 
        label: nameMap[nodeType] || 'Step Action',
        alias: id,
        type: nodeType, 
        config,
        handleDirection: 'vertical',
        onDelete: stableDeleteNode,
        isLocked
      },
      style: { width: 170, height: 100 }
    };

    setNodes((nds) => nds.concat(newNode));
    setIsDirty(true);
  };

  // Drag and drop retained for canvas onDrop handler
  // @ts-ignore – retained for drag-to-canvas feature
  const onDragStart = (event: React.DragEvent, nodeType: string) => {
    event.dataTransfer.setData('application/reactflow', nodeType);
    event.dataTransfer.effectAllowed = 'move';
  };

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();

      const type = event.dataTransfer.getData('application/reactflow');
      if (typeof type === 'undefined' || !type) return;

      const position = reactFlowInstance?.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      }) || { x: 100, y: 100 };

      const id = `${type}_${Date.now().toString().slice(-4)}`;
      const nameMap: any = {
        api: 'API Request',
        db_sp: 'Stored Procedure / DB',
        condition: 'Decision Check',
        loop: 'Loop Iterator',
        auth: 'Authorize Service',
        script: 'Custom Script',
        wait: 'Wait / Delay'
      };

      // Default configs
      let config: any = {};
      if (type === 'api' || type === 'auth') {
        config = { url: '', method: 'GET', authType: 'none' };
      } else if (type === 'db_sp') {
        config = { dbType: 'sqlite', connectionString: '', query: '', isStoredProcedure: false };
      } else if (type === 'condition') {
        config = { expression: '' };
      } else if (type === 'loop') {
        config = { arrayExpression: '' };
      } else if (type === 'script') {
        config = { language: 'javascript', code: '' };
      } else if (type === 'wait') {
        config = { expression: '10', minWaitSeconds: '1', maxWaitSeconds: '300' };
      }

      const newNode = {
        id,
        type: 'customNode',
        position,
        data: { 
          label: nameMap[type] || 'Step Action', 
          alias: id,
          type, 
          config,
          handleDirection: 'vertical',
          onDelete: stableDeleteNode,
          isLocked
        },
        style: { width: 170, height: 100 }
      };

      takeHistorySnapshot(nodes, edges);
      setNodes((nds) => nds.concat(newNode));
      setIsDirty(true);
    },
    [reactFlowInstance, nodes, edges, activeWorkflow, takeHistorySnapshot]
  );

  const saveCanvas = async () => {
    if (!activeWorkflow) return;
    setShowSaveVersionModal(true);
  };

  const saveCanvasSilently = async (createNewVersion: boolean = false) => {
    if (!activeWorkflow) return;

    // Validate Step Alias uniqueness across all nodes
    const duplicateAliases = nodes.filter((n, idx) => {
      const aliasVal = (n.data.alias || n.id).trim();
      return nodes.findIndex(other => (other.data.alias || other.id).trim() === aliasVal) !== idx;
    });
    if (duplicateAliases.length > 0) {
      const firstDup = duplicateAliases[0].data.alias || duplicateAliases[0].id;
      showToast(`Cannot save: Duplicate Step Alias "${firstDup}" is in use by another step.`, "error");
      throw new Error(`Duplicate Step Alias "${firstDup}"`);
    }

    const currentViewport = reactFlowInstance ? reactFlowInstance.getViewport() : null;
    const updatedTriggerConfig = {
      ...(activeWorkflow.trigger_config || {}),
      isLocked,
      viewport: currentViewport || activeWorkflow.trigger_config?.viewport
    };

    const res = await axios.put(`/api/workflows/${activeWorkflow.id}`, {
      name: activeWorkflow.name,
      description: activeWorkflow.description,
      trigger_type: activeWorkflow.trigger_type,
      trigger_config: updatedTriggerConfig,
      input_schema: activeWorkflow.input_schema,
      result_schema: activeWorkflow.result_schema,
      alias: activeWorkflow.alias,
      auth_token: activeWorkflow.auth_token,
      nodes,
      edges,
      createNewVersion
    });
    setActiveWorkflow(res.data);
    setIsDirty(false);
  };

  const executeSaveCanvas = async (createNewVersion: boolean) => {
    if (!activeWorkflow) return;
    try {
      await saveCanvasSilently(createNewVersion);
      setShowSaveVersionModal(false);
      showToast(createNewVersion ? 'New version saved successfully!' : 'Workflow overwritten successfully!', 'success');
      
      if (postSaveAction) {
        const action = postSaveAction;
        setPostSaveAction(null);
        action();
      }
    } catch (err: any) {
      console.error('Error saving workflow:', err);
      showToast('Failed to save workflow: ' + err.message, 'error');
    }
  };

  const runTestWorkflow = async () => {
    if (!activeWorkflow) return;
    if (isDirty) {
      setShowRunWarningModal(true);
    } else {
      executeRunFlow();
    }
  };

  const handleRunWorkflowDirect = async (w: any, e: React.MouseEvent) => {
    e.stopPropagation();
    if (w.active !== 1) {
      showToast(`"${w.name}" is inactive — activate it first.`, 'error');
      return;
    }
    try {
      const headers = currentUser?.sso_token ? { Authorization: `Bearer ${currentUser.sso_token}` } : undefined;
      const res = await axios.post(`/api/workflows/${w.id}/trigger`, {}, { headers });
      showToast(`"${w.name}" triggered successfully!`, 'success');
      setActiveWorkflow(w);
      handleViewRunInspector(res.data.runId);
    } catch (err: any) {
      showToast('Error triggering run: ' + (err.response?.data?.error || err.message), 'error');
    }
  };

  const executeRunFlow = async () => {
    if (!activeWorkflow) return;
    try {
      const headers = currentUser?.sso_token ? { Authorization: `Bearer ${currentUser.sso_token}` } : undefined;
      const res = await axios.post(`/api/workflows/${activeWorkflow.id}/trigger`, {}, { headers });
      showToast('Manual execution triggered successfully!', 'success');
      handleViewRunInspector(res.data.runId);
    } catch (err: any) {
      console.error('Failed to run test:', err);
      showToast('Error triggering run: ' + (err.response?.data?.error || err.message), 'error');
    }
  };

  const handleDuplicateWorkflow = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await axios.post(`/api/workflows/${id}/duplicate`);
      showToast(`Duplicated "${res.data.name}" successfully!`, 'success');
      if (activeProject) {
        fetchWorkflows(activeProject.id);
      }
    } catch (err: any) {
      console.error('Error duplicating workflow:', err);
      showToast('Failed to duplicate workflow: ' + (err.response?.data?.error || err.message), 'error');
    }
  };

  const handleConfiguratorChange = (nodeId: string, updatedConfig: any, label: string, alias?: string) => {
    takeHistorySnapshot(nodes, edges);
    setNodes((nds) =>
      nds.map((node) => {
        if (node.id === nodeId) {
          return {
            ...node,
            data: {
              ...node.data,
              label,
              alias: alias !== undefined ? alias : (node.data.alias || node.id),
              config: updatedConfig
            }
          };
        }
        return node;
      })
    );

    // Keep active selected node in sync
    setSelectedNode((curr: any) => {
      if (curr?.id === nodeId) {
        return {
          ...curr,
          data: {
            ...curr.data,
            label,
            alias: alias !== undefined ? alias : (curr.data.alias || curr.id),
            config: updatedConfig
          }
        };
      }
      return curr;
    });
    setIsDirty(true);
  };

  // Node selection triggers config sidebar drawer
  const onNodeClick = useCallback((_e: any, flowNode: any) => {
    if (page === 'editor') {
      setSelectedNode(flowNode);
    } else if (page === 'inspector') {
      const nodeExec = nodeExecutions.find((ex: any) => ex.node_id === flowNode.id);
      setSelectedInspectorNode({
        flowNode,
        execution: nodeExec
      });
    }
  }, [page, nodeExecutions]);

  // Keep selected inspector node in sync with polled nodeExecutions
  useEffect(() => {
    if (page === 'inspector' && selectedInspectorNode) {
      const latestExec = nodeExecutions.find((ex: any) => ex.node_id === selectedInspectorNode.flowNode.id);
      if (JSON.stringify(latestExec) !== JSON.stringify(selectedInspectorNode.execution)) {
        setSelectedInspectorNode((prev: any) => {
          if (!prev) return null;
          return {
            ...prev,
            execution: latestExec
          };
        });
      }
    }
  }, [nodeExecutions, selectedInspectorNode, page]);

  // Poll execution logs real-time if status is running
  useEffect(() => {
    let interval: any = null;
    if (page === 'inspector' && activeRunId && inspectorRun?.status === 'running') {
      interval = setInterval(() => {
        fetchRunDetails(activeRunId);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [page, activeRunId, inspectorRun]);

  const filteredProjects = projects
    .filter(p => 
      p.name.toLowerCase().includes(projectSearch.toLowerCase()) || 
      (p.description || '').toLowerCase().includes(projectSearch.toLowerCase())
    )
    .sort((a, b) => {
      if (projectSort === 'name-asc') {
        return a.name.localeCompare(b.name);
      } else if (projectSort === 'name-desc') {
        return b.name.localeCompare(a.name);
      } else if (projectSort === 'created-asc') {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      } else if (projectSort === 'created-desc') {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      } else if (projectSort === 'updated-asc') {
        return new Date(a.updated_at || 0).getTime() - new Date(b.updated_at || 0).getTime();
      } else if (projectSort === 'updated-desc') {
        return new Date(b.updated_at || 0).getTime() - new Date(a.updated_at || 0).getTime();
      } else if (projectSort === 'status-asc') {
        return (a.active || 0) - (b.active || 0);
      } else if (projectSort === 'status-desc') {
        return (b.active || 0) - (a.active || 0);
      }
      return 0;
    });

  if (!currentUser) {
    return (
      <div className={`app-container ${isLightTheme ? 'light-theme' : ''}`} style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        background: 'var(--bg-main)',
        minHeight: '100vh',
        width: '100vw'
      }}>
        <div className="glass" style={{ 
          width: '400px', 
          padding: '40px', 
          borderRadius: '24px', 
          border: '1px solid var(--border-color)',
          boxShadow: '0 20px 40px rgba(0,0,0,0.3)',
          display: 'flex',
          flexDirection: 'column',
          gap: '24px'
        }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              background: 'var(--accent-glow)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px auto',
              border: '1px solid var(--accent-light)'
            }}>
              <Activity size={24} color="var(--accent-light)" />
            </div>
            <h2 style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '8px' }}>
              FlowOrchestra SSO
            </h2>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Sign in to manage database workflows & environments
            </p>
          </div>

          <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '6px', fontWeight: 600 }}>
                Username / Service Account
              </label>
              <input 
                type="text" 
                className="form-input" 
                placeholder="e.g. admin, dev_user, service_acc"
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                style={{ width: '100%', height: '40px' }}
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '6px', fontWeight: 600 }}>
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <input 
                  type={showLoginPwd ? 'text' : 'password'}
                  className="form-input" 
                  placeholder="Enter your password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  style={{ width: '100%', height: '40px', paddingRight: '44px' }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPwd(v => !v)}
                  title={showLoginPwd ? 'Hide password' : 'Show password'}
                  style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', padding: '4px' }}
                >
                  {showLoginPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {loginError && (
              <div style={{ 
                background: 'rgba(239,68,68,0.1)', 
                border: '1px solid rgba(239,68,68,0.3)', 
                color: 'var(--danger)', 
                padding: '10px 14px', 
                borderRadius: '8px', 
                fontSize: '0.8rem',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                <AlertCircle size={16} />
                <span>{loginError}</span>
              </div>
            )}

            <button 
              type="submit" 
              className="btn btn-primary" 
              style={{ width: '100%', height: '42px', justifyContent: 'center', fontWeight: 600, fontSize: '0.9rem', marginTop: '8px' }}
              disabled={loginLoading}
            >
              {loginLoading ? 'Authenticating...' : 'Sign In'}
            </button>
          </form>

          <div style={{ 
            fontSize: '0.72rem', 
            color: 'var(--text-dark)', 
            textAlign: 'center', 
            borderTop: '1px solid var(--border-color)', 
            paddingTop: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px'
          }}>
            <div><strong>Identity Providers (Local / Active Directory):</strong></div>
            <div>• admin / admin123 (Full privileges)</div>
            <div>• service_acc / service123 (Service privileges)</div>
            <div>• dev_user / dev123 (User DB privileges)</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`app-container ${isLightTheme ? 'light-theme' : ''}`}>
      {/* Sidebar Navigation */}
      <div 
        className="sidebar" 
        style={{ 
          width: sidebarCollapsed ? '58px' : '220px', 
          transition: 'width 0.22s cubic-bezier(0.4,0,0.2,1)',
          overflowX: 'hidden',
          flexShrink: 0
        }}
      >
        {/* ── Logo + Collapse ──────────────────────────────────────────── */}
        <div className="logo-container" style={{ 
          justifyContent: sidebarCollapsed ? 'center' : 'space-between',
          padding: sidebarCollapsed ? '16px 0' : undefined,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <div className="logo-icon">
              <Activity size={18} color="#fff" />
            </div>
            {!sidebarCollapsed && <span className="logo-text">FlowOrchestra</span>}
          </div>
          {!sidebarCollapsed && (
            <button
              className="sidebar-collapse-btn"
              onClick={() => { setSidebarCollapsed(true); savePreference('sidebarCollapsed', true); }}
              title="Collapse sidebar"
            >
              <ChevronLeft size={13} />
            </button>
          )}
        </div>

        {/* ── Expand button (collapsed state only) ─────────────────────── */}
        {sidebarCollapsed && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '6px 0 4px' }}>
            <button
              className="sidebar-collapse-btn"
              onClick={() => { setSidebarCollapsed(false); savePreference('sidebarCollapsed', false); }}
              title="Expand sidebar"
              style={{ width: '30px', height: '30px' }}
            >
              <ChevronRight size={13} />
            </button>
          </div>
        )}

        {/* ── Scrollable nav body ───────────────────────────────────────── */}
        <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', display: 'flex', flexDirection: 'column' }}>

          {/* Main nav section */}
          {!sidebarCollapsed && <div className="sidebar-section-label">Main</div>}
          {sidebarCollapsed && <div style={{ height: '8px' }} />}

          <ul className="nav-list" style={{ padding: sidebarCollapsed ? '0 6px' : '0 8px' }}>
            <li 
              className={`nav-item ${page === 'projects' ? 'active' : ''}`}
              style={{ justifyContent: sidebarCollapsed ? 'center' : 'flex-start', padding: sidebarCollapsed ? '10px' : '9px 12px' }}
              onClick={() => { setPage('projects'); setActiveProject(null); setActiveWorkflow(null); }}
              title={sidebarCollapsed ? 'All Projects' : undefined}
            >
              <Folder size={15} style={{ flexShrink: 0 }} />
              {!sidebarCollapsed && <span>All Projects</span>}
            </li>

            <li 
              className={`nav-item ${page === 'runs' && !activeWorkflow ? 'active' : ''}`}
              style={{ justifyContent: sidebarCollapsed ? 'center' : 'flex-start', padding: sidebarCollapsed ? '10px' : '9px 12px' }}
              onClick={() => { setActiveWorkflow(null); setRunsPage(1); setRunSearch(''); setPage('runs'); }}
              title={sidebarCollapsed ? 'Global Runs Log' : undefined}
            >
              <History size={15} style={{ flexShrink: 0 }} />
              {!sidebarCollapsed && <span>Global Runs Log</span>}
            </li>

            {currentUser?.role === 'admin' && (
              <li
                className={`nav-item ${page === 'admin' ? 'active' : ''}`}
                style={{ justifyContent: sidebarCollapsed ? 'center' : 'flex-start', padding: sidebarCollapsed ? '10px' : '9px 12px' }}
                onClick={() => setPage('admin')}
                title={sidebarCollapsed ? 'Admin Panel' : undefined}
              >
                <ShieldAlert size={15} style={{ flexShrink: 0 }} />
                {!sidebarCollapsed && <span>Admin Panel</span>}
              </li>
            )}
          </ul>

          {/* Hierarchy section — active project + workflows */}
          {activeProject && (
            <>
              {!sidebarCollapsed && <div className="sidebar-divider" />}
              {!sidebarCollapsed && <div className="sidebar-section-label">Workspace</div>}
              {sidebarCollapsed && <div style={{ height: '6px' }} />}

              <ul className="nav-list" style={{ padding: sidebarCollapsed ? '0 6px' : '0 8px' }}>

                {/* ── Collapsed: single project icon that opens a popover ── */}
                {sidebarCollapsed && (
                  <li style={{ listStyle: 'none', position: 'relative' }}>
                    <div
                      className={`nav-item ${page === 'workflows' || (activeWorkflow && (page === 'editor' || page === 'runs' || page === 'workflow_settings')) ? 'active' : ''}`}
                      style={{ justifyContent: 'center', padding: '10px', position: 'relative' }}
                      onClick={() => setWorkspacePopoverOpen(v => !v)}
                      title={activeProject.name}
                    >
                      <Folder size={15} color="var(--accent-light)" style={{ flexShrink: 0 }} />
                      {/* Active indicator dot */}
                      {activeWorkflow && (
                        <div style={{
                          position: 'absolute', top: '6px', right: '6px',
                          width: '5px', height: '5px', borderRadius: '50%',
                          background: 'var(--accent-light)',
                        }} />
                      )}
                    </div>

                    {/* Popover flyout */}
                    {workspacePopoverOpen && (
                      <>
                        {/* Backdrop to close on outside click */}
                        <div
                          style={{ position: 'fixed', inset: 0, zIndex: 49 }}
                          onClick={() => setWorkspacePopoverOpen(false)}
                        />
                        <div className="sidebar-popover">
                          {/* Popover header */}
                          <div className="sidebar-popover-header">
                            <Folder size={13} color="var(--accent-light)" />
                            <span style={{ fontWeight: 700, color: 'var(--accent-light)', fontSize: '0.8rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {activeProject.name}
                            </span>
                            <button
                              className="sidebar-popover-view-btn"
                              onClick={() => { setPage('workflows'); setActiveWorkflow(null); setWorkspacePopoverOpen(false); }}
                              title="Open workflows list"
                            >
                              <ExternalLink size={11} />
                            </button>
                          </div>

                          {/* Workflow list */}
                          <div className="sidebar-popover-body">
                            {workflows.length === 0 && (
                              <div style={{ padding: '12px 14px', fontSize: '0.75rem', color: 'var(--text-dark)', fontStyle: 'italic' }}>
                                No workflows yet
                              </div>
                            )}
                            <div style={{ borderLeft: '1px solid var(--border-color)', margin: '4px 0 4px 14px' }}>
                            {workflows.map((w) => {
                              const isSelected = activeWorkflow?.id === w.id;
                              return (
                                <div key={w.id} style={{ position: 'relative', paddingLeft: '14px' }}>
                                  {/* horizontal branch */}
                                  <div style={{ position: 'absolute', left: 0, top: '50%', width: '14px', height: '1px', background: 'var(--border-color)' }} />
                                  <div
                                    className={`sidebar-popover-item ${isSelected ? 'active' : ''}`}
                                    onClick={() => { handleSelectWorkflow(w); }}
                                  >
                                    {/* Status dot */}
                                    <div style={{
                                      width: '7px', height: '7px', borderRadius: '50%', flexShrink: 0,
                                      background: w.active === 1 ? 'var(--success)' : 'var(--danger)',
                                      boxShadow: w.active === 1 ? '0 0 5px var(--success)' : '0 0 4px var(--danger-glow)',
                                      opacity: w.active === 1 ? 1 : 0.7,
                                    }} />
                                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                      color: w.active !== 1 ? 'var(--text-dark)' : undefined }}>
                                      {w.name}
                                    </span>
                                    {w.active !== 1 && (
                                      <span style={{ fontSize: '0.6rem', color: 'var(--text-dark)', textTransform: 'uppercase', flexShrink: 0 }}>off</span>
                                    )}
                                    <span style={{ fontSize: '0.62rem', color: 'var(--text-dark)', textTransform: 'uppercase', flexShrink: 0 }}>
                                      {w.trigger_type.replace('_', ' ')}
                                    </span>
                                  </div>

                                  {/* Sub-actions when this workflow is selected */}
                                  {isSelected && (
                                    <div className="sidebar-popover-sub">
                                      <div
                                        className={`sidebar-popover-subitem ${page === 'editor' ? 'active' : ''}`}
                                        onClick={() => { setPage('editor'); setWorkspacePopoverOpen(false); }}
                                      >
                                        <Play size={10} />
                                        <span>Canvas</span>
                                      </div>
                                      <div
                                        className={`sidebar-popover-subitem ${page === 'runs' ? 'active' : ''}`}
                                        onClick={() => { setActiveWorkflow(w); setRunsPage(1); setRunSearch(''); setPage('runs'); setWorkspacePopoverOpen(false); }}
                                      >
                                        <History size={10} />
                                        <span>Runs</span>
                                      </div>
                                      <div
                                        className={`sidebar-popover-subitem ${page === 'workflow_settings' ? 'active' : ''}`}
                                        onClick={() => { setEditingConfigWf({ ...w }); setPage('workflow_settings'); setWorkspacePopoverOpen(false); }}
                                      >
                                        <Settings size={10} />
                                        <span>Settings</span>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </li>
                )}

                {/* ── Expanded: project row ────────────────────────────── */}
                {!sidebarCollapsed && (
                  <li
                    className={`nav-item ${page === 'workflows' ? 'active' : ''}`}
                    style={{ padding: '9px 12px' }}
                    onClick={() => { setPage('workflows'); setActiveWorkflow(null); }}
                  >
                    <Folder size={14} color="var(--accent-light)" style={{ flexShrink: 0 }} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '0.82rem', fontWeight: 600, color: 'var(--accent-light)' }}>
                      {activeProject.name}
                    </span>
                  </li>
                )}

                {/* ── Expanded: workflow items ─────────────────────────── */}
                {!sidebarCollapsed && (
                  <div className="sidebar-tree-trunk">
                    {workflows.map((w) => {
                      const isSelected = activeWorkflow?.id === w.id;
                      return (
                        <div key={w.id} className="sidebar-tree-leaf">
                          <div
                            className={`nav-item ${isSelected && page !== 'runs' && page !== 'workflow_settings' ? 'active' : ''}`}
                            style={{ fontSize: '0.8rem', padding: '7px 10px', display: 'flex', alignItems: 'center', gap: '7px' }}
                            onClick={() => handleSelectWorkflow(w)}
                          >
                            {/* Active/inactive status dot */}
                            <div style={{
                              width: '7px', height: '7px', borderRadius: '50%', flexShrink: 0,
                              background: w.active === 1 ? 'var(--success)' : 'var(--danger)',
                              boxShadow: w.active === 1 ? '0 0 5px var(--success)' : '0 0 4px var(--danger-glow)',
                              opacity: w.active === 1 ? 1 : 0.7,
                            }} />
                            <span style={{
                              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1,
                              color: w.active === 1 ? undefined : 'var(--text-dark)'
                            }}>
                              {w.name}
                            </span>
                          </div>

                          {isSelected && (
                            <div className="sidebar-subtree-trunk">
                              <div className="sidebar-subtree-leaf">
                                <div className={`nav-item-sub ${page === 'editor' ? 'active' : ''}`} onClick={() => setPage('editor')}>
                                  <Play size={11} style={{ flexShrink: 0 }} /><span>Canvas</span>
                                </div>
                              </div>
                              <div className="sidebar-subtree-leaf">
                                <div className={`nav-item-sub ${page === 'runs' ? 'active' : ''}`} onClick={() => { setActiveWorkflow(w); setRunsPage(1); setRunSearch(''); setPage('runs'); }}>
                                  <History size={11} style={{ flexShrink: 0 }} /><span>Runs</span>
                                </div>
                              </div>
                              <div className="sidebar-subtree-leaf">
                                <div className={`nav-item-sub ${page === 'workflow_settings' ? 'active' : ''}`} onClick={() => { setEditingConfigWf({ ...w }); setPage('workflow_settings'); }}>
                                  <Settings size={11} style={{ flexShrink: 0 }} /><span>Settings</span>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {workflows.length === 0 && (
                      <div className="sidebar-tree-leaf" style={{ padding: '6px 10px', fontSize: '0.75rem', color: 'var(--text-dark)', fontStyle: 'italic' }}>
                        No workflows yet
                      </div>
                    )}
                  </div>
                )}
              </ul>
            </>
          )}
        </div>

        {/* ── User profile footer ───────────────────────────────────────── */}
        {currentUser && (
          <div className="sidebar-user-card" style={{ 
            flexDirection: sidebarCollapsed ? 'column' : 'row',
            justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
            padding: sidebarCollapsed ? '10px 0' : undefined,
            gap: sidebarCollapsed ? '6px' : '10px'
          }}>
            <div
              className="sidebar-avatar"
              style={{ borderRadius: sidebarCollapsed ? '10px' : '8px' }}
              title={`${currentUser.display_name || currentUser.username} · ${currentUser.role}`}
              onClick={() => { setProfileDisplayName(currentUser.display_name || currentUser.username); setPage('profile'); }}
            >
              {currentUser.username.substring(0, 2).toUpperCase()}
            </div>

            {!sidebarCollapsed && (
              <div 
                className="sidebar-user-info"
                onClick={() => { setProfileDisplayName(currentUser.display_name || currentUser.username); setPage('profile'); }}
                title="View profile"
              >
                <div className="sidebar-user-name">
                  {currentUser.display_name || currentUser.username}
                </div>
                <div className="sidebar-user-role">{currentUser.role}</div>
              </div>
            )}

            <button 
              className="sidebar-signout-btn"
              onClick={() => {
                localStorage.removeItem('orchestrator_user');
                localStorage.removeItem('orchestrator_token');
                setCurrentUser(null);
                setAuthToken(null);
                showToast('Signed out successfully.', 'info');
              }}
              title="Sign out"
            >
              <Lock size={13} />
            </button>
          </div>
        )}
      </div>

      {/* Main Page Area */}
      <div className="main-content">
        
        {/* User Profile Page */}
        {page === 'profile' && currentUser && (
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>

            <div className="top-header">
              <div className="page-title-area" style={{ flexDirection: 'row', alignItems: 'center', gap: '12px' }}>
                <button className="btn btn-secondary" style={{ padding: '8px' }} onClick={() => setPage('projects')}>
                  <ArrowLeft size={16} />
                </button>
                <div>
                  <h1 className="page-title">My Profile</h1>
                  <span className="page-subtitle">@{currentUser.username} &middot; <span style={{ textTransform: 'capitalize' }}>{currentUser.role}</span></span>
                </div>
              </div>
            </div>

            {/* Body content */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '24px 32px', display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '900px', width: '100%', margin: '0 auto', boxSizing: 'border-box' }}>

              {/* Profile Details Card */}
              <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
                <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main)' }}>Profile Details</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px' }}>Update your display name and view account info</div>
                </div>
                {/* Card body */}
                <div className="form-grid-2col" style={{ padding: '24px', gap: '18px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '7px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Username</label>
                    <input className="form-input" value={currentUser.username} disabled style={{ opacity: 0.5, cursor: 'not-allowed', fontSize: '0.88rem' }} />
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '4px' }}>Cannot be changed</div>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '7px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Display Name</label>
                    <input
                      className="form-input"
                      placeholder={currentUser.username}
                      value={profileDisplayName}
                      onChange={e => setProfileDisplayName(e.target.value)}
                      style={{ fontSize: '0.88rem' }}
                    />
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '4px' }}>Shown in the sidebar and profile header</div>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '7px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Account Role</label>
                    <input className="form-input" value={currentUser.role} disabled style={{ opacity: 0.5, cursor: 'not-allowed', textTransform: 'capitalize', fontSize: '0.88rem' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '7px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>SSO / DB Token</label>
                    <div style={{ position: 'relative' }}>
                      <input
                        className="form-input"
                        type={profileShowToken ? 'text' : 'password'}
                        value={currentUser.sso_token || '—'}
                        readOnly
                        style={{ width: '100%', opacity: 0.7, cursor: 'default', paddingRight: '44px', fontFamily: profileShowToken ? 'monospace' : undefined, fontSize: '0.85rem', boxSizing: 'border-box' }}
                      />
                      <button type="button" onClick={() => setProfileShowToken(v => !v)} title={profileShowToken ? 'Hide token' : 'Reveal token'}
                        style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', padding: '4px' }}>
                        {profileShowToken ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '4px' }}>Used for integrated database authentication</div>
                  </div>
                </div>
              </div>

              {/* Theme Preference Card */}
              <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
                <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main)' }}>Theme Preference</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px' }}>Synced to your account across sessions</div>
                  </div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Currently: {isLightTheme ? 'Light' : 'Dark'} Mode</span>
                </div>
                <div className="form-grid-2col" style={{ padding: '24px', gap: '14px' }}>
                  {([
                    { key: 'dark' as const, label: 'Dark Mode', sub: 'Easy on the eyes — ideal for long sessions', previewBg: 'linear-gradient(160deg,#0d1117 0%,#161b22 50%,#1c2128 100%)', previewDot: '#6366f1', icon: <Moon size={20} color="#a78bfa" /> },
                    { key: 'light' as const, label: 'Light Mode', sub: 'Clean and minimal — great for bright environments', previewBg: 'linear-gradient(160deg,#f8fafc 0%,#e8edf5 50%,#dde3ee 100%)', previewDot: '#6366f1', icon: <Sun size={20} color="#f59e0b" /> },
                  ]).map(opt => {
                    const active = (isLightTheme ? 'light' : 'dark') === opt.key;
                    return (
                      <button key={opt.key} onClick={() => { const isLight = opt.key === 'light'; setIsLightTheme(isLight); saveThemeToServer(isLight); }}
                        style={{
                          all: 'unset', cursor: 'pointer', borderRadius: '14px', overflow: 'hidden',
                          border: `2px solid ${active ? '#6366f1' : 'var(--border-color)'}`,
                          background: active ? 'rgba(99,102,241,0.09)' : 'var(--card-bg)',
                          transition: 'all 0.2s ease',
                          display: 'flex', flexDirection: 'column',
                          boxShadow: active ? '0 0 0 3px rgba(99,102,241,0.18)' : 'none'
                        }}>
                        {/* Preview strip */}
                        <div style={{ height: '72px', background: opt.previewBg, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                          <div style={{ width: '24px', height: '24px', borderRadius: '6px', background: 'rgba(99,102,241,0.4)' }} />
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                            <div style={{ width: '60px', height: '7px', borderRadius: '4px', background: opt.key === 'dark' ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.15)' }} />
                            <div style={{ width: '40px', height: '7px', borderRadius: '4px', background: opt.key === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)' }} />
                          </div>
                          {opt.icon}
                        </div>
                        {/* Label */}
                        <div style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <div>
                            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)' }}>{opt.label}</div>
                            <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)', marginTop: '2px' }}>{opt.sub}</div>
                          </div>
                          <div style={{
                            width: '18px', height: '18px', borderRadius: '50%', flexShrink: 0,
                            border: `2px solid ${active ? '#6366f1' : 'var(--border-color)'}`,
                            background: active ? '#6366f1' : 'transparent',
                            display: 'flex', alignItems: 'center', justifyContent: 'center'
                          }}>
                            {active && <div style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#fff' }} />}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Change Password Card */}
              <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
                <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main)' }}>Change Password</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px' }}>Leave blank to keep your current password</div>
                </div>
                <div style={{ padding: '24px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '7px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Current Password</label>
                      <div style={{ position: 'relative' }}>
                        <input className="form-input" type={profileShowPwd ? 'text' : 'password'} placeholder="Enter current password"
                          value={profileCurrentPwd} onChange={e => setProfileCurrentPwd(e.target.value)}
                          autoComplete="current-password" style={{ fontSize: '0.88rem', paddingRight: '44px' }} />
                        <button type="button" onClick={() => setProfileShowPwd(v => !v)} title={profileShowPwd ? 'Hide' : 'Show'}
                          style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', padding: '4px' }}>
                          {profileShowPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '7px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>New Password</label>
                      <div style={{ position: 'relative' }}>
                        <input className="form-input" type={profileShowPwd ? 'text' : 'password'} placeholder="Min. 6 characters"
                          value={profileNewPwd} onChange={e => setProfileNewPwd(e.target.value)}
                          autoComplete="new-password" style={{ fontSize: '0.88rem', paddingRight: '44px' }} />
                        <button type="button" onClick={() => setProfileShowPwd(v => !v)} title={profileShowPwd ? 'Hide' : 'Show'}
                          style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', padding: '4px' }}>
                          {profileShowPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '7px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Confirm Password</label>
                      <div style={{ position: 'relative' }}>
                        <input className="form-input" type={profileShowPwd ? 'text' : 'password'} placeholder="Re-enter new password"
                          value={profileConfirmPwd} onChange={e => setProfileConfirmPwd(e.target.value)}
                          autoComplete="new-password"
                          style={{ fontSize: '0.88rem', paddingRight: '44px', borderColor: profileNewPwd && profileConfirmPwd && profileNewPwd !== profileConfirmPwd ? '#ef4444' : undefined }} />
                        <button type="button" onClick={() => setProfileShowPwd(v => !v)} title={profileShowPwd ? 'Hide' : 'Show'}
                          style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', padding: '4px' }}>
                          {profileShowPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      </div>
                    </div>
                  </div>
                  {profileNewPwd && profileConfirmPwd && profileNewPwd !== profileConfirmPwd && (
                    <div style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '7px', color: '#ef4444', fontSize: '0.79rem', background: 'rgba(239,68,68,0.08)', padding: '8px 12px', borderRadius: '8px', border: '1px solid rgba(239,68,68,0.2)' }}>
                      <AlertCircle size={14} /> Passwords do not match — please check and re-enter
                    </div>
                  )}
                  {profileNewPwd && profileConfirmPwd && profileNewPwd === profileConfirmPwd && profileNewPwd.length >= 6 && (
                    <div style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '7px', color: '#34d399', fontSize: '0.79rem', background: 'rgba(52,211,153,0.08)', padding: '8px 12px', borderRadius: '8px', border: '1px solid rgba(52,211,153,0.2)' }}>
                      <CheckCircle size={14} /> Passwords match
                    </div>
                  )}
                </div>
              </div>

              {/* ── Action Bar ── */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '12px', padding: '4px 0 24px' }}>
                <button className="btn btn-secondary" onClick={() => setPage('projects')} style={{ fontSize: '0.85rem' }}>
                  Discard Changes
                </button>
                <button className="btn btn-primary" onClick={handleSaveProfile} disabled={profileSaving}
                  style={{ minWidth: '150px', fontSize: '0.85rem', background: 'linear-gradient(135deg, #6366f1, #a855f7)', border: 'none', boxShadow: '0 4px 14px rgba(99,102,241,0.4)' }}>
                  {profileSaving
                    ? <><RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} /> Saving...</>
                    : <><Save size={14} /> Save Changes</>
                  }
                </button>
              </div>

            </div>
          </div>
        )}

        {/* Admin Panel Page */}
        {page === 'admin' && currentUser?.role === 'admin' && (
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>

            <div className="top-header">
              <div className="page-title-area" style={{ flexDirection: 'row', alignItems: 'center', gap: '12px' }}>
                <button className="btn btn-secondary" style={{ padding: '8px' }} onClick={() => setPage('projects')}>
                  <ArrowLeft size={16} />
                </button>
                <div>
                  <h1 className="page-title">Admin Panel</h1>
                  <span className="page-subtitle">Manage users, permissions and system activity</span>
                </div>
              </div>
              {adminActiveTab === 'users' && (
                <button className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                  onClick={() => { setNewUserForm({ username: '', password: '', role: 'user', display_name: '', sso_token: '' }); setShowAddUserModal(true); }}>
                  <Plus size={16} /> Add User
                </button>
              )}
            </div>

            {/* Tab Bar */}
            <div style={{ display: 'flex', gap: '0', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-secondary)', paddingLeft: '24px' }}>
              {([
                { key: 'users', label: 'Users' },
              ] as const).map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setAdminActiveTab(tab.key)}
                  style={{
                    padding: '10px 20px',
                    fontSize: '0.83rem',
                    fontWeight: adminActiveTab === tab.key ? 700 : 500,
                    color: adminActiveTab === tab.key ? 'var(--accent-light)' : 'var(--text-muted)',
                    background: 'none',
                    border: 'none',
                    borderBottom: adminActiveTab === tab.key ? '2px solid var(--accent-light)' : '2px solid transparent',
                    cursor: 'pointer',
                    transition: 'color 0.15s ease',
                    marginBottom: '-1px'
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '24px 32px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {adminActiveTab === 'users' && (
                <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                  {/* Toolbar */}
                  <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      className="form-input"
                      style={{ width: '220px', height: '32px', fontSize: '0.8rem', padding: '4px 10px' }}
                      placeholder="Search users..."
                      value={adminUserSearch}
                      onChange={e => setAdminUserSearch(e.target.value)}
                    />
                    <select
                      className="form-select"
                      style={{ width: '170px', height: '32px', fontSize: '0.8rem', padding: '4px 8px' }}
                      value={adminUserSort}
                      onChange={e => setAdminUserSort(e.target.value as typeof adminUserSort)}
                    >
                      <option value="username-asc">Username: A–Z</option>
                      <option value="username-desc">Username: Z–A</option>
                      <option value="role-asc">Role: A–Z</option>
                      <option value="role-desc">Role: Z–A</option>
                      <option value="status-asc">Status: Active first</option>
                      <option value="status-desc">Status: Inactive first</option>
                      <option value="created-desc">Newest first</option>
                      <option value="created-asc">Oldest first</option>
                    </select>
                    <span style={{ marginLeft: 'auto', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {(() => {
                        const q = adminUserSearch.trim().toLowerCase();
                        const count = q ? adminUsers.filter(u =>
                          u.username.toLowerCase().includes(q) ||
                          (u.display_name || '').toLowerCase().includes(q) ||
                          u.role.toLowerCase().includes(q)
                        ).length : adminUsers.length;
                        return `${count} user${count !== 1 ? 's' : ''}`;
                      })()}
                    </span>
                  </div>
                  {adminUsersLoading ? (
                  <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    <RefreshCw size={20} style={{ animation: 'spin 1s linear infinite', marginBottom: '8px' }} />
                    <div style={{ fontSize: '0.85rem' }}>Loading users...</div>
                  </div>
                ) : (
                  <div className="run-table-scroll-container">
                  <table className="run-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                    <thead>
                      <tr>
                        <th style={{ cursor: 'pointer', userSelect: 'none' }} onClick={() => setAdminUserSort(s => s === 'username-asc' ? 'username-desc' : 'username-asc')}>
                          Username <span style={{ fontSize: '0.65rem', opacity: adminUserSort.startsWith('username') ? 1 : 0.3 }}>{adminUserSort === 'username-asc' ? '▲' : adminUserSort === 'username-desc' ? '▼' : '↕'}</span>
                        </th>
                        <th>Display Name</th>
                        <th style={{ cursor: 'pointer', userSelect: 'none' }} onClick={() => setAdminUserSort(s => s === 'role-asc' ? 'role-desc' : 'role-asc')}>
                          Role <span style={{ fontSize: '0.65rem', opacity: adminUserSort.startsWith('role') ? 1 : 0.3 }}>{adminUserSort === 'role-asc' ? '▲' : adminUserSort === 'role-desc' ? '▼' : '↕'}</span>
                        </th>
                        <th style={{ cursor: 'pointer', userSelect: 'none' }} onClick={() => setAdminUserSort(s => s === 'status-asc' ? 'status-desc' : 'status-asc')}>
                          Status <span style={{ fontSize: '0.65rem', opacity: adminUserSort.startsWith('status') ? 1 : 0.3 }}>{adminUserSort === 'status-asc' ? '▲' : adminUserSort === 'status-desc' ? '▼' : '↕'}</span>
                        </th>
                        <th style={{ cursor: 'pointer', userSelect: 'none' }} onClick={() => setAdminUserSort(s => s === 'created-desc' ? 'created-asc' : 'created-desc')}>
                          Created <span style={{ fontSize: '0.65rem', opacity: adminUserSort.startsWith('created') ? 1 : 0.3 }}>{adminUserSort === 'created-asc' ? '▲' : adminUserSort === 'created-desc' ? '▼' : '↕'}</span>
                        </th>
                        <th style={{ textAlign: 'right', paddingRight: '16px' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        const q = adminUserSearch.trim().toLowerCase();
                        let list = q
                          ? adminUsers.filter(u =>
                              u.username.toLowerCase().includes(q) ||
                              (u.display_name || '').toLowerCase().includes(q) ||
                              u.role.toLowerCase().includes(q)
                            )
                          : [...adminUsers];
                        list.sort((a, b) => {
                          if (adminUserSort === 'username-asc') return a.username.localeCompare(b.username);
                          if (adminUserSort === 'username-desc') return b.username.localeCompare(a.username);
                          if (adminUserSort === 'role-asc') return a.role.localeCompare(b.role);
                          if (adminUserSort === 'role-desc') return b.role.localeCompare(a.role);
                          if (adminUserSort === 'status-asc') return (b.active ? 1 : 0) - (a.active ? 1 : 0);
                          if (adminUserSort === 'status-desc') return (a.active ? 1 : 0) - (b.active ? 1 : 0);
                          if (adminUserSort === 'created-desc') return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
                          if (adminUserSort === 'created-asc') return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
                          return 0;
                        });
                        return list;
                      })().map(u => (
                        <tr key={u.id}>
                          <td style={{ fontWeight: 600, fontFamily: 'var(--font-mono)', fontSize: '0.82rem' }}>
                            {u.username}
                            {u.id === currentUser.id && <span style={{ marginLeft: '6px', fontSize: '0.65rem', color: '#6366f1', background: 'rgba(99,102,241,0.12)', padding: '2px 6px', borderRadius: '8px', border: '1px solid rgba(99,102,241,0.2)' }}>you</span>}
                          </td>
                          <td style={{ color: 'var(--text-muted)' }}>{u.display_name || u.username}</td>
                          <td>
                            <span style={{
                              fontSize: '0.7rem', fontWeight: 700, padding: '2px 8px', borderRadius: '12px', textTransform: 'uppercase' as const,
                              background: u.role === 'admin' ? 'rgba(251,191,36,0.15)' : 'rgba(52,211,153,0.12)',
                              color: u.role === 'admin' ? '#fbbf24' : '#34d399',
                              border: `1px solid ${u.role === 'admin' ? 'rgba(251,191,36,0.3)' : 'rgba(52,211,153,0.25)'}`
                            }}>{u.role}</span>
                          </td>
                          <td>
                            <span style={{
                              fontSize: '0.75rem', fontWeight: 600, padding: '3px 10px', borderRadius: '12px',
                              background: u.active ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.1)',
                              color: u.active ? '#10b981' : '#ef4444',
                              border: `1px solid ${u.active ? 'rgba(16,185,129,0.25)' : 'rgba(239,68,68,0.2)'}`
                            }}>{u.active ? 'Active' : 'Inactive'}</span>
                          </td>
                          <td style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>{u.created_at ? new Date(u.created_at).toLocaleDateString() : '—'}</td>
                          <td style={{ textAlign: 'right', paddingRight: '12px' }} onClick={e => e.stopPropagation()}>
                            <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end', alignItems: 'center' }}>
                              <button
                                className="btn btn-secondary"
                                style={{ padding: '4px 10px', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px',
                                  color: u.active ? 'var(--warning)' : 'var(--success)' }}
                                onClick={() => handleToggleUserStatus(u)}
                                disabled={u.id === currentUser.id}
                                title={u.id === currentUser.id ? 'Cannot deactivate yourself' : (u.active ? 'Deactivate' : 'Activate')}
                              >
                                {u.active ? <Lock size={12} /> : <Unlock size={12} />}
                                {u.active ? 'Deactivate' : 'Activate'}
                              </button>
                              <button
                                className="btn btn-secondary"
                                style={{ padding: '4px 10px', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                                onClick={() => { setResetPwdTarget(u); setResetPwdValue(''); }}
                              >
                                <Key size={12} /> Reset Pwd
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {(() => {
                        const q = adminUserSearch.trim().toLowerCase();
                        const filtered = q ? adminUsers.filter(u =>
                          u.username.toLowerCase().includes(q) ||
                          (u.display_name || '').toLowerCase().includes(q) ||
                          u.role.toLowerCase().includes(q)
                        ) : adminUsers;
                        if (filtered.length > 0) return null;
                        return (
                          <tr><td colSpan={6} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                            {q ? `No users matching "${adminUserSearch}"` : 'No users found'}
                          </td></tr>
                        );
                      })()}
                    </tbody>
                  </table>
                  </div>
                )}
              </div>
              )}
            </div>
          </div>
        )}

        {/* Add User Modal */}
        {showAddUserModal && (
          <div className="modal-overlay" onClick={() => setShowAddUserModal(false)}>
            <div className="modal-container" onClick={e => e.stopPropagation()} style={{ maxWidth: '460px' }}>
              <div style={{ marginBottom: '20px' }}>
                <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)' }}>Add New User</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>Create a new account with login credentials</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Username *</label>
                  <input className="form-input" placeholder="e.g. john.doe" value={newUserForm.username}
                    onChange={e => setNewUserForm(f => ({ ...f, username: e.target.value }))} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Password * (min 6 chars)</label>
                  <div style={{ position: 'relative' }}>
                    <input className="form-input" type={showNewUserPwd ? 'text' : 'password'} placeholder="Temporary password" value={newUserForm.password}
                      onChange={e => setNewUserForm(f => ({ ...f, password: e.target.value }))} style={{ paddingRight: '44px' }} />
                    <button type="button" onClick={() => setShowNewUserPwd(v => !v)} title={showNewUserPwd ? 'Hide' : 'Show'}
                      style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', padding: '4px' }}>
                      {showNewUserPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Display Name</label>
                  <input className="form-input" placeholder="Full name (optional)" value={newUserForm.display_name}
                    onChange={e => setNewUserForm(f => ({ ...f, display_name: e.target.value }))} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Role</label>
                  <select className="form-input" value={newUserForm.role} onChange={e => setNewUserForm(f => ({ ...f, role: e.target.value }))}>
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                    <option value="service">Service</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>SSO / DB Token (optional)</label>
                  <input className="form-input" placeholder="Token for database authentication" value={newUserForm.sso_token}
                    onChange={e => setNewUserForm(f => ({ ...f, sso_token: e.target.value }))} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: '10px', marginTop: '22px', justifyContent: 'flex-end' }}>
                <button className="btn btn-secondary" onClick={() => { setShowAddUserModal(false); setShowNewUserPwd(false); }}>Cancel</button>
                <button className="btn btn-primary" onClick={handleAddUser} disabled={newUserSaving}
                  style={{ minWidth: '120px', display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center' }}>
                  {newUserSaving ? <><RefreshCw size={13} style={{ animation: 'spin 1s linear infinite' }} /> Creating...</> : <><Plus size={13} /> Create User</>}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Reset Password Modal */}
        {resetPwdTarget && (
          <div className="modal-overlay" onClick={() => setResetPwdTarget(null)}>
            <div className="modal-container" onClick={e => e.stopPropagation()} style={{ maxWidth: '400px' }}>
              <div style={{ marginBottom: '18px' }}>
                <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)' }}>Reset Password</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                  Set a new password for <strong style={{ color: 'var(--accent-light)' }}>{resetPwdTarget.username}</strong>
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>New Password (min 6 chars)</label>
                <div style={{ position: 'relative' }}>
                  <input className="form-input" type={showResetPwd ? 'text' : 'password'} placeholder="Enter new password" value={resetPwdValue}
                    onChange={e => setResetPwdValue(e.target.value)}
                    style={{ paddingRight: '44px', borderColor: resetPwdValue && resetPwdValue.length < 6 ? '#ef4444' : undefined }} />
                  <button type="button" onClick={() => setShowResetPwd(v => !v)} title={showResetPwd ? 'Hide' : 'Show'}
                    style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', padding: '4px' }}>
                    {showResetPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
                {resetPwdValue && resetPwdValue.length < 6 && (
                  <div style={{ fontSize: '0.72rem', color: '#ef4444', marginTop: '4px' }}>Must be at least 6 characters</div>
                )}
              </div>
              <div style={{ display: 'flex', gap: '10px', marginTop: '20px', justifyContent: 'flex-end' }}>
                <button className="btn btn-secondary" onClick={() => { setResetPwdTarget(null); setResetPwdValue(''); setShowResetPwd(false); }}>Cancel</button>
                <button className="btn btn-primary" onClick={handleResetPassword} disabled={resetPwdSaving || resetPwdValue.length < 6}
                  style={{ minWidth: '120px', display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center', background: 'rgba(239,68,68,0.85)', border: 'none' }}>
                  {resetPwdSaving ? <><RefreshCw size={13} style={{ animation: 'spin 1s linear infinite' }} /> Saving...</> : <><Key size={13} /> Reset Password</>}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Projects Dashboard Page */}
        {page === 'projects' && (
          <>
            <div className="top-header">
              <div className="page-title-area">
                <h1 className="page-title">Projects Dashboard</h1>
                <span className="page-subtitle">Manage workspace scopes and trigger environments</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <input
                  type="text"
                  className="form-input"
                  style={{ width: '200px', height: '32px', fontSize: '0.8rem', padding: '4px 10px' }}
                  placeholder="Search projects..."
                  value={projectSearch}
                  onChange={(e) => setProjectSearch(e.target.value)}
                />
                <select
                  className="form-select"
                  style={{ height: '32px', padding: '4px 8px', fontSize: '0.8rem', width: '160px' }}
                  value={projectSort}
                  onChange={(e) => setProjectSort(e.target.value)}
                >
                  <option value="name-asc">Name: A → Z</option>
                  <option value="name-desc">Name: Z → A</option>
                  <option value="created-desc">Newest First</option>
                  <option value="created-asc">Oldest First</option>
                  <option value="updated-desc">Recently Updated</option>
                  <option value="status-desc">Active First</option>
                  <option value="status-asc">Inactive First</option>
                </select>
                {currentUser?.role === 'admin' && (
                  <button className="btn btn-primary" onClick={() => { setIsEditingProject(false); setNewProject({ name: '', description: '' }); setShowProjectModal(true); }}>
                    <Plus size={16} /><span>New Project</span>
                  </button>
                )}
              </div>
            </div>

            {/* Stats bar */}
            <div style={{ display: 'flex', gap: '1px', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-secondary)', flexShrink: 0 }}>
              {[
                { label: 'Total Projects', value: projects.length },
                { label: 'Active', value: projects.filter(p => p.active === 1).length, color: 'var(--success)' },
                { label: 'Inactive', value: projects.filter(p => p.active !== 1).length, color: 'var(--text-dark)' },
                { label: 'Showing', value: filteredProjects.length },
              ].map((stat, i) => (
                <div key={i} style={{ padding: '8px 20px', display: 'flex', alignItems: 'center', gap: '8px', borderRight: '1px solid var(--border-color)' }}>
                  <span style={{ fontSize: '1.1rem', fontWeight: 800, color: stat.color || 'var(--text-main)', lineHeight: 1 }}>{stat.value}</span>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-dark)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{stat.label}</span>
                </div>
              ))}
            </div>

            <div style={{ padding: '20px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {filteredProjects.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '80px 0', color: 'var(--text-muted)' }}>
                  <Folder size={48} style={{ opacity: 0.2, marginBottom: '16px' }} />
                  <h3 style={{ marginBottom: '8px' }}>No projects found</h3>
                  <p style={{ fontSize: '0.85rem' }}>Try adjusting your search, or create a new project.</p>
                </div>
              ) : (
                filteredProjects.map((project, _idx) => {
                  const initials = project.name.trim().split(/\s+/).slice(0, 2).map((w: string) => w[0]?.toUpperCase()).join('');
                  const avatarColors = ['#6366f1','#10b981','#f59e0b','#ef4444','#06b6d4','#8b5cf6','#ec4899','#14b8a6'];
                  const avatarBg = avatarColors[project.name.charCodeAt(0) % avatarColors.length];
                  const isActive = project.active === 1;

                  return (
                    <div
                      key={project.id}
                      className="project-row-card"
                      onClick={() => handleSelectProject(project)}
                    >
                      {/* Avatar */}
                      <div style={{
                        width: '36px', height: '36px', borderRadius: '8px', flexShrink: 0,
                        background: `linear-gradient(135deg, ${avatarBg}cc, ${avatarBg}88)`,
                        border: `1px solid ${avatarBg}44`,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '0.78rem', fontWeight: 800, color: '#fff',
                        boxShadow: `0 2px 8px ${avatarBg}33`,
                      }}>
                        {initials}
                      </div>

                      {/* Name + description */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
                          <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '320px' }}>
                            {project.name}
                          </span>
                          {/* Status pill */}
                          <div
                            onClick={(e) => { e.stopPropagation(); if (currentUser?.role === 'admin') handleToggleActiveProject(project, e); }}
                            title={currentUser?.role === 'admin' ? (isActive ? 'Click to deactivate' : 'Click to activate') : undefined}
                            style={{
                              display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0,
                              padding: '2px 8px', fontSize: '0.66rem', fontWeight: 700,
                              cursor: currentUser?.role === 'admin' ? 'pointer' : 'default',
                              background: isActive ? 'rgba(16,185,129,0.1)' : 'rgba(100,116,139,0.08)',
                              color: isActive ? 'var(--success)' : 'var(--text-dark)',
                              border: `1px solid ${isActive ? 'rgba(16,185,129,0.25)' : 'rgba(100,116,139,0.2)'}`,
                            }}
                          >
                            <div style={{ width: '4px', height: '4px', borderRadius: '50%', background: 'currentColor', flexShrink: 0 }} />
                            {isActive ? 'Active' : 'Inactive'}
                          </div>
                        </div>
                        <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '500px' }}>
                          {project.description || <span style={{ fontStyle: 'italic', color: 'var(--text-dark)' }}>No description</span>}
                        </p>
                      </div>

                      {/* Dates — always visible */}
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '3px', flexShrink: 0, minWidth: '140px' }}>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          Created {new Date(project.created_at).toLocaleDateString()}
                        </span>
                        {project.updated_at && (
                          <span style={{ fontSize: '0.68rem', color: 'var(--text-dark)' }}>
                            Updated {new Date(project.updated_at).toLocaleDateString()}
                          </span>
                        )}
                      </div>

                      {/* Hover-reveal admin actions */}
                      {currentUser?.role === 'admin' && (
                        <div className="project-row-actions" onClick={(e) => e.stopPropagation()}>
                          <button
                            className="btn btn-secondary"
                            style={{ height: '28px', padding: '0 10px', fontSize: '0.74rem', gap: '4px' }}
                            onClick={(e) => handleEditProjectClick(project, e)}
                            title="Edit project"
                          >
                            <Settings size={11} /><span>Edit</span>
                          </button>
                          <button
                            className="btn btn-danger"
                            style={{ height: '28px', width: '28px', padding: '0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            onClick={(e) => handleDeleteProject(project.id, e)}
                            title="Delete project"
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      )}

                      {/* Open chevron */}
                      <ChevronRight size={15} style={{ color: 'var(--text-dark)', flexShrink: 0, transition: 'color 0.15s' }} className="project-row-chevron" />
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}

        {/* Workflows Page */}
        {page === 'workflows' && activeProject && (
          <>
            <div className="top-header">
              <div className="page-title-area" style={{ flexDirection: 'row', alignItems: 'center', gap: '12px' }}>
                <button className="btn btn-secondary" style={{ padding: '8px' }} onClick={() => setPage('projects')}>
                  <ArrowLeft size={16} />
                </button>
                <div>
                  <h1 className="page-title">{activeProject.name} Workflows</h1>
                  <span className="page-subtitle">Design, trigger and toggle workflow automation setups</span>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <input 
                  type="text" 
                  className="form-input" 
                  style={{ width: '200px', height: '32px', fontSize: '0.8rem', padding: '4px 10px' }}
                  placeholder="Search workflows..." 
                  value={workflowSearch}
                  onChange={(e) => setWorkflowSearch(e.target.value)}
                />
                <select
                  className="form-select"
                  style={{ width: '140px', height: '32px', padding: '4px 8px', fontSize: '0.8rem' }}
                  value={workflowSort}
                  onChange={(e) => setWorkflowSort(e.target.value)}
                >
                  <option value="date-desc">Newest First</option>
                  <option value="date-asc">Oldest First</option>
                  <option value="name-asc">Name: A-Z</option>
                  <option value="name-desc">Name: Z-A</option>
                </select>

                {/* View toggle */}
                <div style={{ display: 'flex', border: '1px solid var(--border-color)', borderRadius: '7px', overflow: 'hidden', flexShrink: 0 }}>
                  <button
                    className="btn"
                    title="List view"
                    style={{
                      padding: '5px 10px',
                      borderRadius: 0,
                      border: 'none',
                      background: workflowView === 'list' ? 'var(--accent)' : 'transparent',
                      color: workflowView === 'list' ? '#fff' : 'var(--text-muted)',
                      borderRight: '1px solid var(--border-color)',
                    }}
                    onClick={() => setWorkflowView('list')}
                  >
                    <List size={15} />
                  </button>
                  <button
                    className="btn"
                    title="Card view"
                    style={{
                      padding: '5px 10px',
                      borderRadius: 0,
                      border: 'none',
                      background: workflowView === 'card' ? 'var(--accent)' : 'transparent',
                      color: workflowView === 'card' ? '#fff' : 'var(--text-muted)',
                    }}
                    onClick={() => setWorkflowView('card')}
                  >
                    <LayoutGrid size={15} />
                  </button>
                </div>

                {currentUser?.role === 'admin' && (
                  <button className="btn btn-primary" style={{ whiteSpace: 'nowrap', flexShrink: 0 }} onClick={() => setShowWorkflowModal(true)}>
                    <Plus size={18} />
                    <span>New Workflow</span>
                  </button>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '24px', padding: '24px', flex: 1, overflow: 'hidden' }}>
              
              {/* Workflows Content Area */}
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '16px', overflowY: 'auto', paddingRight: '4px' }}>
                {(() => {
                  const filteredWorkflows = workflows
                    .filter((w) => {
                      const nameMatch = w.name.toLowerCase().includes(workflowSearch.toLowerCase());
                      const descMatch = (w.description || '').toLowerCase().includes(workflowSearch.toLowerCase());
                      const triggerMatch = w.trigger_type.toLowerCase().includes(workflowSearch.toLowerCase());
                      return nameMatch || descMatch || triggerMatch;
                    })
                    .sort((a, b) => {
                      if (workflowSort === 'date-desc') {
                        return new Date(b.created_at || b.updated_at).getTime() - new Date(a.created_at || a.updated_at).getTime();
                      } else if (workflowSort === 'date-asc') {
                        return new Date(a.created_at || a.updated_at).getTime() - new Date(b.created_at || b.updated_at).getTime();
                      } else if (workflowSort === 'name-asc') {
                        return a.name.localeCompare(b.name);
                      } else if (workflowSort === 'name-desc') {
                        return b.name.localeCompare(a.name);
                      }
                      return 0;
                    });

                  if (filteredWorkflows.length === 0) {
                    return (
                      <div style={{ textAlign: 'center', padding: '80px 0', color: 'var(--text-muted)' }}>
                        <GitBranch size={48} style={{ opacity: 0.25, marginBottom: '16px' }} />
                        <h3 style={{ marginBottom: '8px' }}>No workflows found</h3>
                        <p style={{ fontSize: '0.85rem' }}>Try modifying your search or create a new workflow.</p>
                      </div>
                    );
                  }

                  /* ─── LIST VIEW ─────────────────────────────────────────── */
                  if (workflowView === 'list') {
                    return (
                      <>
                        <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                          {filteredWorkflows.length} workflow{filteredWorkflows.length !== 1 ? 's' : ''}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {filteredWorkflows.map((w) => {
                            const wfLocked = !!w.trigger_config?.isLocked;
                            return (
                              <div
                                key={w.id}
                                className={`project-card glass${wfLocked ? ' wf-locked-card' : ''}`}
                                onClick={() => handleSelectWorkflow(w)}
                                style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: '12px 18px', gap: '16px', cursor: 'pointer', position: 'relative' }}
                              >
                                {/* Locked left accent bar */}
                                {wfLocked && (
                                  <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '3px', background: 'var(--warning)', borderRadius: '1px 0 0 1px' }} />
                                )}

                                {/* Left: status + name */}
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
                                  {/* Active status pill */}
                                  <div
                                    onClick={(e) => { if (!wfLocked) { e.stopPropagation(); handleToggleActiveWorkflow(w, e); } else e.stopPropagation(); }}
                                    title={wfLocked ? 'Unlock to change active state' : (w.active === 1 ? 'Click to deactivate' : 'Click to activate')}
                                    style={{
                                      display: 'inline-flex', alignItems: 'center', gap: '5px', flexShrink: 0,
                                      padding: '4px 10px', fontSize: '0.7rem', fontWeight: 700,
                                      cursor: wfLocked ? 'default' : 'pointer', border: '1px solid',
                                      opacity: wfLocked ? 0.6 : 1,
                                      background: w.active === 1 ? 'rgba(16,185,129,0.1)' : 'rgba(100,116,139,0.08)',
                                      color: w.active === 1 ? 'var(--success)' : 'var(--text-dark)',
                                      borderColor: w.active === 1 ? 'rgba(16,185,129,0.25)' : 'rgba(100,116,139,0.2)',
                                    }}
                                  >
                                    <div style={{ width: '5px', height: '5px', borderRadius: '50%', background: 'currentColor', flexShrink: 0 }} />
                                    {w.trigger_type === 'timer' ? (w.active === 1 ? 'Running' : 'Stopped') : (w.active === 1 ? 'Active' : 'Inactive')}
                                  </div>

                                  <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                      <span style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '280px' }}>{w.name}</span>
                                      <span className="badge badge-info" style={{ fontSize: '0.62rem', textTransform: 'uppercase', flexShrink: 0 }}>
                                        {w.trigger_type.replace('_', ' ')}
                                      </span>
                                      {/* Version — always visible */}
                                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', flexShrink: 0, padding: '2px 6px', fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-dark)', background: 'rgba(100,116,139,0.08)', border: '1px solid rgba(100,116,139,0.15)' }}>
                                        v{w.version || 1}
                                      </span>
                                      {/* Lock badge — always visible */}
                                      {wfLocked && (
                                        <span style={{
                                          display: 'inline-flex', alignItems: 'center', gap: '3px', flexShrink: 0,
                                          padding: '2px 7px', fontSize: '0.62rem', fontWeight: 700, textTransform: 'uppercase',
                                          background: 'rgba(245,158,11,0.12)', color: 'var(--warning)',
                                          border: '1px solid rgba(245,158,11,0.3)',
                                        }}>
                                          <Lock size={9} />Locked
                                        </span>
                                      )}
                                    </div>
                                    <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', margin: '2px 0 0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '480px' }}>
                                      {w.description || 'No description provided.'}
                                    </p>
                                  </div>
                                </div>

                                {/* Right: hover-reveal action buttons */}
                                <div className="wf-hover-actions" onClick={(e) => e.stopPropagation()}>
                                  <button
                                    className="btn btn-secondary"
                                    style={{ height: '30px', padding: '0 11px', fontSize: '0.76rem', gap: '5px' }}
                                    onClick={(e) => { e.stopPropagation(); handleViewWorkflowHistory(w); }}
                                    title="Execution history"
                                  >
                                    <History size={12} /><span>History</span>
                                  </button>
                                  <button
                                    className="btn btn-secondary"
                                    disabled={wfLocked}
                                    style={{ height: '30px', padding: '0 11px', fontSize: '0.76rem', gap: '5px', opacity: wfLocked ? 0.4 : 1, cursor: wfLocked ? 'not-allowed' : 'pointer' }}
                                    onClick={(e) => { if (wfLocked) { e.stopPropagation(); return; } e.stopPropagation(); setActiveWorkflow(w); setEditingConfigWf({ ...w }); setPage('workflow_settings'); }}
                                    title={wfLocked ? 'Unlock workflow to change settings' : 'Workflow settings'}
                                  >
                                    <Settings size={12} /><span>Settings</span>
                                  </button>
                                  {currentUser?.role === 'admin' && (
                                    <button
                                      className="btn btn-secondary"
                                      disabled={wfLocked}
                                      style={{ height: '30px', width: '30px', padding: '0', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: wfLocked ? 0.4 : 1, cursor: wfLocked ? 'not-allowed' : 'pointer' }}
                                      onClick={(e) => { if (wfLocked) { e.stopPropagation(); return; } e.stopPropagation(); handleDuplicateWorkflow(w.id, e); }}
                                      title={wfLocked ? 'Unlock to duplicate' : 'Duplicate workflow'}
                                    >
                                      <Copy size={12} />
                                    </button>
                                  )}
                                  {currentUser?.role === 'admin' && (
                                    <button
                                      className="btn btn-danger"
                                      disabled={wfLocked}
                                      style={{ height: '30px', width: '30px', padding: '0', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: wfLocked ? 0.4 : 1, cursor: wfLocked ? 'not-allowed' : 'pointer' }}
                                      onClick={(e) => { if (wfLocked) { e.stopPropagation(); return; } e.stopPropagation(); handleDeleteWorkflow(w.id, e); }}
                                      title={wfLocked ? 'Unlock to delete' : 'Delete workflow'}
                                    >
                                      <Trash2 size={12} />
                                    </button>
                                  )}
                                  <button
                                    className="btn btn-secondary"
                                    style={{ height: '30px', padding: '0 13px', fontSize: '0.76rem', gap: '5px' }}
                                    onClick={(e) => { e.stopPropagation(); handleSelectWorkflow(w); }}
                                    title={wfLocked ? 'Open canvas (read-only)' : 'Open canvas editor'}
                                  >
                                    {wfLocked ? <Eye size={12} /> : <ExternalLink size={12} />}
                                    <span>{wfLocked ? 'View' : 'Open'}</span>
                                  </button>
                                  {/* Lock / Unlock toggle */}
                                  <button
                                    className={`btn ${wfLocked ? 'btn-secondary' : 'btn-secondary'}`}
                                    style={{
                                      height: '30px', padding: '0 11px', fontSize: '0.76rem', gap: '5px',
                                      borderColor: wfLocked ? 'rgba(245,158,11,0.4)' : undefined,
                                      color: wfLocked ? 'var(--warning)' : undefined,
                                      background: wfLocked ? 'rgba(245,158,11,0.08)' : undefined,
                                    }}
                                    onClick={(e) => handleToggleWorkflowLock(w, e)}
                                    title={wfLocked ? 'Unlock workflow' : 'Lock workflow'}
                                  >
                                    {wfLocked ? <Unlock size={12} /> : <Lock size={12} />}
                                    <span>{wfLocked ? 'Unlock' : 'Lock'}</span>
                                  </button>
                                  <button
                                    className="btn btn-primary"
                                    style={{ height: '30px', padding: '0 14px', fontSize: '0.76rem', gap: '5px' }}
                                    onClick={(e) => handleRunWorkflowDirect(w, e)}
                                    title="Run workflow now"
                                  >
                                    <Play size={12} /><span>Run</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    );
                  }

                  /* ─── CARD VIEW ─────────────────────────────────────────── */
                  return (
                    <>
                      <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                        {filteredWorkflows.length} workflow{filteredWorkflows.length !== 1 ? 's' : ''}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px' }}>
                        {filteredWorkflows.map((w) => {
                          const wfLocked = !!w.trigger_config?.isLocked;
                          return (
                            <div
                              key={w.id}
                              className={`project-card glass${wfLocked ? ' wf-locked-card' : ''}`}
                              onClick={() => handleSelectWorkflow(w)}
                              style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: '0', padding: '0', overflow: 'hidden' }}
                            >
                              {/* Header stripe — amber when locked */}
                              <div style={{
                                height: '4px', flexShrink: 0,
                                background: wfLocked
                                  ? 'linear-gradient(90deg, var(--warning), #fbbf24)'
                                  : w.active === 1
                                    ? 'linear-gradient(90deg, var(--success), var(--info))'
                                    : 'linear-gradient(90deg, var(--text-dark), var(--bg-tertiary))',
                              }} />

                              {/* Card body */}
                              <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '10px', flex: 1 }}>
                                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                                  <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px', flexWrap: 'wrap' }}>
                                      <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)', lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '180px' }}>
                                        {w.name}
                                      </div>
                                      {/* Lock badge — always visible on card */}
                                      {wfLocked && (
                                        <span style={{
                                          display: 'inline-flex', alignItems: 'center', gap: '3px', flexShrink: 0,
                                          padding: '2px 7px', fontSize: '0.62rem', fontWeight: 700, textTransform: 'uppercase',
                                          background: 'rgba(245,158,11,0.12)', color: 'var(--warning)',
                                          border: '1px solid rgba(245,158,11,0.3)',
                                        }}>
                                          <Lock size={9} />Locked
                                        </span>
                                      )}
                                    </div>
                                    <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.45, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                                      {w.description || 'No description provided.'}
                                    </p>
                                  </div>
                                  {/* Status badge */}
                                  <div
                                    onClick={(e) => { if (wfLocked) { e.stopPropagation(); return; } e.stopPropagation(); handleToggleActiveWorkflow(w, e); }}
                                    title={wfLocked ? 'Unlock to change active state' : (w.active === 1 ? 'Click to deactivate' : 'Click to activate')}
                                    style={{
                                      display: 'inline-flex', alignItems: 'center', gap: '4px',
                                      padding: '3px 9px', fontSize: '0.68rem', fontWeight: 700, flexShrink: 0,
                                      cursor: wfLocked ? 'default' : 'pointer', opacity: wfLocked ? 0.6 : 1,
                                      background: w.active === 1 ? 'rgba(16,185,129,0.12)' : 'rgba(100,116,139,0.12)',
                                      color: w.active === 1 ? 'var(--success)' : 'var(--text-dark)',
                                      border: `1px solid ${w.active === 1 ? 'rgba(16,185,129,0.3)' : 'rgba(100,116,139,0.2)'}`,
                                    }}
                                  >
                                    <div style={{ width: '5px', height: '5px', borderRadius: '50%', background: 'currentColor' }} />
                                    {w.trigger_type === 'timer' ? (w.active === 1 ? 'Running' : 'Stopped') : (w.active === 1 ? 'Active' : 'Inactive')}
                                  </div>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                  <span style={{
                                    display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 8px', fontSize: '0.68rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em',
                                    background: 'rgba(99,102,241,0.1)', color: 'var(--accent-light)', border: '1px solid rgba(99,102,241,0.2)'
                                  }}>
                                    <Zap size={10} />{w.trigger_type.replace('_', ' ')}
                                  </span>
                                  {/* Version badge */}
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', padding: '2px 7px', fontSize: '0.62rem', fontWeight: 700, color: 'var(--text-dark)', background: 'rgba(100,116,139,0.08)', border: '1px solid rgba(100,116,139,0.15)', flexShrink: 0 }}>
                                    v{w.version || 1}
                                  </span>
                                  <span style={{ fontSize: '0.7rem', color: 'var(--text-dark)' }}>
                                    Updated {w.updated_at ? new Date(w.updated_at).toLocaleDateString() : '—'}
                                  </span>
                                </div>
                              </div>

                              {/* Card footer — collapses when not hovered */}
                              <div className="wf-card-footer" onClick={(e) => e.stopPropagation()}>
                                <div className="wf-card-footer-inner">
                                  <button
                                    className="btn btn-primary"
                                    style={{ height: '26px', padding: '0 11px', fontSize: '0.72rem', gap: '4px', flexShrink: 0 }}
                                    onClick={(e) => { e.stopPropagation(); handleRunWorkflowDirect(w, e); }}
                                    title="Run workflow now"
                                  >
                                    <Play size={11} /><span>Run</span>
                                  </button>
                                  <button
                                    className="btn btn-secondary"
                                    style={{ height: '26px', padding: '0 10px', fontSize: '0.72rem', gap: '4px', flexShrink: 0 }}
                                    onClick={(e) => { e.stopPropagation(); handleSelectWorkflow(w); }}
                                    title={wfLocked ? 'View canvas (read-only)' : 'Open canvas editor'}
                                  >
                                    {wfLocked ? <Eye size={11} /> : <ExternalLink size={11} />}
                                    <span>{wfLocked ? 'View' : 'Open'}</span>
                                  </button>
                                  <button
                                    className="btn btn-secondary"
                                    style={{ height: '26px', width: '26px', padding: '0', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
                                    onClick={(e) => { e.stopPropagation(); handleViewWorkflowHistory(w); }}
                                    title="Execution history"
                                  >
                                    <History size={11} />
                                  </button>
                                  <button
                                    className="btn btn-secondary"
                                    disabled={wfLocked}
                                    style={{ height: '26px', width: '26px', padding: '0', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, opacity: wfLocked ? 0.4 : 1, cursor: wfLocked ? 'not-allowed' : 'pointer' }}
                                    onClick={(e) => { if (wfLocked) { e.stopPropagation(); return; } e.stopPropagation(); setActiveWorkflow(w); setEditingConfigWf({ ...w }); setPage('workflow_settings'); }}
                                    title={wfLocked ? 'Unlock to edit settings' : 'Workflow settings'}
                                  >
                                    <Settings size={11} />
                                  </button>
                                  {/* Lock / Unlock toggle */}
                                  <button
                                    className="btn btn-secondary"
                                    style={{
                                      height: '26px', width: '26px', padding: '0', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                                      borderColor: wfLocked ? 'rgba(245,158,11,0.4)' : undefined,
                                      color: wfLocked ? 'var(--warning)' : undefined,
                                      background: wfLocked ? 'rgba(245,158,11,0.1)' : undefined,
                                    }}
                                    onClick={(e) => handleToggleWorkflowLock(w, e)}
                                    title={wfLocked ? 'Unlock workflow' : 'Lock workflow'}
                                  >
                                    {wfLocked ? <Unlock size={11} /> : <Lock size={11} />}
                                  </button>
                                  {currentUser?.role === 'admin' && (
                                    <button
                                      className="btn btn-secondary"
                                      disabled={wfLocked}
                                      style={{ height: '26px', width: '26px', padding: '0', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, opacity: wfLocked ? 0.4 : 1, cursor: wfLocked ? 'not-allowed' : 'pointer' }}
                                      onClick={(e) => { if (wfLocked) { e.stopPropagation(); return; } e.stopPropagation(); handleDuplicateWorkflow(w.id, e); }}
                                      title={wfLocked ? 'Unlock to duplicate' : 'Duplicate workflow'}
                                    >
                                      <Copy size={11} />
                                    </button>
                                  )}
                                  {currentUser?.role === 'admin' && (
                                    <button
                                      className="btn btn-danger"
                                      disabled={wfLocked}
                                      style={{ height: '26px', width: '26px', padding: '0', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, opacity: wfLocked ? 0.4 : 1, cursor: wfLocked ? 'not-allowed' : 'pointer', marginLeft: 'auto' }}
                                      onClick={(e) => { if (wfLocked) { e.stopPropagation(); return; } e.stopPropagation(); handleDeleteWorkflow(w.id, e); }}
                                      title={wfLocked ? 'Unlock to delete' : 'Delete workflow'}
                                    >
                                      <Trash2 size={11} />
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>
          </>
        )}

        {/* Workflow Editor Canvas */}
        {page === 'editor' && activeWorkflow && (
          <div style={{ display: 'flex', flex: 1, flexDirection: 'column', height: 'calc(100vh - 56px)', overflow: 'hidden' }}>

            {/* ── Editor Top Bar (no palette — palette is on the left) ──────── */}
            <div className="editor-topbar">
              {/* Left: back + workflow name */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                <button className="editor-topbar-btn" onClick={() => setPage('workflows')} title="Back to workflows">
                  <ArrowLeft size={14} />
                </button>
                <div style={{ borderLeft: '1px solid var(--border-color)', paddingLeft: '12px' }}>
                  <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-main)', lineHeight: 1.2 }}>{activeWorkflow.name}</div>
                  <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    {activeWorkflow.trigger_type.replace('_', ' ')} trigger
                    {isLocked && <span style={{ marginLeft: '6px', color: 'var(--warning)' }}>· Locked</span>}
                  </div>
                </div>
              </div>

              <div style={{ flex: 1 }} />

              {/* Right: action controls */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                <div className="editor-topbar-btn-group">
                  <button className="editor-topbar-btn" disabled={pastStates.length === 0} onClick={handleUndo} title="Undo (Ctrl+Z)">
                    <Undo size={14} style={{ opacity: pastStates.length === 0 ? 0.35 : 1 }} />
                  </button>
                  <button className="editor-topbar-btn" disabled={futureStates.length === 0} onClick={handleRedo} title="Redo (Ctrl+Y)">
                    <Redo size={14} style={{ opacity: futureStates.length === 0 ? 0.35 : 1 }} />
                  </button>
                </div>

                <button
                  className={`editor-topbar-btn${isLocked ? ' editor-topbar-btn--warning' : ''}`}
                  onClick={async () => {
                    const next = !isLocked;
                    setIsLocked(next);
                    if (activeWorkflow) {
                      try {
                        const updatedConfig = { ...(activeWorkflow.trigger_config || {}), isLocked: next };
                        await axios.put(`/api/workflows/${activeWorkflow.id}`, {
                          name: activeWorkflow.name, description: activeWorkflow.description,
                          trigger_type: activeWorkflow.trigger_type, trigger_config: updatedConfig,
                          input_schema: activeWorkflow.input_schema, result_schema: activeWorkflow.result_schema,
                          alias: activeWorkflow.alias, auth_token: activeWorkflow.auth_token,
                          nodes, edges, createNewVersion: false
                        });
                        setActiveWorkflow((prev: any) => ({ ...prev, trigger_config: updatedConfig }));
                        showToast(next ? 'Canvas locked' : 'Canvas unlocked', 'info');
                      } catch { setIsDirty(true); }
                    }
                  }}
                  title={isLocked ? 'Unlock canvas' : 'Lock canvas'}
                >
                  {isLocked ? <Lock size={14} /> : <Unlock size={14} />}
                  <span>{isLocked ? 'Locked' : 'Lock'}</span>
                </button>

                <button className="editor-topbar-btn" onClick={() => { setEditingConfigWf({ ...activeWorkflow }); setPage('workflow_settings'); }} title="Workflow settings">
                  <Settings size={14} /><span>Settings</span>
                </button>

                <button
                  className={`editor-topbar-btn editor-topbar-btn--save${isDirty ? ' dirty' : ''}`}
                  onClick={saveCanvas} disabled={!isDirty}
                  title={isDirty ? 'Save changes' : 'No unsaved changes'}
                >
                  <Save size={14} /><span>Save</span>
                  {isDirty && <span className="editor-save-dot" />}
                </button>

                <button className="editor-topbar-btn editor-topbar-btn--run" onClick={runTestWorkflow}>
                  <Play size={14} /><span>Run Flow</span>
                </button>
              </div>
            </div>

            {/* ── Canvas row: [Canvas overlaid by floating palette] | [Config drawer] ── */}
            <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>

              {/* ── Canvas + Floating Palette ──────────────────────────────────── */}
              <div style={{ flex: 1, height: '100%', position: 'relative', minWidth: 0 }}>

                {/* React Flow Canvas */}
                <ReactFlow
                  nodes={nodes} edges={edges}
                  onNodesChange={onNodesChange} onEdgesChange={onEdgesChange}
                  onConnect={onConnect} nodeTypes={nodeTypes}
                  onNodeClick={onNodeClick} onEdgeClick={onEdgeClick}
                  onInit={onInitReactFlow} onDragOver={onDragOver} onDrop={onDrop}
                  fitView fitViewOptions={{ maxZoom: 1.2 }}
                  nodesDraggable={!isLocked} nodesConnectable={!isLocked}
                >
                  <Controls />
                  <MiniMap style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }} />
                  <Background color="var(--text-muted)" gap={16} size={1} />
                </ReactFlow>

                {/* ── Floating palette toggle tab ─────────────────────────── */}
                {!editorPaletteCollapsed === false && (
                  <button
                    className="palette-float-tab"
                    onClick={() => setEditorPaletteCollapsed(false)}
                    title="Open Add Step panel"
                  >
                    <Plus size={14} />
                    <span>Add Step</span>
                  </button>
                )}

                {/* ── Floating palette panel ──────────────────────────────── */}
                <div className={`palette-float-panel${editorPaletteCollapsed ? ' palette-float-panel--hidden' : ''}`}>
                  {/* Panel header */}
                  <div className="palette-float-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                      <Plus size={13} style={{ color: 'var(--accent-light)', flexShrink: 0 }} />
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-main)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Add Step</span>
                    </div>
                    <button
                      className="palette-float-close"
                      onClick={() => setEditorPaletteCollapsed(true)}
                      title="Close panel"
                    >
                      <ChevronLeft size={13} />
                    </button>
                  </div>

                  {/* Divider */}
                  <div style={{ height: '1px', background: 'var(--border-color)', margin: '0' }} />

                  {/* Node list */}
                  <div className="palette-float-body">
                    {[
                      { type: 'auth',      icon: <Key size={15} />,       label: 'Auth Token',  color: '#eab308', desc: 'Generate JWT / bearer tokens for downstream API calls' },
                      { type: 'api',       icon: <Send size={15} />,      label: 'REST API',    color: 'var(--accent)', desc: 'Make HTTP GET / POST / PUT / DELETE requests to any endpoint' },
                      { type: 'db_sp',     icon: <Database size={15} />,  label: 'DB / SP',     color: 'var(--info)', desc: 'Execute SQL queries or stored procedures against a database' },
                      { type: 'condition', icon: <GitBranch size={15} />, label: 'Condition',   color: 'var(--warning)', desc: 'Branch the flow based on a JS expression result' },
                      { type: 'loop',      icon: <RefreshCw size={15} />, label: 'Loop',        color: '#f472b6', desc: 'Iterate over an array, repeating the child steps for each item' },
                      { type: 'script',    icon: <Terminal size={15} />,  label: 'Script',      color: '#a855f7', desc: 'Run a custom JavaScript or C# code block inline' },
                      { type: 'wait',      icon: <Clock size={15} />,     label: 'Wait / Delay',color: '#38bdf8', desc: 'Pause execution for a fixed number of seconds before continuing' },
                    ].map(({ type, icon, label, color, desc }) => (
                      <button
                        key={type}
                        className={`palette-float-item${isLocked ? ' palette-float-item--locked' : ''}`}
                        disabled={isLocked}
                        draggable={!isLocked}
                        onDragStart={isLocked ? undefined : (e) => onDragStart(e, type)}
                        onClick={isLocked ? undefined : () => addNodeToCanvas(type)}
                        title={isLocked ? 'Canvas is locked' : `${label} — drag onto canvas or click to add`}
                      >
                        <span className="palette-float-item-icon" style={{ background: `${color}18`, border: `1px solid ${color}44`, color }}>
                          {icon}
                        </span>
                        <div className="palette-float-item-text">
                          <span className="palette-float-item-label">{label}</span>
                          <span className="palette-float-item-desc">{desc}</span>
                        </div>
                      </button>
                    ))}

                    {isLocked && (
                      <div style={{ padding: '10px 12px', fontSize: '0.7rem', color: 'var(--warning)', display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(245,158,11,0.06)', borderTop: '1px solid rgba(245,158,11,0.15)', marginTop: '4px' }}>
                        <Lock size={11} /> Canvas is locked — unlock to add steps
                      </div>
                    )}
                  </div>
                </div>

                {/* Toggle tab when panel is closed */}
                {editorPaletteCollapsed && (
                  <button
                    className="palette-float-tab"
                    onClick={() => setEditorPaletteCollapsed(false)}
                    title="Open Add Step panel"
                  >
                    <Plus size={13} />
                    <span>Add Step</span>
                  </button>
                )}
              </div>

              {/* ── Config Drawer — only shows on node click ───────────────────── */}
              {selectedNode && (
                <div className="config-drawer-panel" style={{ width: '28%', minWidth: '260px', maxWidth: '480px', height: '100%', flexShrink: 0, borderLeft: '1px solid var(--border-color)', overflow: 'hidden' }}>
                  <NodeConfigurator
                    node={selectedNode} onChange={handleConfiguratorChange}
                    onClose={() => setSelectedNode(null)} onDelete={deleteNode}
                    allNodes={nodes} isLocked={isLocked}
                  />
                </div>
              )}
            </div>{/* /canvas+drawer row */}
          </div>
        )}

        {/* History Runs List page */}
        {page === 'runs' && (
          <>
            <div className="top-header">
              <div className="page-title-area" style={{ flexDirection: 'row', alignItems: 'center', gap: '12px' }}>
                <button className="btn btn-secondary" style={{ padding: '8px' }} onClick={() => setPage(activeWorkflow ? 'workflows' : 'projects')}>
                  <ArrowLeft size={16} />
                </button>
                <div>
                  <h1 className="page-title">
                    {showAuditLog ? (
                      'Audit Log — Deleted Runs'
                    ) : activeWorkflow ? (
                      <span 
                        style={{ cursor: 'pointer', transition: 'color var(--transition-fast)' }}
                        onMouseEnter={(e) => e.currentTarget.style.color = 'var(--accent-light)'}
                        onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-main)'}
                        onClick={() => handleSelectWorkflow(activeWorkflow)}
                        title="Go to Canvas Designer"
                      >
                        "{activeWorkflow.name}" Runs
                      </span>
                    ) : (
                      'All Executed Runs'
                    )}
                  </h1>
                  <span className="page-subtitle">{showAuditLog ? 'Archived snapshots of deleted executions' : 'Inspect, re-run or delete execution logs'}</span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <button className="btn btn-secondary" style={{ fontSize: '0.8rem', gap: '6px' }}
                  onClick={() => { setShowAuditLog(false); fetchRuns(activeWorkflow?.id); }}>
                  <History size={14} />
                  <span>Run Logs</span>
                </button>
                <button
                  className="btn btn-secondary"
                  style={{ fontSize: '0.8rem', gap: '6px', borderColor: showAuditLog ? 'var(--warning)' : undefined, color: showAuditLog ? 'var(--warning)' : undefined }}
                  onClick={() => { setShowAuditLog(true); fetchAuditLogs(); }}>
                  <ShieldAlert size={14} />
                  <span>Audit Log</span>
                </button>
                <button className="btn btn-secondary" onClick={() => showAuditLog ? fetchAuditLogs() : fetchRuns(activeWorkflow?.id)}>
                  <RefreshCw size={16} />
                </button>
              </div>
            </div>

            <div style={{ padding: '30px', overflowY: 'auto', flex: 1 }}>
              {/* Active Runs Table */}
              {!showAuditLog && (() => {
                const filteredRuns = runs;

                return (
                  <>
                    {/* Search, Sort and Bulk Operations Bar */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px', marginBottom: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
                      <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                        <input
                          type="text"
                          placeholder="Search runs by ID, workflow or status..."
                          className="form-input"
                          style={{ width: '280px', padding: '6px 12px', fontSize: '0.8rem', height: '32px' }}
                          value={runSearch}
                          onChange={(e) => setRunSearch(e.target.value)}
                        />
                        <select
                          className="form-select"
                          style={{ height: '32px', padding: '4px 10px', fontSize: '0.8rem', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-main)', borderRadius: '6px' }}
                          value={runSort}
                          onChange={(e) => setRunSort(e.target.value)}
                        >
                          <option value="date-desc">Newest First</option>
                          <option value="date-asc">Oldest First</option>
                          <option value="status-asc">Status: A-Z</option>
                          <option value="status-desc">Status: Z-A</option>
                        </select>
                      </div>

                      {selectedRunIds.length > 0 && (
                        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{selectedRunIds.length} runs selected</span>
                          <button
                            className="btn btn-secondary"
                            style={{ padding: '5px 10px', fontSize: '0.75rem', gap: '4px', color: 'var(--danger)', borderColor: 'rgba(239,68,68,0.3)', height: '32px' }}
                            onClick={handleBulkDelete}
                          >
                            Delete Selected
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="run-table-scroll-container">
                    <div className="glass" style={{ borderRadius: '16px', padding: '10px', overflow: 'hidden' }}>
                      <table className="run-table">
                        <thead>
                          <tr>
                            <th style={{ width: '40px', paddingLeft: '12px' }}>
                              <input
                                type="checkbox"
                                checked={filteredRuns.length > 0 && selectedRunIds.length === filteredRuns.length}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedRunIds(filteredRuns.map(r => r.id));
                                  } else {
                                    setSelectedRunIds([]);
                                  }
                                }}
                              />
                            </th>
                            <th 
                               style={{ cursor: 'pointer', userSelect: 'none' }} 
                               onClick={() => handleToggleRunSort('run')}
                               title="Click to sort by Run ID"
                             >
                               Run ID & Versions
                               <span style={{ fontSize: '0.65rem', marginLeft: '4px', opacity: runSort.startsWith('run') ? 1 : 0.3 }}>
                                 {getSortIndicator('run', runSort)}
                               </span>
                             </th>
                            <th 
                              style={{ cursor: 'pointer', userSelect: 'none' }} 
                              onClick={() => handleToggleRunSort('workflow')}
                              title="Click to sort by Workflow name"
                            >
                              Workflow
                              <span style={{ fontSize: '0.65rem', marginLeft: '4px', opacity: runSort.startsWith('workflow') ? 1 : 0.3 }}>
                                {getSortIndicator('workflow', runSort)}
                              </span>
                            </th>
                             <th 
                               style={{ cursor: 'pointer', userSelect: 'none' }} 
                               onClick={() => handleToggleRunSort('trigger')}
                               title="Click to sort by Trigger type"
                             >
                               Trigger
                               <span style={{ fontSize: '0.65rem', marginLeft: '4px', opacity: runSort.startsWith('trigger') ? 1 : 0.3 }}>
                                 {getSortIndicator('trigger', runSort)}
                               </span>
                             </th>
                            <th style={{ fontSize: '0.8rem' }}>Triggered By</th>
                            <th 
                              style={{ cursor: 'pointer', userSelect: 'none' }} 
                              onClick={() => handleToggleRunSort('date')}
                              title="Click to sort by Start date"
                            >
                              Started At
                              <span style={{ fontSize: '0.65rem', marginLeft: '4px', opacity: runSort.startsWith('date') ? 1 : 0.3 }}>
                                {getSortIndicator('date', runSort)}
                              </span>
                            </th>
                             <th 
                               style={{ cursor: 'pointer', userSelect: 'none' }} 
                               onClick={() => handleToggleRunSort('duration')}
                               title="Click to sort by Duration"
                             >
                               Duration
                               <span style={{ fontSize: '0.65rem', marginLeft: '4px', opacity: runSort.startsWith('duration') ? 1 : 0.3 }}>
                                 {getSortIndicator('duration', runSort)}
                               </span>
                             </th>
                            <th 
                              style={{ cursor: 'pointer', userSelect: 'none' }} 
                              onClick={() => handleToggleRunSort('status')}
                              title="Click to sort by Status"
                            >
                              Status
                              <span style={{ fontSize: '0.65rem', marginLeft: '4px', opacity: runSort.startsWith('status') ? 1 : 0.3 }}>
                                {getSortIndicator('status', runSort)}
                              </span>
                            </th>
                            <th style={{ textAlign: 'right', paddingRight: '16px' }}>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredRuns.map((run) => {
                            const completed = run.completed_at ? new Date(run.completed_at) : null;
                            const started = new Date(run.started_at);
                            const duration = completed ? ((completed.getTime() - started.getTime()) / 1000).toFixed(2) + 's' : 'Running...';
                            const isRerun = run.trigger_data?._rerunOf;
                            return (
                              <tr key={run.id} onClick={() => handleViewRunInspector(run.id)} style={{ cursor: 'pointer' }}>
                                <td style={{ paddingLeft: '12px' }} onClick={(e) => e.stopPropagation()}>
                                  <input
                                    type="checkbox"
                                    checked={selectedRunIds.includes(run.id)}
                                    onChange={(e) => {
                                      if (e.target.checked) {
                                        setSelectedRunIds(prev => [...prev, run.id]);
                                      } else {
                                        setSelectedRunIds(prev => prev.filter(id => id !== run.id));
                                      }
                                    }}
                                  />
                                </td>
                                <td title={run.id} style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: 'var(--accent-light)' }}>
                                  <div>{run.id.slice(0, 8)}...</div>
                                  <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                                    W-v{run.workflow_version || 1} | Run-v{run.run_version || 1}
                                  </div>
                                  {isRerun && (
                                    <div 
                                      title={String(run.trigger_data._rerunOf)} 
                                      style={{ fontSize: '0.65rem', color: 'var(--warning)', marginTop: '2px' }}
                                    >
                                      ↩ Re-run of {String(run.trigger_data._rerunOf).slice(0, 8)}
                                    </div>
                                  )}
                                </td>
                                <td><span style={{ fontWeight: 600 }}>{run.workflow_name}</span></td>
                                <td>
                                  {run.trigger_data ? (
                                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                                      {Object.keys(run.trigger_data).filter((k: string) => !k.startsWith('_')).length > 0 ? 'Payload' : 'Empty'}
                                    </span>
                                  ) : 'Manual'}
                                </td>
                                <td style={{ fontSize: '0.78rem', color: run.triggered_by ? 'var(--accent-light)' : 'var(--text-dark)', fontFamily: run.triggered_by ? 'var(--font-mono)' : undefined }}>
                                  {run.triggered_by || <span style={{ color: 'var(--text-dark)', fontStyle: 'italic' }}>—</span>}
                                </td>
                                <td style={{ fontSize: '0.82rem' }}>{started.toLocaleString()}</td>
                                <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem' }}>{duration}</td>
                                <td><span className={`badge badge-${run.status}`}>{run.status}</span></td>
                                <td style={{ textAlign: 'right', paddingRight: '12px' }}>
                                  <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }} onClick={(e) => e.stopPropagation()}>
                                    {run.status === 'failed' && (
                                      <button
                                        title="Re-run with current workflow definition"
                                        className="btn btn-secondary"
                                        style={{ padding: '5px 10px', fontSize: '0.72rem', gap: '4px', color: 'var(--success)', borderColor: 'rgba(16,185,129,0.3)' }}
                                        onClick={(e) => handleRerunRun(run, e)}
                                      >
                                        <RotateCcw size={12} />
                                        Re-run
                                      </button>
                                    )}
                                    <button
                                      title="Delete and archive this run to audit log"
                                      className="btn btn-secondary"
                                      style={{ padding: '5px 10px', fontSize: '0.72rem', gap: '4px', color: 'var(--danger)', borderColor: 'rgba(239,68,68,0.3)' }}
                                      onClick={(e) => handleDeleteRun(run, e)}
                                    >
                                      <Trash2 size={12} />
                                      Delete
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                          {filteredRuns.length === 0 && (
                            <tr>
                              <td colSpan={8} style={{ textAlign: 'center', padding: '60px', color: 'var(--text-muted)' }}>
                                <History size={36} style={{ opacity: 0.3, marginBottom: '8px' }} />
                                <h3>No executions found</h3>
                                <p>Start your triggers or search/filter to view runs.</p>
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                    </div>{/* /run-table-scroll-container */}
                    {/* Pagination Controls */}
                    {runsTotal > 0 && (
                      <div className="pagination-container">
                        <div className="pagination-info">
                          Showing {Math.min((runsPage - 1) * runsLimit + 1, runsTotal)}â€“{Math.min(runsPage * runsLimit, runsTotal)} of {runsTotal} runs
                        </div>
                        <div className="pagination-controls">
                          <button 
                            className="pagination-btn" 
                            disabled={runsPage === 1} 
                            onClick={() => setRunsPage(prev => Math.max(prev - 1, 1))}
                          >
                            <ChevronLeft size={14} />
                          </button>
                          
                          {/* Render page numbers dynamically */}
                          {(() => {
                            const totalPages = Math.ceil(runsTotal / runsLimit);
                            const pages = [];
                            const maxPagesToShow = 5;
                            let startPage = Math.max(1, runsPage - Math.floor(maxPagesToShow / 2));
                            let endPage = Math.min(totalPages, startPage + maxPagesToShow - 1);
                            
                            if (endPage - startPage + 1 < maxPagesToShow) {
                              startPage = Math.max(1, endPage - maxPagesToShow + 1);
                            }
                            
                            for (let p = startPage; p <= endPage; p++) {
                              pages.push(
                                <button
                                  key={p}
                                  className={`pagination-btn ${runsPage === p ? 'active' : ''}`}
                                  onClick={() => setRunsPage(p)}
                                >
                                  {p}
                                </button>
                              );
                            }
                            return pages;
                          })()}

                          <button 
                            className="pagination-btn" 
                            disabled={runsPage >= Math.ceil(runsTotal / runsLimit)} 
                            onClick={() => setRunsPage(prev => Math.min(prev + 1, Math.ceil(runsTotal / runsLimit)))}
                          >
                            <ChevronRight size={14} />
                          </button>
                        </div>
                        <div className="pagination-select-container">
                          <span>Show</span>
                          <select 
                            className="pagination-select" 
                            value={runsLimit} 
                            onChange={(e) => {
                              setRunsLimit(Number(e.target.value));
                              setRunsPage(1);
                            }}
                          >
                            <option value={20}>20</option>
                            <option value={50}>50</option>
                            <option value={100}>100</option>
                          </select>
                          <span>per page</span>
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}

              {/* Audit Log Table */}
              {showAuditLog && (
                <div>
                  {/* Search and Sort Bar */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px', marginBottom: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                      <input
                        type="text"
                        placeholder="Search audit logs by ID, workflow or reason..."
                        className="form-input"
                        style={{ width: '320px', padding: '6px 12px', fontSize: '0.8rem', height: '32px' }}
                        value={auditSearch}
                        onChange={(e) => setAuditSearch(e.target.value)}
                      />
                      <select
                        className="form-select"
                        style={{ height: '32px', padding: '4px 10px', fontSize: '0.8rem', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-main)', borderRadius: '6px' }}
                        value={auditSort}
                        onChange={(e) => setAuditSort(e.target.value)}
                      >
                        <option value="deleted-desc">Deleted: Newest First</option>
                        <option value="deleted-asc">Deleted: Oldest First</option>
                        <option value="workflow-asc">Workflow: A-Z</option>
                        <option value="workflow-desc">Workflow: Z-A</option>
                        <option value="status-asc">Original Status: A-Z</option>
                        <option value="status-desc">Original Status: Z-A</option>
                        <option value="project-asc">Project: A-Z</option>
                        <option value="project-desc">Project: Z-A</option>
                      </select>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {auditTotal} archived deletion record{auditTotal !== 1 ? 's' : ''}
                    </div>
                    {auditLogs.length > 0 && currentUser?.role === 'admin' && (
                      <button
                        className="btn btn-secondary"
                        style={{ fontSize: '0.75rem', color: 'var(--danger)', borderColor: 'rgba(239,68,68,0.3)', gap: '5px' }}
                        onClick={() => triggerConfirm(
                          'Clear Audit Log',
                          'Permanently delete all archived audit records? This cannot be undone.',
                          async () => {
                            await axios.delete('/api/runs/audit');
                            setAuditLogs([]);
                            setAuditTotal(0);
                            setAuditPage(1);
                            showToast('Audit log cleared.', 'success');
                          },
                          'Clear All'
                        )}>
                        <Trash2 size={13} /> Clear All Records
                      </button>
                    )}
                  </div>
                  <div className="run-table-scroll-container">
                  <div className="glass" style={{ borderRadius: '16px', padding: '10px', overflow: 'hidden' }}>
                    <table className="run-table">
                      <thead>
                        <tr>
                          <th 
                            style={{ cursor: 'pointer', userSelect: 'none' }} 
                            onClick={() => handleToggleAuditSort('run')}
                            title="Click to sort by Run ID"
                          >
                            Original Run ID
                            <span style={{ fontSize: '0.65rem', marginLeft: '4px', opacity: auditSort.startsWith('run') ? 1 : 0.3 }}>
                              {getAuditSortIndicator('run', auditSort)}
                            </span>
                          </th>
                          <th 
                            style={{ cursor: 'pointer', userSelect: 'none' }} 
                            onClick={() => handleToggleAuditSort('workflow')}
                            title="Click to sort by Workflow name"
                          >
                            Workflow
                            <span style={{ fontSize: '0.65rem', marginLeft: '4px', opacity: auditSort.startsWith('workflow') ? 1 : 0.3 }}>
                              {getAuditSortIndicator('workflow', auditSort)}
                            </span>
                          </th>
                          <th 
                            style={{ cursor: 'pointer', userSelect: 'none' }} 
                            onClick={() => handleToggleAuditSort('project')}
                            title="Click to sort by Project name"
                          >
                            Project
                            <span style={{ fontSize: '0.65rem', marginLeft: '4px', opacity: auditSort.startsWith('project') ? 1 : 0.3 }}>
                              {getAuditSortIndicator('project', auditSort)}
                            </span>
                          </th>
                          <th 
                            style={{ cursor: 'pointer', userSelect: 'none' }} 
                            onClick={() => handleToggleAuditSort('status')}
                            title="Click to sort by Status"
                          >
                            Status
                            <span style={{ fontSize: '0.65rem', marginLeft: '4px', opacity: auditSort.startsWith('status') ? 1 : 0.3 }}>
                              {getAuditSortIndicator('status', auditSort)}
                            </span>
                          </th>
                           <th 
                             style={{ cursor: 'pointer', userSelect: 'none', textAlign: 'center' }} 
                             onClick={() => handleToggleAuditSort('steps')}
                             title="Click to sort by Steps count"
                           >
                             Steps
                             <span style={{ fontSize: '0.65rem', marginLeft: '4px', opacity: auditSort.startsWith('steps') ? 1 : 0.3 }}>
                               {getAuditSortIndicator('steps', auditSort)}
                             </span>
                           </th>
                           <th 
                             style={{ cursor: 'pointer', userSelect: 'none' }} 
                             onClick={() => handleToggleAuditSort('started')}
                             title="Click to sort by Original Start date"
                           >
                             Originally Started
                             <span style={{ fontSize: '0.65rem', marginLeft: '4px', opacity: auditSort.startsWith('started') ? 1 : 0.3 }}>
                               {getAuditSortIndicator('started', auditSort)}
                             </span>
                           </th>
                          <th 
                            style={{ cursor: 'pointer', userSelect: 'none' }} 
                            onClick={() => handleToggleAuditSort('deleted')}
                            title="Click to sort by Deletion date"
                          >
                            Deleted At
                            <span style={{ fontSize: '0.65rem', marginLeft: '4px', opacity: auditSort.startsWith('deleted') ? 1 : 0.3 }}>
                              {getAuditSortIndicator('deleted', auditSort)}
                            </span>
                          </th>
                          <th 
                             style={{ cursor: 'pointer', userSelect: 'none' }} 
                             onClick={() => handleToggleAuditSort('reason')}
                             title="Click to sort by Deletion reason"
                           >
                             Reason
                             <span style={{ fontSize: '0.65rem', marginLeft: '4px', opacity: auditSort.startsWith('reason') ? 1 : 0.3 }}>
                               {getAuditSortIndicator('reason', auditSort)}
                             </span>
                           </th>
                          <th>Triggered By</th>
                          <th>Deleted By</th>
                        </tr>
                      </thead>
                      <tbody>
                        {auditLogs.map((a: any) => (
                          <tr key={a.id} style={{ opacity: 0.85 }}>
                            <td title={a.original_run_id} style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-muted)' }}>{a.original_run_id.slice(0, 16)}...</td>
                            <td><span style={{ fontWeight: 600 }}>{a.workflow_name}</span></td>
                            <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{a.project_name}</td>
                            <td><span className={`badge badge-${a.original_status}`}>{a.original_status}</span></td>
                            <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', textAlign: 'center' }}>{a.step_count}</td>
                            <td style={{ fontSize: '0.78rem' }}>{a.original_started_at ? new Date(a.original_started_at).toLocaleString() : 'â€“'}</td>
                            <td style={{ fontSize: '0.78rem', color: 'var(--warning)' }}>{a.deleted_at ? new Date(a.deleted_at).toLocaleString() : 'â€“'}</td>
                            <td style={{ fontSize: '0.75rem', color: 'var(--text-muted)', maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.deleted_reason}</td>
                            <td style={{ fontSize: '0.78rem', color: a.triggered_by ? 'var(--accent-light)' : 'var(--text-dark)', fontFamily: 'var(--font-mono)' }}>{a.triggered_by || '—'}</td>
                            <td style={{ fontSize: '0.78rem', color: a.deleted_by ? 'var(--warning)' : 'var(--text-dark)', fontFamily: 'var(--font-mono)' }}>{a.deleted_by || '—'}</td>
                          </tr>
                        ))}
                        {auditLogs.length === 0 && (
                          <tr>
                            <td colSpan={8} style={{ textAlign: 'center', padding: '60px', color: 'var(--text-muted)' }}>
                              <ShieldAlert size={36} style={{ opacity: 0.25, marginBottom: '8px' }} />
                              <h3>Audit log is empty</h3>
                              <p>Deleted runs will appear here as archived records.</p>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  </div>{/* /run-table-scroll-container */}
                  {/* Audit Pagination Controls */}
                  {auditTotal > 0 && (
                    <div className="pagination-container">
                      <div className="pagination-info">
                        Showing {Math.min((auditPage - 1) * auditLimit + 1, auditTotal)}â€“{Math.min(auditPage * auditLimit, auditTotal)} of {auditTotal} archived records
                      </div>
                      <div className="pagination-controls">
                        <button 
                          className="pagination-btn" 
                          disabled={auditPage === 1} 
                          onClick={() => setAuditPage(prev => Math.max(prev - 1, 1))}
                        >
                          <ChevronLeft size={14} />
                        </button>
                        
                        {/* Render page numbers dynamically */}
                        {(() => {
                          const totalPages = Math.ceil(auditTotal / auditLimit);
                          const pages = [];
                          const maxPagesToShow = 5;
                          let startPage = Math.max(1, auditPage - Math.floor(maxPagesToShow / 2));
                          let endPage = Math.min(totalPages, startPage + maxPagesToShow - 1);
                          
                          if (endPage - startPage + 1 < maxPagesToShow) {
                            startPage = Math.max(1, endPage - maxPagesToShow + 1);
                          }
                          
                          for (let p = startPage; p <= endPage; p++) {
                            pages.push(
                              <button
                                key={p}
                                className={`pagination-btn ${auditPage === p ? 'active' : ''}`}
                                onClick={() => setAuditPage(p)}
                              >
                                {p}
                              </button>
                            );
                          }
                          return pages;
                        })()}

                        <button 
                          className="pagination-btn" 
                          disabled={auditPage >= Math.ceil(auditTotal / auditLimit)} 
                          onClick={() => setAuditPage(prev => Math.min(prev + 1, Math.ceil(auditTotal / auditLimit)))}
                        >
                          <ChevronRight size={14} />
                        </button>
                      </div>
                      <div className="pagination-select-container">
                        <span>Show</span>
                        <select 
                          className="pagination-select" 
                          value={auditLimit} 
                          onChange={(e) => {
                            setAuditLimit(Number(e.target.value));
                            setAuditPage(1);
                          }}
                        >
                          <option value={20}>20</option>
                          <option value={50}>50</option>
                          <option value={100}>100</option>
                        </select>
                        <span>per page</span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* Read-Only Run Inspector */}
        {page === 'inspector' && inspectorRun && (
          <div style={{ display: 'flex', flex: 1, height: 'calc(100vh - 56px)' }}>
            
            {/* Core inspector workflow read-only viewport */}
            <div style={{ flex: 1, height: '100%', position: 'relative' }}>
              
              <div style={{ position: 'absolute', top: '16px', left: '16px', right: '16px', zIndex: 5, display: 'flex', justifyContent: 'space-between', pointerEvents: 'none' }}>
                <div className="glass" style={{ padding: '8px 16px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '12px', pointerEvents: 'auto' }}>
                  <button className="btn btn-secondary" style={{ padding: '6px' }} onClick={() => handleViewWorkflowHistory(activeWorkflow)}>
                    <ArrowLeft size={14} />
                  </button>
                  <div>
                    <h3 style={{ fontSize: '0.9rem', fontWeight: 600 }}>Run {inspectorRun.id.slice(0, 8)} Details</h3>
                    <span 
                      style={{ 
                        fontSize: '0.7rem', 
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                        transition: 'color var(--transition-fast)'
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.color = 'var(--accent-light)'}
                      onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
                      onClick={() => handleSelectWorkflow({ id: inspectorRun.workflow_id })}
                      title="Go to Canvas Designer"
                    >
                      Workflow: <span style={{ textDecoration: 'underline', fontWeight: 600 }}>{inspectorRun.workflow_name}</span>
                    </span>
                  </div>
                </div>

                {/* View Mode Toggle */}
                <div className="glass" style={{ padding: '4px', borderRadius: '8px', display: 'flex', gap: '4px', pointerEvents: 'auto' }}>
                  <button 
                    className={`btn ${inspectorViewMode === 'canvas' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ padding: '6px 12px', fontSize: '0.8rem', borderRadius: '6px' }}
                    onClick={() => setInspectorViewMode('canvas')}
                  >
                    Visual Canvas
                  </button>
                  <button 
                    className={`btn ${inspectorViewMode === 'table' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ padding: '6px 12px', fontSize: '0.8rem', borderRadius: '6px' }}
                    onClick={() => setInspectorViewMode('table')}
                  >
                    Steps Log Table
                  </button>
                </div>

                <div className="glass" style={{ padding: '8px 16px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '10px', pointerEvents: 'auto' }}>
                  <span style={{ fontSize: '0.85rem' }}>Status:</span>
                  <span className={`badge badge-${inspectorRun.status}`}>
                    {inspectorRun.status}
                  </span>
                  <div style={{ width: '1px', height: '20px', background: 'var(--border-color)' }} />
                  <button
                    title="Re-run with current workflow definition"
                    className="btn btn-secondary"
                    style={{ padding: '4px 10px', fontSize: '0.72rem', gap: '4px', color: 'var(--success)', borderColor: 'rgba(16,185,129,0.3)' }}
                    onClick={async () => {
                      try {
                        showToast('Starting re-run...', 'info');
                        const headers = currentUser?.sso_token ? { Authorization: `Bearer ${currentUser.sso_token}` } : undefined;
                        const res = await axios.post(`/api/runs/${inspectorRun.id}/rerun`, {}, { headers });
                        showToast(`Re-run started: ${res.data.newRunId.slice(0, 8)}...`, 'success');
                        setTimeout(() => handleViewRunInspector(res.data.newRunId), 900);
                      } catch (err: any) {
                        showToast('Re-run failed: ' + (err as any).message, 'error');
                      }
                    }}
                  >
                    <RotateCcw size={12} /> Re-run
                  </button>
                  <button
                    title="Delete this run and archive to audit log"
                    className="btn btn-secondary"
                    style={{ padding: '4px 10px', fontSize: '0.72rem', gap: '4px', color: 'var(--danger)', borderColor: 'rgba(239,68,68,0.3)' }}
                    onClick={() => triggerConfirm(
                      'Delete Run',
                      'Archive and delete this run? It will be saved to the Audit Log.',
                      async () => {
                        await axios.delete(`/api/runs/${inspectorRun.id}`, { data: { reason: 'Deleted from inspector view' } });
                        showToast('Run deleted and archived.', 'success');
                        setPage('runs');
                        fetchRuns(activeWorkflow?.id);
                      },
                      'Delete & Archive'
                    )}
                  >
                    <Trash2 size={12} /> Delete
                  </button>
                </div>
              </div>

              {/* Canvas or Table Renderer */}
              {inspectorViewMode === 'canvas' ? (
                <ReactFlow
                  nodes={nodes}
                  edges={edges}
                  nodeTypes={nodeTypes}
                  onNodeClick={onNodeClick}
                  nodesConnectable={false}
                  nodesDraggable={false}
                  onInit={setInspectorFlowInstance}
                  fitView
                  fitViewOptions={{ maxZoom: 1.2 }}
                >
                  <Controls />
                  <Background color="var(--text-muted)" gap={16} size={1} />
                </ReactFlow>
              ) : (              <div style={{ padding: '80px 24px 24px 24px', height: '100%', overflowY: 'auto' }}>
                {/* Run Summary Bar */}
                <div className="glass" style={{ borderRadius: '12px', padding: '16px 24px', marginBottom: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontSize: '0.65rem', textTransform: 'uppercase', color: 'var(--text-dark)', letterSpacing: '0.08em' }}>Total Steps</span>
                      <span style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-main)', lineHeight: 1 }}>{nodeExecutions.length}</span>
                    </div>
                    <div style={{ width: '1px', height: '36px', background: 'var(--border-color)' }} />
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontSize: '0.65rem', textTransform: 'uppercase', color: 'var(--text-dark)', letterSpacing: '0.08em' }}>Completed</span>
                      <span style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--success)', lineHeight: 1 }}>
                        {nodeExecutions.filter((e: any) => e.status === 'completed').length}
                      </span>
                    </div>
                    <div style={{ width: '1px', height: '36px', background: 'var(--border-color)' }} />
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontSize: '0.65rem', textTransform: 'uppercase', color: 'var(--text-dark)', letterSpacing: '0.08em' }}>Failed</span>
                      <span style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--danger)', lineHeight: 1 }}>
                        {nodeExecutions.filter((e: any) => e.status === 'failed').length}
                      </span>
                    </div>
                    <div style={{ width: '1px', height: '36px', background: 'var(--border-color)' }} />
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontSize: '0.65rem', textTransform: 'uppercase', color: 'var(--text-dark)', letterSpacing: '0.08em' }}>Total Time</span>
                      <span style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--info)', lineHeight: 1 }}>
                        {(() => {
                          const first = nodeExecutions[0]?.started_at;
                          const last = nodeExecutions[nodeExecutions.length - 1]?.completed_at;
                          if (first && last) {
                            const ms = new Date(last).getTime() - new Date(first).getTime();
                            return ms > 1000 ? `${(ms / 1000).toFixed(1)}s` : `${ms}ms`;
                          }
                          return 'â€“';
                        })()}
                      </span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      className="btn btn-secondary"
                      style={{ fontSize: '0.75rem', padding: '6px 12px' }}
                      onClick={() => setExpandedExecId(expandedExecId ? null : 'all')}
                    >
                      {expandedExecId === 'all' ? 'Collapse All' : 'Expand All'}
                    </button>
                  </div>
                </div>

                {/* Timeline Steps */}
                {nodeExecutions.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '80px 0', color: 'var(--text-muted)' }}>
                    <History size={48} style={{ opacity: 0.2, marginBottom: '12px' }} />
                    <h3 style={{ fontSize: '1rem', marginBottom: '4px' }}>No steps executed</h3>
                    <p style={{ fontSize: '0.85rem' }}>Trigger or run the workflow to see step-by-step logs here.</p>
                  </div>
                ) : (
                  <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '0' }}>
                    {/* Vertical connector line */}
                    <div style={{
                      position: 'absolute',
                      left: '19px',
                      top: '38px',
                      bottom: '20px',
                      width: '2px',
                      background: 'linear-gradient(to bottom, var(--accent-glow), transparent)',
                      zIndex: 0
                    }} />

                    {nodeExecutions.map((exec: any, idx: number) => {
                      const started = exec.started_at ? new Date(exec.started_at) : null;
                      const completed = exec.completed_at ? new Date(exec.completed_at) : null;
                      const durationMs = started && completed ? completed.getTime() - started.getTime() : null;
                      const durationStr = durationMs !== null ? (durationMs > 1000 ? `${(durationMs / 1000).toFixed(2)}s` : `${durationMs}ms`) : 'â€“';
                      const isExpanded = expandedExecId === exec.id || expandedExecId === 'all';

                      // Safe string coercions — prevent React error #31 (objects rendered as children)
                      const safeStr = (val: any): string => {
                        if (val === null || val === undefined) return '';
                        if (typeof val === 'string') return val;
                        return JSON.stringify(val, null, 2);
                      };
                      const safeJson = (val: any): string => {
                        if (val === null || val === undefined) return '';
                        try {
                          const parsed = typeof val === 'string' ? JSON.parse(val) : val;
                          return JSON.stringify(parsed, null, 2);
                        } catch {
                          return typeof val === 'string' ? val : JSON.stringify(val);
                        }
                      };

                      const nodeName = safeStr(exec.node_name);
                      const nodeId = safeStr(exec.node_id);
                      const nodeType = safeStr(exec.node_type);
                      const inputDisplay = exec.input_data ? safeJson(exec.input_data) : '— No input data logged —';
                      const outputDisplay = exec.output_data ? safeJson(exec.output_data) : '— No output data logged —';
                      const errorDisplay = exec.error_message ? safeStr(exec.error_message) : null;
                      const logsDisplay = exec.logs ? safeStr(exec.logs) : null;

                      const statusColor = exec.status === 'completed' ? 'var(--success)' : exec.status === 'failed' ? 'var(--danger)' : 'var(--warning)';
                      const statusBg = exec.status === 'completed' ? 'rgba(16,185,129,0.12)' : exec.status === 'failed' ? 'rgba(239,68,68,0.12)' : 'rgba(245,158,11,0.12)';
                      const statusIcon = exec.status === 'completed' ? 'âœ“' : exec.status === 'failed' ? 'âœ•' : 'â³';

                      const typeColors: Record<string, string> = {
                        api: '#818cf8', auth: '#facc15', condition: '#f59e0b', loop: '#f472b6',
                        script: '#c084fc', db_sp: '#22d3ee', wait: '#7dd3fc', trigger: '#34d399'
                      };
                      const typeColor = typeColors[nodeType] || 'var(--text-muted)';

                      return (
                        <div key={exec.id} style={{ position: 'relative', paddingLeft: '48px', paddingBottom: '12px', zIndex: 1 }}>
                          {/* Step Dot */}
                          <div style={{
                            position: 'absolute',
                            left: '0',
                            top: '12px',
                            width: '38px',
                            height: '38px',
                            borderRadius: '50%',
                            background: statusBg,
                            border: `2px solid ${statusColor}`,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 700,
                            fontSize: '0.8rem',
                            color: statusColor,
                            boxShadow: `0 0 12px ${statusColor}40`,
                            zIndex: 2
                          }}>
                            {statusIcon}
                          </div>

                          {/* Step Card */}
                          <div className="glass" style={{
                            borderRadius: '10px',
                            border: `1px solid ${isExpanded ? statusColor + '40' : 'var(--border-color)'}`,
                            overflow: 'hidden',
                            transition: 'border-color 0.2s ease'
                          }}>
                            {/* Card Header Row */}
                            <div
                              style={{
                                display: 'grid',
                                gridTemplateColumns: '1fr auto auto auto auto',
                                alignItems: 'center',
                                gap: '16px',
                                padding: '12px 16px',
                                cursor: 'pointer',
                                userSelect: 'none'
                              }}
                              onClick={() => setExpandedExecId(isExpanded && expandedExecId !== 'all' ? null : exec.id)}
                            >
                              {/* Step Name & ID */}
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                                <div style={{
                                  width: '26px', height: '26px', borderRadius: '6px',
                                  background: `${typeColor}20`, border: `1px solid ${typeColor}60`,
                                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                                  fontSize: '0.65rem', fontWeight: 700, color: typeColor, flexShrink: 0
                                }}>
                                  {(idx + 1)}
                                </div>
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {nodeName}
                                  </div>
                                  <div style={{ fontSize: '0.65rem', color: 'var(--text-dark)', fontFamily: 'var(--font-mono)' }}>
                                    id: {nodeId}
                                  </div>
                                </div>
                              </div>

                              {/* Type Badge */}
                              <span style={{
                                padding: '3px 8px', borderRadius: '4px',
                                background: `${typeColor}15`, border: `1px solid ${typeColor}40`,
                                fontSize: '0.7rem', fontWeight: 600, color: typeColor, textTransform: 'uppercase',
                                fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap'
                              }}>
                                {nodeType}
                              </span>

                              {/* Status Badge */}
                              <span className={`badge badge-${exec.status}`} style={{ whiteSpace: 'nowrap' }}>
                                {exec.status}
                              </span>

                              {/* Duration */}
                              <div style={{ textAlign: 'right', minWidth: '60px' }}>
                                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-main)', fontFamily: 'var(--font-mono)' }}>{durationStr}</div>
                                <div style={{ fontSize: '0.65rem', color: 'var(--text-dark)' }}>duration</div>
                              </div>

                              {/* Expand Toggle */}
                              <div style={{
                                width: '28px', height: '28px', borderRadius: '6px',
                                background: 'rgba(255,255,255,0.05)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                color: 'var(--text-muted)', fontSize: '0.8rem',
                                transition: 'transform 0.2s ease',
                                transform: isExpanded ? 'rotate(90deg)' : 'none',
                                flexShrink: 0
                              }}>
                                ›
                              </div>
                            </div>

                            {/* Expanded Detail Panel */}
                            {isExpanded && (
                              <div style={{ borderTop: `1px solid ${statusColor}25`, background: 'rgba(0,0,0,0.2)' }}>
                                {/* Timestamps Bar */}
                                <div style={{ display: 'flex', gap: '24px', padding: '10px 16px', borderBottom: '1px solid var(--border-color)', flexWrap: 'wrap' }}>
                                  <div>
                                    <span style={{ fontSize: '0.65rem', color: 'var(--text-dark)', textTransform: 'uppercase' }}>Started At</span>
                                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                                      {started ? started.toLocaleTimeString() : 'â€“'}
                                    </div>
                                  </div>
                                  <div>
                                    <span style={{ fontSize: '0.65rem', color: 'var(--text-dark)', textTransform: 'uppercase' }}>Completed At</span>
                                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                                      {completed ? completed.toLocaleTimeString() : 'Still running...'}
                                    </div>
                                  </div>
                                  <div>
                                    <span style={{ fontSize: '0.65rem', color: 'var(--text-dark)', textTransform: 'uppercase' }}>Execution ID</span>
                                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                                      {exec.id?.slice(0, 16)}...
                                    </div>
                                  </div>
                                </div>

                                {/* Error Banner */}
                                {errorDisplay && (
                                  <div style={{ margin: '12px 16px 0', padding: '10px 14px', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '8px', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                                    <AlertCircle size={16} color="var(--danger)" style={{ flexShrink: 0, marginTop: '1px' }} />
                                    <div>
                                      <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--danger)', marginBottom: '4px', textTransform: 'uppercase' }}>Handled Exception</div>
                                      <code style={{ fontSize: '0.78rem', color: '#fca5a5', fontFamily: 'var(--font-mono)', whiteSpace: 'pre-wrap', lineHeight: '1.5' }}>
                                        {errorDisplay}
                                      </code>
                                    </div>
                                  </div>
                                )}

                                {/* 3-column detail grid */}
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', padding: '12px 16px' }}>
                                  {/* Input */}
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                      <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent-light)' }} />
                                      <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--accent-light)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                                        Step Input / Config
                                      </span>
                                    </div>
                                    <pre style={{
                                      background: 'rgba(0,0,0,0.35)',
                                      border: '1px solid rgba(99,102,241,0.2)',
                                      borderRadius: '8px',
                                      padding: '12px',
                                      fontSize: '0.72rem',
                                      maxHeight: '200px',
                                      overflowY: 'auto',
                                      color: '#cbd5e1',
                                      fontFamily: 'var(--font-mono)',
                                      whiteSpace: 'pre-wrap',
                                      wordBreak: 'break-word',
                                      margin: 0,
                                      lineHeight: '1.5'
                                    }}>
                                      {inputDisplay}
                                    </pre>
                                  </div>

                                  {/* Output */}
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                      <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--success)' }} />
                                      <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--success)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                                        Step Output / Result
                                      </span>
                                    </div>
                                    <pre style={{
                                      background: 'rgba(0,0,0,0.35)',
                                      border: '1px solid rgba(16,185,129,0.2)',
                                      borderRadius: '8px',
                                      padding: '12px',
                                      fontSize: '0.72rem',
                                      maxHeight: '200px',
                                      overflowY: 'auto',
                                      color: '#cbd5e1',
                                      fontFamily: 'var(--font-mono)',
                                      whiteSpace: 'pre-wrap',
                                      wordBreak: 'break-word',
                                      margin: 0,
                                      lineHeight: '1.5'
                                    }}>
                                      {outputDisplay}
                                    </pre>
                                  </div>
                                </div>

                                {/* Execution Logs Console */}
                                <div style={{ padding: '0 16px 16px 16px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <Terminal size={13} color="var(--info)" />
                                    <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--info)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                                      Execution Console Logs
                                    </span>
                                  </div>
                                  <div style={{
                                    background: '#0a0e14',
                                    border: '1px solid rgba(6,182,212,0.2)',
                                    borderRadius: '8px',
                                    padding: '12px 14px',
                                    fontFamily: 'var(--font-mono)',
                                    fontSize: '0.72rem',
                                    color: '#94a3b8',
                                    maxHeight: '160px',
                                    overflowY: 'auto',
                                    lineHeight: '1.7',
                                    whiteSpace: 'pre-wrap'
                                  }}>
                                    {logsDisplay ? logsDisplay.split('\n').map((line: string, i: number) => (
                                      <div key={i} style={{ display: 'flex', gap: '8px' }}>
                                        <span style={{ color: '#475569', userSelect: 'none', minWidth: '18px', textAlign: 'right', flexShrink: 0 }}>{i + 1}</span>
                                        <span style={{ color: line.startsWith('Execution failed') || line.startsWith('Starting execution') ? '#7dd3fc' : '#94a3b8' }}>{line}</span>
                                      </div>
                                    )) : (
                                      <span style={{ color: '#475569', fontStyle: 'italic' }}>No console output recorded for this step.</span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
            </div>

            {/* Read-only logs inspector right drawer */}
            {/* Read-only logs inspector right drawer — only show if a node is selected */}
            {inspectorViewMode === 'canvas' && selectedInspectorNode && (
              <div className="details-drawer glass" style={{ width: '28%', minWidth: '260px', maxWidth: '480px', height: '100%', flexShrink: 0 }}>
                <div className="drawer-header">
                  <div>
                    <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>
                      {selectedInspectorNode.flowNode.data.label}
                    </h3>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      Execution ID: {selectedInspectorNode.execution?.id || 'Skipped/Queued'}
                    </span>
                  </div>
                  <button 
                    onClick={() => setSelectedInspectorNode(null)} 
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="drawer-body">
                  <div className="form-group">
                    <label className="form-label">Step Type</label>
                    <span style={{ fontSize: '0.85rem', textTransform: 'uppercase', color: 'var(--accent-light)' }}>
                      {selectedInspectorNode.flowNode.data.type}
                    </span>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Execution Status</label>
                    <span className={`badge badge-${selectedInspectorNode.execution?.status || 'skipped'}`} style={{ width: 'fit-content' }}>
                      {selectedInspectorNode.execution?.status || 'skipped'}
                    </span>
                  </div>

                  {selectedInspectorNode.execution ? (
                    <>
                      <div className="form-group">
                        <label className="form-label">Execution Logs</label>
                        <div className="log-console">
                          {selectedInspectorNode.execution.logs || 'No logs generated.'}
                        </div>
                      </div>

                      {selectedInspectorNode.execution.output_data && (
                        <div className="form-group">
                          <label className="form-label">Output Payload</label>
                          <pre style={{ 
                            background: 'rgba(0,0,0,0.3)', 
                            border: '1px solid var(--border-color)',
                            borderRadius: '8px', 
                            padding: '12px', 
                            fontSize: '0.75rem', 
                            overflowX: 'auto',
                            fontFamily: 'var(--font-mono)',
                            color: '#93c5fd'
                          }}>
                            {JSON.stringify(selectedInspectorNode.execution.output_data, null, 2)}
                          </pre>
                        </div>
                      )}

                      {selectedInspectorNode.execution.error_message && (
                        <div className="form-group">
                          <label className="form-label" style={{ color: 'var(--danger)' }}>Error Details</label>
                          <span style={{ fontSize: '0.85rem', color: 'var(--danger)' }}>
                            {selectedInspectorNode.execution.error_message}
                          </span>
                        </div>
                      )}
                    </>
                  ) : (
                    <div style={{ textAlign: 'center', padding: '40px 10px', color: 'var(--text-dark)', display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'center' }}>
                      <AlertCircle size={28} />
                      <p>This node was skipped or not executed in this path flow.</p>
                    </div>
                  )}
                </div>
              </div>
            )}

          </div>
        )}

        {page === 'workflow_settings' && activeWorkflow && editingConfigWf && (
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflowY: 'auto' }}>
            <div className="top-header">
              <div className="page-title-area" style={{ flexDirection: 'row', alignItems: 'center', gap: '12px' }}>
                <button className="btn btn-secondary" style={{ padding: '8px' }} onClick={() => setPage('editor')}>
                  <ArrowLeft size={16} />
                </button>
                <div>
                  <h1 className="page-title">Workflow Settings</h1>
                  <span className="page-subtitle">Configure parameters, failure emails, and variables schema for <strong>{activeWorkflow.name}</strong></span>
                </div>
              </div>
            </div>

            <div style={{ padding: '30px', flex: 1 }}>
              <form onSubmit={handleSaveWorkflowConfig}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px', marginBottom: '24px' }}>
                  {/* Left Column: Properties & Endpoints */}
                  <div className="glass" style={{ padding: '24px', borderRadius: '12px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <h2 style={{ fontSize: '1rem', fontWeight: 700, borderBottom: '1px solid var(--border-color)', paddingBottom: '10px', margin: 0 }}>General Configurations</h2>
                    
                    <div className="form-group">
                      <label className="form-label">Workflow Name</label>
                      <input 
                        type="text" 
                        className="form-input" 
                        required
                        value={editingConfigWf.name || ''} 
                        onChange={(e) => setEditingConfigWf({ ...editingConfigWf, name: e.target.value })}
                        placeholder="E.g., Synced Lead Pipeline"
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>Automation Activation Status</span>
                        <span className={`badge badge-${editingConfigWf.active === 1 ? 'completed' : 'failed'}`} style={{ fontSize: '0.7rem', padding: '2px 8px' }}>
                          {editingConfigWf.active === 1 ? 'Active / Running' : 'Inactive / Stopped'}
                        </span>
                      </label>
                      <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                        <button
                          type="button"
                          className={`btn ${editingConfigWf.active === 1 ? 'btn-primary' : 'btn-secondary'}`}
                          style={{ flex: 1, gap: '6px', height: '36px', borderColor: editingConfigWf.active === 1 ? 'var(--success)' : undefined }}
                          onClick={() => setEditingConfigWf({ ...editingConfigWf, active: 1 })}
                        >
                          <Play size={14} /> Start / Activate
                        </button>
                        <button
                          type="button"
                          className={`btn ${editingConfigWf.active === 0 ? 'btn-danger' : 'btn-secondary'}`}
                          style={{ flex: 1, gap: '6px', height: '36px', borderColor: editingConfigWf.active === 0 ? 'var(--danger)' : undefined }}
                          onClick={() => setEditingConfigWf({ ...editingConfigWf, active: 0 })}
                        >
                          <Square size={14} /> Stop / Deactivate
                        </button>
                      </div>
                      <span className="page-subtitle" style={{ fontSize: '0.68rem', marginTop: '6px', display: 'block' }}>
                        Activating this workflow will initialize automatic triggers (timers, watchers, webhooks). Deactivating will stop them.
                      </span>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Trigger Event Type</label>
                      <select 
                        className="form-select" 
                        value={editingConfigWf.trigger_type || 'manual'} 
                        onChange={(e) => setEditingConfigWf({ 
                          ...editingConfigWf, 
                          trigger_type: e.target.value,
                          // Initialize default trigger_config values if changing type
                          trigger_config: editingConfigWf.trigger_config || {
                            folderPath: '',
                            pattern: '*.*',
                            dbType: 'sqlite',
                            connectionString: '',
                            query: '',
                            markAsProcessedQuery: '',
                            primaryKey: '',
                            intervalMs: 5000,
                            type: 'interval',
                            intervalMins: 5,
                            repeated: 'daily',
                            time: '12:00',
                            dayOfWeek: 0,
                            dayOfMonth: 1,
                            layoutDirection: 'horizontal'
                          }
                        })}
                      >
                        <option value="manual">Manual Trigger Only (REST API / UI button)</option>
                        <option value="webhook">HTTP Webhook Listener (Accepts JSON body POSTs)</option>
                        <option value="file_watcher">Filesystem Watcher (Fires when file is created)</option>
                        <option value="db_poller">Database Entry Watcher (Queries target DB table periodically)</option>
                        <option value="timer">Timer / Scheduler Trigger (Interval or Calendar Schedule)</option>
                      </select>
                    </div>

                    {/* Dynamic trigger configurations inputs inside settings page */}
                    {editingConfigWf.trigger_type === 'file_watcher' && (
                      <fieldset style={{ border: '1px solid var(--border-color)', borderRadius: '8px', padding: '16px', marginBottom: '16px' }}>
                        <legend style={{ fontSize: '0.8rem', fontWeight: 'bold', color: 'var(--accent-light)', padding: '0 8px' }}>File Trigger Config</legend>
                        
                        <div className="form-group">
                          <label className="form-label">Watch Directory Path</label>
                          <input 
                            type="text" 
                            className="form-input" 
                            required
                            value={editingConfigWf.trigger_config?.folderPath || ''}
                            onChange={(e) => setEditingConfigWf({
                              ...editingConfigWf,
                              trigger_config: { ...editingConfigWf.trigger_config, folderPath: e.target.value }
                            })}
                            placeholder="E.g., D:/Projects/workflow/temp_watcher" 
                          />
                        </div>

                        <div className="form-group">
                          <label className="form-label">File Pattern Glob</label>
                          <input 
                            type="text" 
                            className="form-input" 
                            value={editingConfigWf.trigger_config?.pattern || '*.*'}
                            onChange={(e) => setEditingConfigWf({
                              ...editingConfigWf,
                              trigger_config: { ...editingConfigWf.trigger_config, pattern: e.target.value }
                            })}
                            placeholder="E.g., *.json or *.*" 
                          />
                        </div>
                      </fieldset>
                    )}

                    {editingConfigWf.trigger_type === 'db_poller' && (
                      <fieldset style={{ border: '1px solid var(--border-color)', borderRadius: '8px', padding: '16px', marginBottom: '16px' }}>
                        <legend style={{ fontSize: '0.8rem', fontWeight: 'bold', color: 'var(--accent-light)', padding: '0 8px' }}>Database Poller Config</legend>

                        <div className="form-group">
                          <label className="form-label">Target Database Type</label>
                          <select 
                            className="form-select"
                            value={editingConfigWf.trigger_config?.dbType || 'sqlite'}
                            onChange={(e) => setEditingConfigWf({
                              ...editingConfigWf,
                              trigger_config: { ...editingConfigWf.trigger_config, dbType: e.target.value }
                            })}
                          >
                            <option value="sqlite">SQLite</option>
                            <option value="postgres">PostgreSQL</option>
                            <option value="mysql">MySQL</option>
                            <option value="mssql">MSSQL</option>
                          </select>
                        </div>

                        <div className="form-group">
                          <label className="form-label">Connection String</label>
                          <input 
                            type="text" 
                            className="form-input" 
                            required
                            value={editingConfigWf.trigger_config?.connectionString || ''}
                            onChange={(e) => setEditingConfigWf({
                              ...editingConfigWf,
                              trigger_config: { ...editingConfigWf.trigger_config, connectionString: e.target.value }
                            })}
                            placeholder="Connection URL or sqlite file path" 
                          />
                        </div>

                        <div className="form-group">
                          <label className="form-label">Polling Query SQL</label>
                          <textarea 
                            className="form-textarea" 
                            rows={2}
                            required
                            value={editingConfigWf.trigger_config?.query || ''}
                            onChange={(e) => setEditingConfigWf({
                              ...editingConfigWf,
                              trigger_config: { ...editingConfigWf.trigger_config, query: e.target.value }
                            })}
                            placeholder="SELECT * FROM transactions WHERE status = 'pending' LIMIT 5" 
                          />
                        </div>

                        <div className="form-group">
                          <label className="form-label">Mark as Processed SQL Query</label>
                          <input 
                            type="text" 
                            className="form-input" 
                            value={editingConfigWf.trigger_config?.markAsProcessedQuery || ''}
                            onChange={(e) => setEditingConfigWf({
                              ...editingConfigWf,
                              trigger_config: { ...editingConfigWf.trigger_config, markAsProcessedQuery: e.target.value }
                            })}
                            placeholder="UPDATE transactions SET status = 'processed' WHERE id = ?" 
                          />
                        </div>

                        <div className="form-group">
                          <label className="form-label">Primary Key Column Name</label>
                          <input 
                            type="text" 
                            className="form-input" 
                            value={editingConfigWf.trigger_config?.primaryKey || ''}
                            onChange={(e) => setEditingConfigWf({
                              ...editingConfigWf,
                              trigger_config: { ...editingConfigWf.trigger_config, primaryKey: e.target.value }
                            })}
                            placeholder="E.g., id or transaction_id" 
                          />
                        </div>

                        <div className="form-group">
                          <label className="form-label">Polling Interval (ms)</label>
                          <input 
                            type="number" 
                            className="form-input" 
                            min={1000}
                            value={editingConfigWf.trigger_config?.intervalMs || 5000}
                            onChange={(e) => setEditingConfigWf({
                              ...editingConfigWf,
                              trigger_config: { ...editingConfigWf.trigger_config, intervalMs: Number(e.target.value) }
                            })}
                          />
                        </div>
                      </fieldset>
                    )}

                    {editingConfigWf.trigger_type === 'timer' && (
                      <fieldset style={{ border: '1px solid var(--border-color)', borderRadius: '8px', padding: '16px', marginBottom: '16px' }}>
                        <legend style={{ fontSize: '0.8rem', fontWeight: 'bold', color: 'var(--accent-light)', padding: '0 8px' }}>Timer / Calendar Config</legend>

                        <div className="form-group">
                          <label className="form-label">Timer Mode</label>
                          <select
                            className="form-select"
                            value={editingConfigWf.trigger_config?.type || 'interval'}
                            onChange={(e) => setEditingConfigWf({
                              ...editingConfigWf,
                              trigger_config: { ...editingConfigWf.trigger_config, type: e.target.value }
                            })}
                          >
                            <option value="interval">Run at regular intervals</option>
                            <option value="schedule">Run on calendar schedule</option>
                          </select>
                        </div>

                        {(editingConfigWf.trigger_config?.type || 'interval') === 'interval' ? (
                          <div className="form-group">
                            <label className="form-label">Run every (Minutes)</label>
                            <input
                              type="number"
                              className="form-input"
                              min={1}
                              value={editingConfigWf.trigger_config?.intervalMins || 5}
                              onChange={(e) => setEditingConfigWf({
                                ...editingConfigWf,
                                trigger_config: { ...editingConfigWf.trigger_config, intervalMins: Number(e.target.value) }
                              })}
                            />
                          </div>
                        ) : (
                          <>
                            <div className="form-group">
                              <label className="form-label">Frequency</label>
                              <select
                                className="form-select"
                                value={editingConfigWf.trigger_config?.repeated || 'daily'}
                                onChange={(e) => setEditingConfigWf({
                                  ...editingConfigWf,
                                  trigger_config: { ...editingConfigWf.trigger_config, repeated: e.target.value }
                                })}
                              >
                                <option value="daily">Daily</option>
                                <option value="weekly">Weekly</option>
                                <option value="monthly">Monthly</option>
                              </select>
                            </div>

                            <div className="form-group">
                              <label className="form-label">Scheduled Time (24h HH:MM format)</label>
                              <input
                                type="text"
                                className="form-input"
                                value={editingConfigWf.trigger_config?.time || '12:00'}
                                onChange={(e) => setEditingConfigWf({
                                  ...editingConfigWf,
                                  trigger_config: { ...editingConfigWf.trigger_config, time: e.target.value }
                                })}
                              />
                            </div>

                            {editingConfigWf.trigger_config?.repeated === 'weekly' && (
                              <div className="form-group">
                                <label className="form-label">Day of Week (0-6, Sunday=0)</label>
                                <input
                                  type="number"
                                  className="form-input"
                                  min={0}
                                  max={6}
                                  value={editingConfigWf.trigger_config?.dayOfWeek || 0}
                                  onChange={(e) => setEditingConfigWf({
                                    ...editingConfigWf,
                                    trigger_config: { ...editingConfigWf.trigger_config, dayOfWeek: Number(e.target.value) }
                                  })}
                                />
                              </div>
                            )}

                            {editingConfigWf.trigger_config?.repeated === 'monthly' && (
                              <div className="form-group">
                                <label className="form-label">Day of Month (1-31)</label>
                                <input
                                  type="number"
                                  className="form-input"
                                  min={1}
                                  max={31}
                                  value={editingConfigWf.trigger_config?.dayOfMonth || 1}
                                  onChange={(e) => setEditingConfigWf({
                                    ...editingConfigWf,
                                    trigger_config: { ...editingConfigWf.trigger_config, dayOfMonth: Number(e.target.value) }
                                  })}
                                />
                              </div>
                            )}
                          </>
                        )}
                      </fieldset>
                    )}

                    <div className="form-group">
                      <label className="form-label">Description</label>
                      <textarea 
                        className="form-textarea" 
                        rows={4} 
                        value={editingConfigWf.description || ''} 
                        onChange={(e) => setEditingConfigWf({ ...editingConfigWf, description: e.target.value })}
                        placeholder="Provide details about what operations this workflow performs..."
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div className="form-group">
                        <label className="form-label">Friendly Invocation Alias</label>
                        <input 
                          type="text" 
                          className="form-input" 
                          value={editingConfigWf.alias || ''} 
                          onChange={(e) => setEditingConfigWf({ ...editingConfigWf, alias: e.target.value })}
                          placeholder="E.g., process-leads"
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">API Authentication Token</label>
                        <input 
                          type="text" 
                          className="form-input" 
                          value={editingConfigWf.auth_token || ''} 
                          onChange={(e) => setEditingConfigWf({ ...editingConfigWf, auth_token: e.target.value })}
                          placeholder="E.g., token_key_xyz"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Alerts & Schemas */}
                  <div className="glass" style={{ padding: '24px', borderRadius: '12px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <h2 style={{ fontSize: '1rem', fontWeight: 700, borderBottom: '1px solid var(--border-color)', paddingBottom: '10px', margin: 0 }}>Alert Notification Settings</h2>

                    <div className="form-group">
                      <label className="form-label" style={{ color: 'var(--warning)', fontWeight: 600 }}>Failed Flow Email Notifications</label>
                      <input 
                        type="text" 
                        className="form-input" 
                        value={editingConfigWf.settings?.failureEmails || ''} 
                        onChange={(e) => setEditingConfigWf({ 
                          ...editingConfigWf, 
                          settings: { ...editingConfigWf.settings, failureEmails: e.target.value } 
                        })}
                        placeholder="alerts@company.com, ops@company.com"
                      />
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block', marginTop: '6px', lineHeight: 1.4 }}>
                        ðŸ’¡ Enter one or multiple email addresses separated by commas. If a step fails and terminates the run, a simulated failure alert email will be sent and logged in the backend.
                      </span>
                    </div>

                    <h2 style={{ fontSize: '1rem', fontWeight: 700, borderBottom: '1px solid var(--border-color)', paddingBottom: '10px', margin: '8px 0 0 0' }}>Data Schemas</h2>

                    <div className="form-group">
                      <label className="form-label">Input Variables Schema (JSON Template)</label>
                      <textarea 
                        className="form-textarea" 
                        style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}
                        rows={3} 
                        value={editingConfigWf.input_schema || ''} 
                        onChange={(e) => setEditingConfigWf({ ...editingConfigWf, input_schema: e.target.value })}
                        placeholder="{}"
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Output Variables Schema (JSON Template)</label>
                      <textarea 
                        className="form-textarea" 
                        style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}
                        rows={3} 
                        value={editingConfigWf.result_schema || ''} 
                        onChange={(e) => setEditingConfigWf({ ...editingConfigWf, result_schema: e.target.value })}
                        placeholder="{}"
                      />
                    </div>
                  </div>
                </div>

                {/* Info and invoker guidance */}
                <div className="glass" style={{ padding: '20px', borderRadius: '12px', marginBottom: '24px' }}>
                  <h3 style={{ fontSize: '0.85rem', fontWeight: 700, margin: '0 0 10px 0', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Workflow Invocation Reference</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.78rem' }}>
                    {editingConfigWf.trigger_type === 'webhook' && (
                      <div>
                        <span style={{ display: 'block', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '4px' }}>Webhook Trigger Endpoint:</span>
                        <code style={{ display: 'block', padding: '6px 10px', borderRadius: '4px', background: 'rgba(0,0,0,0.25)', fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--accent-light)' }}>
                          {window.location.origin}/api/workflows/{editingConfigWf.id}/webhook
                        </code>
                      </div>
                    )}

                    {editingConfigWf.alias && (
                      <div>
                        <span style={{ display: 'block', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '4px' }}>Friendly URL Trigger:</span>
                        <code style={{ display: 'block', padding: '6px 10px', borderRadius: '4px', background: 'rgba(0,0,0,0.25)', fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--accent-light)' }}>
                          {window.location.origin}/api/{activeProject?.name || 'Default'}/{editingConfigWf.alias}
                        </code>
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setPage('editor')}>Back to Designer</button>
                  <button type="submit" className="btn btn-primary">Save Settings</button>
                </div>
              </form>
            </div>
          </div>
        )}

      </div>

      {/* MODAL: CREATE PROJECT */}
      {showProjectModal && (
        <div className="modal-overlay">
          <div className="modal-content glass" style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                {isEditingProject ? 'Edit Project Details' : 'Create New Project'}
              </h2>
              <button 
                onClick={() => {
                  setShowProjectModal(false);
                  setIsEditingProject(false);
                  setEditingProjectId(null);
                  setNewProject({ name: '', description: '' });
                }}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleCreateProject}>
              <div className="form-group">
                <label className="form-label">Project Name</label>
                <input 
                  type="text" 
                  className="form-input" 
                  required
                  value={newProject.name} 
                  onChange={(e) => setNewProject({ ...newProject, name: e.target.value })}
                  placeholder="E.g., Production Billing Pipelines" 
                />
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea 
                  className="form-textarea" 
                  rows={2}
                  value={newProject.description} 
                  onChange={(e) => setNewProject({ ...newProject, description: e.target.value })}
                  placeholder="Describe the scope of this workflow group..." 
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => {
                    setShowProjectModal(false);
                    setIsEditingProject(false);
                    setEditingProjectId(null);
                    setNewProject({ name: '', description: '' });
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {isEditingProject ? 'Save Changes' : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE WORKFLOW */}
      {showWorkflowModal && (
        <div className="modal-overlay">
          <div className="modal-content glass" style={{ maxWidth: '850px', width: '90%' }}>
            <div className="modal-header">
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Create New Workflow</h2>
              <button 
                onClick={() => setShowWorkflowModal(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleCreateWorkflow} style={{ maxHeight: '75vh', overflowY: 'auto', paddingRight: '4px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
                {/* Left Column: General & Trigger configurations */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">Workflow Name</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      required
                      value={newWorkflow.name} 
                      onChange={(e) => setNewWorkflow({ ...newWorkflow, name: e.target.value })}
                      placeholder="E.g., Sync Bank Transactions" 
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Description</label>
                    <textarea 
                      className="form-textarea" 
                      rows={2}
                      value={newWorkflow.description} 
                      onChange={(e) => setNewWorkflow({ ...newWorkflow, description: e.target.value })}
                      placeholder="What operations does this sequence handle?" 
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Trigger Event Type</label>
                    <select 
                      className="form-select"
                      value={newWorkflow.trigger_type}
                      onChange={(e) => setNewWorkflow({ ...newWorkflow, trigger_type: e.target.value })}
                    >
                      <option value="manual">Manual Trigger Only (REST API / UI button)</option>
                      <option value="webhook">HTTP Webhook Listener (Accepts JSON body POSTs)</option>
                      <option value="file_watcher">Filesystem Watcher (Fires when file is created)</option>
                      <option value="db_poller">Database Entry Watcher (Queries target DB table periodically)</option>
                      <option value="timer">Timer / Scheduler Trigger (Interval or Calendar Schedule)</option>
                    </select>
                  </div>

                  {/* Dynamic trigger configurations inputs */}
                  {newWorkflow.trigger_type === 'file_watcher' && (
                    <fieldset style={{ border: '1px solid var(--border-color)', borderRadius: '8px', padding: '16px', marginBottom: '16px' }}>
                      <legend style={{ fontSize: '0.8rem', fontWeight: 'bold', color: 'var(--accent-light)', padding: '0 8px' }}>File Trigger Config</legend>
                      
                      <div className="form-group">
                        <label className="form-label">Watch Directory Path</label>
                        <input 
                          type="text" 
                          className="form-input" 
                          required
                          value={newWorkflow.trigger_config.folderPath}
                          onChange={(e) => setNewWorkflow({
                            ...newWorkflow,
                            trigger_config: { ...newWorkflow.trigger_config, folderPath: e.target.value }
                          })}
                          placeholder="E.g., D:/Projects/workflow/temp_watcher" 
                        />
                      </div>

                      <div className="form-group">
                        <label className="form-label">File Pattern Glob</label>
                        <input 
                          type="text" 
                          className="form-input" 
                          value={newWorkflow.trigger_config.pattern}
                          onChange={(e) => setNewWorkflow({
                            ...newWorkflow,
                            trigger_config: { ...newWorkflow.trigger_config, pattern: e.target.value }
                          })}
                          placeholder="E.g., *.json or *.*" 
                        />
                      </div>
                    </fieldset>
                  )}

                  {newWorkflow.trigger_type === 'db_poller' && (
                    <fieldset style={{ border: '1px solid var(--border-color)', borderRadius: '8px', padding: '16px', marginBottom: '16px' }}>
                      <legend style={{ fontSize: '0.8rem', fontWeight: 'bold', color: 'var(--accent-light)', padding: '0 8px' }}>Database Poller Config</legend>

                      <div className="form-group">
                        <label className="form-label">Target Database Type</label>
                        <select 
                          className="form-select"
                          value={newWorkflow.trigger_config.dbType}
                          onChange={(e) => setNewWorkflow({
                            ...newWorkflow,
                            trigger_config: { ...newWorkflow.trigger_config, dbType: e.target.value }
                          })}
                        >
                          <option value="sqlite">SQLite</option>
                          <option value="postgres">PostgreSQL</option>
                          <option value="mysql">MySQL</option>
                          <option value="mssql">MSSQL</option>
                        </select>
                      </div>

                      <div className="form-group">
                        <label className="form-label">Connection String</label>
                        <input 
                          type="text" 
                          className="form-input" 
                          required
                          value={newWorkflow.trigger_config.connectionString}
                          onChange={(e) => setNewWorkflow({
                            ...newWorkflow,
                            trigger_config: { ...newWorkflow.trigger_config, connectionString: e.target.value }
                          })}
                          placeholder="Connection URL or sqlite file path" 
                        />
                      </div>

                      <div className="form-group">
                        <label className="form-label">Polling Query SQL</label>
                        <textarea 
                          className="form-textarea" 
                          rows={2}
                          required
                          value={newWorkflow.trigger_config.query}
                          onChange={(e) => setNewWorkflow({
                            ...newWorkflow,
                            trigger_config: { ...newWorkflow.trigger_config, query: e.target.value }
                          })}
                          placeholder="SELECT * FROM transactions WHERE status = 'pending' LIMIT 5" 
                        />
                      </div>

                      <div className="form-group">
                        <label className="form-label">Mark as Processed SQL Query</label>
                        <input 
                          type="text" 
                          className="form-input" 
                          value={newWorkflow.trigger_config.markAsProcessedQuery}
                          onChange={(e) => setNewWorkflow({
                            ...newWorkflow,
                            trigger_config: { ...newWorkflow.trigger_config, markAsProcessedQuery: e.target.value }
                          })}
                          placeholder="UPDATE transactions SET status = 'processed' WHERE id = ?" 
                        />
                      </div>

                      <div className="form-group">
                        <label className="form-label">Primary Key Column Name</label>
                        <input 
                          type="text" 
                          className="form-input" 
                          value={newWorkflow.trigger_config.primaryKey}
                          onChange={(e) => setNewWorkflow({
                            ...newWorkflow,
                            trigger_config: { ...newWorkflow.trigger_config, primaryKey: e.target.value }
                          })}
                          placeholder="E.g., id or transaction_id" 
                        />
                      </div>

                      <div className="form-group">
                        <label className="form-label">Polling Interval (ms)</label>
                        <input 
                          type="number" 
                          className="form-input" 
                          min={1000}
                          value={newWorkflow.trigger_config.intervalMs}
                          onChange={(e) => setNewWorkflow({
                            ...newWorkflow,
                            trigger_config: { ...newWorkflow.trigger_config, intervalMs: Number(e.target.value) }
                          })}
                        />
                      </div>
                    </fieldset>
                  )}

                  {newWorkflow.trigger_type === 'timer' && (
                    <fieldset style={{ border: '1px solid var(--border-color)', borderRadius: '8px', padding: '16px', marginBottom: '16px' }}>
                      <legend style={{ fontSize: '0.8rem', fontWeight: 'bold', color: 'var(--accent-light)', padding: '0 8px' }}>Timer / Calendar Config</legend>

                      <div className="form-group">
                        <label className="form-label">Timer Mode</label>
                        <select
                          className="form-select"
                          value={newWorkflow.trigger_config.type || 'interval'}
                          onChange={(e) => setNewWorkflow({
                            ...newWorkflow,
                            trigger_config: { ...newWorkflow.trigger_config, type: e.target.value }
                          })}
                        >
                          <option value="interval">Run at regular intervals</option>
                          <option value="schedule">Run on calendar schedule</option>
                        </select>
                      </div>

                      {(newWorkflow.trigger_config.type || 'interval') === 'interval' ? (
                        <div className="form-group">
                          <label className="form-label">Run every (Minutes)</label>
                          <input
                            type="number"
                            className="form-input"
                            min={1}
                            value={newWorkflow.trigger_config.intervalMins || 5}
                            onChange={(e) => setNewWorkflow({
                              ...newWorkflow,
                              trigger_config: { ...newWorkflow.trigger_config, intervalMins: Number(e.target.value) }
                            })}
                          />
                        </div>
                      ) : (
                        <>
                          <div className="form-group">
                            <label className="form-label">Frequency</label>
                            <select
                              className="form-select"
                              value={newWorkflow.trigger_config.repeated || 'daily'}
                              onChange={(e) => setNewWorkflow({
                                ...newWorkflow,
                                trigger_config: { ...newWorkflow.trigger_config, repeated: e.target.value }
                              })}
                            >
                              <option value="daily">Daily</option>
                              <option value="weekly">Weekly</option>
                              <option value="monthly">Monthly</option>
                            </select>
                          </div>

                          <div className="form-group">
                            <label className="form-label">Scheduled Time (24h HH:MM format)</label>
                            <input
                              type="text"
                              className="form-input"
                              value={newWorkflow.trigger_config.time || '12:00'}
                              onChange={(e) => setNewWorkflow({
                                ...newWorkflow,
                                trigger_config: { ...newWorkflow.trigger_config, time: e.target.value }
                              })}
                            />
                          </div>

                          {newWorkflow.trigger_config.repeated === 'weekly' && (
                            <div className="form-group">
                              <label className="form-label">Day of Week (0-6, Sunday=0)</label>
                              <input
                                type="number"
                                className="form-input"
                                min={0}
                                max={6}
                                value={newWorkflow.trigger_config.dayOfWeek || 0}
                                onChange={(e) => setNewWorkflow({
                                  ...newWorkflow,
                                  trigger_config: { ...newWorkflow.trigger_config, dayOfWeek: Number(e.target.value) }
                                })}
                              />
                            </div>
                          )}

                          {newWorkflow.trigger_config.repeated === 'monthly' && (
                            <div className="form-group">
                              <label className="form-label">Day of Month (1-31)</label>
                              <input
                                type="number"
                                className="form-input"
                                min={1}
                                max={31}
                                value={newWorkflow.trigger_config.dayOfMonth || 1}
                                onChange={(e) => setNewWorkflow({
                                  ...newWorkflow,
                                  trigger_config: { ...newWorkflow.trigger_config, dayOfMonth: Number(e.target.value) }
                                })}
                              />
                            </div>
                          )}
                        </>
                      )}
                    </fieldset>
                  )}
                </div>

                {/* Right Column: Schemas & Integration variables */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">API Custom URL Alias (Optional)</label>
                    <input
                      type="text"
                      className="form-input"
                      value={newWorkflow.alias || ''}
                      onChange={(e) => setNewWorkflow({ ...newWorkflow, alias: e.target.value })}
                      placeholder="E.g., process-leads"
                    />
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Allows calling this workflow using <code>/api/workflows/alias/{"{alias}"}</code> instead of ID</span>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Authorization Token (Optional)</label>
                    <input
                      type="text"
                      className="form-input"
                      value={newWorkflow.auth_token || ''}
                      onChange={(e) => setNewWorkflow({ ...newWorkflow, auth_token: e.target.value })}
                      placeholder="E.g., custom_token_xyz"
                    />
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>If set, external trigger requests must provide this in Authorization header</span>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Expected Input Variables Schema (JSON Template)</label>
                    <textarea
                      className="form-textarea"
                      style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}
                      rows={4}
                      value={newWorkflow.input_schema || ''}
                      onChange={(e) => setNewWorkflow({ ...newWorkflow, input_schema: e.target.value })}
                      placeholder='{
  "leadSource": { "type": "string", "default": "api" },
  "minConfidence": { "type": "number", "default": 0.8 }
}'
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Expected Result Schema (JSON Template)</label>
                    <textarea
                      className="form-textarea"
                      style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}
                      rows={3}
                      value={newWorkflow.result_schema || ''}
                      onChange={(e) => setNewWorkflow({ ...newWorkflow, result_schema: e.target.value })}
                      placeholder='{
  "success": { "type": "boolean" },
  "processedCount": { "type": "number" }
}'
                    />
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowWorkflowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Create Workflow</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Custom Confirmation Modal */}
      {confirmDialog && confirmDialog.isOpen && (
        <div className="modal-overlay" style={{ zIndex: 1500 }}>
          <div className="modal-content glass" style={{ maxWidth: '420px', padding: '20px' }}>
            <div className="modal-header" style={{ marginBottom: '12px' }}>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertCircle size={16} color="var(--danger)" style={{ flexShrink: 0 }} />
                {confirmDialog.title}
              </h2>
              <button 
                onClick={() => setConfirmDialog(null)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: '1.5', marginBottom: confirmDialog.warning ? '12px' : '20px' }}>
              {confirmDialog.message}
            </div>
            {confirmDialog.warning && (
              <div style={{
                background: 'rgba(245,158,11,0.08)',
                border: '1px solid rgba(245,158,11,0.3)',
                borderRadius: '7px',
                padding: '10px 12px',
                marginBottom: '20px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}>
                {confirmDialog.warning.split('\n').map((line, i) => (
                  <div key={i} style={{ fontSize: '0.78rem', color: 'var(--warning)', lineHeight: '1.45' }}>{line}</div>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button 
                type="button" 
                className="btn btn-secondary" 
                onClick={() => setConfirmDialog(null)}
                style={{ padding: '6px 12px', fontSize: '0.75rem' }}
              >
                {confirmDialog.cancelText || 'Cancel'}
              </button>
              <button 
                type="button" 
                className="btn btn-danger" 
                onClick={() => {
                  confirmDialog.onConfirm();
                  setConfirmDialog(null);
                }}
                style={{ padding: '6px 12px', fontSize: '0.75rem' }}
              >
                {confirmDialog.confirmText || 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Workflow Configuration View Modal */}
      {showWorkflowConfigModal && editingConfigWf && (
        <div className="modal-overlay" style={{ zIndex: 1400 }}>
          <div className="modal-content glass" style={{ maxWidth: '850px', width: '90%', padding: '24px' }}>
            <form onSubmit={handleSaveWorkflowConfig}>
              <div className="modal-header" style={{ marginBottom: '16px', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
                <div>
                  <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-main)' }}>{showWorkflowConfigModal.name} Settings</h2>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>View and edit workflow properties, schemas, and endpoints</p>
                </div>
                <button 
                  type="button"
                  onClick={() => { setShowWorkflowConfigModal(null); setEditingConfigWf(null); }}
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                >
                  <X size={20} />
                </button>
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', maxHeight: '60vh', overflowY: 'auto', paddingRight: '8px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
                  {/* Left Column: Config Names and Trigger Types */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <div className="form-group">
                      <label className="form-label">Workflow Name</label>
                      <input 
                        type="text" 
                        className="form-input" 
                        value={editingConfigWf.name || ''} 
                        onChange={(e) => setEditingConfigWf({ ...editingConfigWf, name: e.target.value })}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>Automation Activation Status</span>
                        <span className={`badge badge-${editingConfigWf.active === 1 ? 'completed' : 'failed'}`} style={{ fontSize: '0.7rem', padding: '2px 8px' }}>
                          {editingConfigWf.active === 1 ? 'Active / Running' : 'Inactive / Stopped'}
                        </span>
                      </label>
                      <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                        <button
                          type="button"
                          className={`btn ${editingConfigWf.active === 1 ? 'btn-primary' : 'btn-secondary'}`}
                          style={{ flex: 1, gap: '6px', height: '36px', borderColor: editingConfigWf.active === 1 ? 'var(--success)' : undefined }}
                          onClick={() => setEditingConfigWf({ ...editingConfigWf, active: 1 })}
                        >
                          <Play size={14} /> Start / Activate
                        </button>
                        <button
                          type="button"
                          className={`btn ${editingConfigWf.active === 0 ? 'btn-danger' : 'btn-secondary'}`}
                          style={{ flex: 1, gap: '6px', height: '36px', borderColor: editingConfigWf.active === 0 ? 'var(--danger)' : undefined }}
                          onClick={() => setEditingConfigWf({ ...editingConfigWf, active: 0 })}
                        >
                          <Square size={14} /> Stop / Deactivate
                        </button>
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Trigger Type</label>
                      <select 
                        className="form-select" 
                        value={editingConfigWf.trigger_type || 'manual'} 
                        onChange={(e) => setEditingConfigWf({ ...editingConfigWf, trigger_type: e.target.value })}
                      >
                        <option value="manual">Manual Trigger</option>
                        <option value="webhook">Webhook Endpoint</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Description</label>
                      <textarea 
                        className="form-textarea" 
                        rows={3} 
                        value={editingConfigWf.description || ''} 
                        onChange={(e) => setEditingConfigWf({ ...editingConfigWf, description: e.target.value })}
                        placeholder="Provide a detailed workflow summary..."
                      />
                    </div>
                  </div>

                  {/* Right Column: Schemas & Custom alias tokens */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Friendly Invocation Alias</label>
                        <input 
                          type="text" 
                          className="form-input" 
                          value={editingConfigWf.alias || ''} 
                          onChange={(e) => setEditingConfigWf({ ...editingConfigWf, alias: e.target.value })}
                          placeholder="E.g., process-leads"
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">API Authentication Token</label>
                        <input 
                          type="text" 
                          className="form-input" 
                          value={editingConfigWf.auth_token || ''} 
                          onChange={(e) => setEditingConfigWf({ ...editingConfigWf, auth_token: e.target.value })}
                          placeholder="E.g., custom_token_xyz"
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Input Variables Schema (JSON template)</label>
                      <textarea 
                        className="form-textarea" 
                        style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}
                        rows={3} 
                        value={editingConfigWf.input_schema || ''} 
                        onChange={(e) => setEditingConfigWf({ ...editingConfigWf, input_schema: e.target.value })}
                        placeholder="{}"
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Output / Result Schema (JSON template)</label>
                      <textarea 
                        className="form-textarea" 
                        style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}
                        rows={3} 
                        value={editingConfigWf.result_schema || ''} 
                        onChange={(e) => setEditingConfigWf({ ...editingConfigWf, result_schema: e.target.value })}
                        placeholder="{}"
                      />
                    </div>
                  </div>
                </div>

                {/* Dynamic workspace guidance section */}
                <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '16px', marginTop: '8px' }}>
                  <span style={{ display: 'block', fontSize: '0.8rem', fontWeight: 'bold', color: 'var(--text-main)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.03em' }}>Workspace Invocation Guide</span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.78rem' }}>
                    {editingConfigWf.trigger_type === 'webhook' && (
                      <div>
                        <span style={{ display: 'block', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '4px' }}>POST Webhook Trigger URL:</span>
                        <code className="glass" style={{ display: 'block', padding: '6px 10px', borderRadius: '4px', fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--accent-light)', wordBreak: 'break-all' }}>
                          {window.location.origin}/api/workflows/{editingConfigWf.id}/webhook
                        </code>
                      </div>
                    )}

                    {editingConfigWf.alias && (
                      <div>
                        <span style={{ display: 'block', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '4px' }}>Friendly Alias Trigger URL:</span>
                        <code className="glass" style={{ display: 'block', padding: '6px 10px', borderRadius: '4px', fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--accent-light)', wordBreak: 'break-all' }}>
                          {window.location.origin}/api/{activeProject?.name || 'Default'}/{editingConfigWf.alias}
                        </code>
                      </div>
                    )}

                    <div>
                      <span style={{ display: 'block', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '4px' }}>Expected Input Schema & Global Data:</span>
                      {activeProject.expected_input ? (
                        <pre className="glass" style={{ padding: '8px', borderRadius: '4px', fontSize: '0.7rem', fontFamily: 'var(--font-mono)', margin: 0, overflowX: 'auto', whiteSpace: 'pre-wrap' }}>
                          {activeProject.expected_input}
                        </pre>
                      ) : (
                        <span style={{ fontStyle: 'italic', color: 'var(--text-dark)' }}>No expected input schema defined.</span>
                      )}
                      <span style={{ display: 'block', fontSize: '0.68rem', color: 'var(--text-dark)', marginTop: '4px' }}>
                        ðŸ’¡ reference fields in steps using <code>{"{{projectInput.key}}"}</code>.
                      </span>
                    </div>

                    <div>
                      <span style={{ display: 'block', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '4px' }}>Expected Output Schema:</span>
                      {activeProject.expected_output ? (
                        <pre className="glass" style={{ padding: '8px', borderRadius: '4px', fontSize: '0.7rem', fontFamily: 'var(--font-mono)', margin: 0, overflowX: 'auto', whiteSpace: 'pre-wrap' }}>
                          {activeProject.expected_output}
                        </pre>
                      ) : (
                        <span style={{ fontStyle: 'italic', color: 'var(--text-dark)' }}>No expected output schema defined.</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => { setShowWorkflowConfigModal(null); setEditingConfigWf(null); }}>Cancel</button>
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => {
                    setShowWorkflowConfigModal(null);
                    setEditingConfigWf(null);
                    handleSelectWorkflow(showWorkflowConfigModal);
                  }}
                >
                  Open in Designer
                </button>
                <button type="submit" className="btn btn-primary">Save Settings</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Save Version Choice Modal */}
      {showSaveVersionModal && activeWorkflow && (
        <div className="modal-overlay" style={{ zIndex: 1600 }}>
          <div className="modal-content glass" style={{ maxWidth: '420px', padding: '24px' }}>
            <div className="modal-header" style={{ marginBottom: '12px' }}>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-main)' }}>Save Workflow Version</h2>
              <button 
                onClick={() => { setShowSaveVersionModal(false); setPostSaveAction(null); }}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>
            
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: '1.5', marginBottom: '24px' }}>
              Would you like to increment the workflow version (creates a historical snapshot) or save directly to the current version ({activeWorkflow.version || 1})?
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button 
                className="btn btn-primary" 
                onClick={() => executeSaveCanvas(true)}
                style={{ justifyContent: 'center' }}
              >
                Create New Version (v{(activeWorkflow.version || 1) + 1})
              </button>
              <button 
                className="btn btn-secondary" 
                onClick={() => executeSaveCanvas(false)}
                style={{ justifyContent: 'center' }}
              >
                Overwrite Current Version (v{activeWorkflow.version || 1})
              </button>
              <button 
                className="btn btn-secondary" 
                onClick={() => { setShowSaveVersionModal(false); setPostSaveAction(null); }}
                style={{ justifyContent: 'center', border: 'none', background: 'transparent', color: 'var(--text-muted)' }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unsaved Changes Run Warning Modal */}
      {showRunWarningModal && (
        <div className="modal-overlay" style={{ zIndex: 1600 }}>
          <div className="modal-content glass" style={{ maxWidth: '420px', padding: '24px' }}>
            <div className="modal-header" style={{ marginBottom: '12px' }}>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--warning)' }}>Unsaved Designer Changes</h2>
              <button 
                onClick={() => setShowRunWarningModal(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>
            
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: '1.5', marginBottom: '24px' }}>
              You have modified the steps or connections on the canvas. Running now will execute the last saved state in the database.
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button 
                className="btn btn-primary" 
                onClick={() => {
                  setShowRunWarningModal(false);
                  setPostSaveAction(() => executeRunFlow());
                  saveCanvas();
                }}
                style={{ justifyContent: 'center' }}
              >
                Save Changes & Run
              </button>
              <button 
                className="btn btn-secondary" 
                onClick={() => {
                  setShowRunWarningModal(false);
                  executeRunFlow();
                }}
                style={{ justifyContent: 'center' }}
              >
                Run Last Saved Layout
              </button>
              <button 
                className="btn btn-secondary" 
                onClick={() => setShowRunWarningModal(false)}
                style={{ justifyContent: 'center', border: 'none', background: 'transparent', color: 'var(--text-muted)' }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Toast Notification Center */}
      <div style={{ 
        position: 'fixed', 
        top: '20px', 
        right: '20px', 
        display: 'flex', 
        flexDirection: 'column', 
        gap: '8px', 
        zIndex: 2000 
      }}>
        {toasts.map(t => (
          <div 
            key={t.id} 
            className="glass" 
            style={{ 
              padding: '10px 16px', 
              borderRadius: '8px', 
              display: 'flex', 
              alignItems: 'center', 
              gap: '10px', 
              minWidth: '260px',
              maxWidth: '360px',
              boxShadow: 'var(--shadow-lg)',
              borderLeft: `4px solid ${t.type === 'success' ? 'var(--success)' : t.type === 'error' ? 'var(--danger)' : 'var(--accent)'}`,
              animation: 'slide-in 0.2s cubic-bezier(0, 0, 0.2, 1)',
              background: 'rgba(18, 22, 32, 0.9)'
            }}
          >
            {t.type === 'success' && <CheckCircle size={16} color="var(--success)" />}
            {t.type === 'error' && <AlertCircle size={16} color="var(--danger)" />}
            {t.type === 'info' && <Settings size={16} color="var(--accent-light)" />}
            <span style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-main)', flex: 1 }}>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Add simple CSS helper for inline close button
const X = ({ size, ...props }: any) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
);
