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
import { AppContext } from './context/AppContext';
import { ProjectsPage } from './pages/ProjectsPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminPage } from './pages/AdminPage';
import { WorkflowsPage } from './pages/WorkflowsPage';
import { EditorPage } from './pages/EditorPage';
import { RunsPage } from './pages/RunsPage';
import { InspectorPage } from './pages/InspectorPage';
import { WorkflowSettingsPage } from './pages/WorkflowSettingsPage';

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

  // ── Build the context value ───────────────────────────────────────────────
  const contextValue = {
    page, setPage, activeProject, setActiveProject, activeWorkflow, setActiveWorkflow, activeRunId,
    projects, setProjects, workflows, setWorkflows, runs, nodeExecutions, auditLogs,
    showAuditLog, setShowAuditLog, filteredProjects,
    runsTotal, runsPage, setRunsPage, runsLimit, setRunsLimit,
    runSearch, setRunSearch, runSort, setRunSort,
    auditTotal, auditPage, setAuditPage, auditLimit, setAuditLimit,
    auditSearch, setAuditSearch, auditSort,
    projectSort, setProjectSort, projectSearch, setProjectSearch,
    workflowSearch, setWorkflowSearch, workflowSort, setWorkflowSort,
    workflowView, setWorkflowView,
    toasts, showToast, confirmDialog, setConfirmDialog, triggerConfirm,
    showProjectModal, setShowProjectModal, newProject, setNewProject,
    isEditingProject, setIsEditingProject, editingProjectId, setEditingProjectId,
    showWorkflowModal, setShowWorkflowModal, newWorkflow, setNewWorkflow,
    showWorkflowConfigModal, setShowWorkflowConfigModal,
    editingConfigWf, setEditingConfigWf,
    showRunWarningModal, setShowRunWarningModal,
    showSaveVersionModal, setShowSaveVersionModal,
    postSaveAction, setPostSaveAction,
    nodes, setNodes, edges, setEdges,
    selectedNode, setSelectedNode, isDirty, setIsDirty,
    isLocked, setIsLocked, reactFlowInstance,
    pastStates, futureStates,
    editorPaletteCollapsed, setEditorPaletteCollapsed,
    workspacePopoverOpen, setWorkspacePopoverOpen,
    selectedRunIds, setSelectedRunIds, nodeTypes,
    inspectorRun, selectedInspectorNode, setSelectedInspectorNode,
    inspectorViewMode, setInspectorViewMode,
    expandedExecId, setExpandedExecId,
    inspectorFlowInstance, setInspectorFlowInstance,
    currentUser, setCurrentUser, authToken, setAuthToken,
    loginUsername, setLoginUsername, loginPassword, setLoginPassword,
    loginError, loginLoading, showLoginPwd, setShowLoginPwd,
    profileDisplayName, setProfileDisplayName,
    profileCurrentPwd, setProfileCurrentPwd,
    profileNewPwd, setProfileNewPwd,
    profileConfirmPwd, setProfileConfirmPwd,
    profileShowPwd, setProfileShowPwd,
    profileShowToken, setProfileShowToken,
    profileSaving, showNewUserPwd, setShowNewUserPwd,
    showResetPwd, setShowResetPwd,
    isLightTheme, sidebarCollapsed, setSidebarCollapsed,
    adminUsers, adminUsersLoading,
    showAddUserModal, setShowAddUserModal,
    adminActiveTab, setAdminActiveTab,
    adminUserSearch, setAdminUserSearch,
    adminUserSort, setAdminUserSort,
    newUserForm, setNewUserForm,
    newUserSaving, resetPwdTarget, setResetPwdTarget,
    resetPwdValue, setResetPwdValue, resetPwdSaving,
    handleLoginSubmit, handleSaveProfile, handleThemeToggle, saveThemeToServer, savePreference,
    handleAddUser, handleResetPassword, handleToggleUserStatus,
    setIsLightTheme, setAuditLogs, setAuditSort, setAuditTotal,
    fetchProjects, handleSelectProject, handleCreateProject,
    handleToggleActiveProject, handleEditProjectClick, handleDeleteProject,
    fetchWorkflows, handleSelectWorkflow, handleViewWorkflowHistory,
    handleToggleActiveWorkflow, handleToggleWorkflowLock,
    handleDuplicateWorkflow, handleDeleteWorkflow,
    handleRunWorkflowDirect, handleCreateWorkflow, handleSaveWorkflowConfig,
    onNodesChange, onEdgesChange, onConnect, onNodeClick, onEdgeClick,
    onInitReactFlow, onDragOver, onDrop, onDragStart, addNodeToCanvas,
    deleteNode, handleConfiguratorChange, handleUndo, handleRedo,
    saveCanvas, saveCanvasSilently, executeSaveCanvas,
    runTestWorkflow, executeRunFlow,
    fetchRuns, fetchRunDetails, fetchAuditLogs,
    handleViewRunInspector, handleDeleteRun, handleRerunRun, handleBulkDelete,
    getSortIndicator, getAuditSortIndicator,
    handleToggleRunSort, handleToggleAuditSort,
  } as any;

  return (
    <AppContext.Provider value={contextValue}>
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
        {/* ProfilePage — see src/pages/ProfilePage.tsx */}
        {page === 'profile' && currentUser && <ProfilePage />}

        {/* Admin Panel Page */}
        {/* AdminPage — see src/pages/AdminPage.tsx */}
        {page === 'admin' && currentUser?.role === 'admin' && <AdminPage />}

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

        {/* Projects Dashboard Page — see src/pages/ProjectsPage.tsx */}
        {page === 'projects' && <ProjectsPage />}

        {/* Workflows Page */}
        {/* WorkflowsPage — see src/pages/WorkflowsPage.tsx */}
        {page === 'workflows' && activeProject && <WorkflowsPage />}

        {/* Workflow Editor Canvas */}
        {/* EditorPage — see src/pages/EditorPage.tsx */}
        {page === 'editor' && activeWorkflow && <EditorPage />}

        {/* History Runs List page */}
        {/* RunsPage — see src/pages/RunsPage.tsx */}
        {page === 'runs' && <RunsPage />}

        {/* Read-Only Run Inspector */}
        {/* InspectorPage — see src/pages/InspectorPage.tsx */}
        {page === 'inspector' && inspectorRun && <InspectorPage />}

        {/* WorkflowSettingsPage — see src/pages/WorkflowSettingsPage.tsx */}
        {page === 'workflow_settings' && activeWorkflow && editingConfigWf && <WorkflowSettingsPage />}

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
    </AppContext.Provider>
  );
}

// Add simple CSS helper for inline close button
const X = ({ size, ...props }: any) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
);
