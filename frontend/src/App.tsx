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
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useParams, useLocation } from 'react-router-dom';
import { AppContext, useAppContext } from './context/AppContext';
import { AppLayout } from './AppLayout';
import { ROUTES, buildRoute } from './routes';
import { CustomNode } from './components/CustomNode';
import { NodeConfigurator } from './components/NodeConfigurator';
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

  // Stable navigate ref — populated by NavigateCapture inside the Router
  const navigateRef = useRef<any>(null);

  // Navigations
  const handleSelectProject = (project: any) => {
    setActiveProject(project);
    fetchWorkflows(project.id);
    if (navigateRef.current) {
      navigateRef.current(buildRoute.workflows(project.id));
    } else {
      setPage('workflows');
    }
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

      // Restore lock state
      setIsLocked(locked);

      // Navigate to the editor URL
      const projectId = activeProject?.id;
      if (navigateRef.current && projectId) {
        navigateRef.current(buildRoute.editor(projectId, freshWorkflow.id));
      } else {
        setPage('editor');
      }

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
    if (navigateRef.current && activeProject?.id) {
      navigateRef.current(buildRoute.runs(activeProject.id, workflow.id));
    } else {
      setPage('runs');
    }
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

  const handleViewRunInspector = (runId: string, projectIdOverride?: string) => {
    setActiveRunId(runId);
    setNodes([]);
    setEdges([]);
    setSelectedInspectorNode(null);
    setInspectorViewMode('canvas');
    setExpandedExecId(null);
    setInspectorFlowInstance(null);
    fetchRunDetails(runId, true);
    const pid = projectIdOverride || activeProject?.id;
    if (navigateRef.current && pid) {
      navigateRef.current(buildRoute.inspector(pid, runId));
    } else {
      setPage('inspector');
    }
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
        if (navigateRef.current && activeProject?.id && updatedWf?.id) {
          navigateRef.current(buildRoute.editor(activeProject.id, updatedWf.id));
        } else {
          setPage('editor');
        }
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
    navigateRef,
  } as any;

  return (
    <AppContext.Provider value={contextValue}>
      <BrowserRouter>
        <NavigateCapture navigateRef={navigateRef} />
        <RouterSync />
        <Routes>
          {/* Unauthenticated */}
          {!currentUser && <Route path="*" element={<LoginView />} />}

          {/* Authenticated — all routes share AppLayout (sidebar) */}
          {currentUser && (
            <Route element={<AppLayout />}>
              <Route path={ROUTES.HOME}                element={<ProjectsPage />} />
              <Route path={ROUTES.PROFILE}             element={<ProfilePage />} />
              <Route path={ROUTES.ADMIN}               element={<AdminPage />} />
              <Route path={ROUTES.WORKFLOWS}           element={<WorkflowsPageWrapper />} />
              <Route path={ROUTES.EDITOR}              element={<EditorPageWrapper />} />
              <Route path={ROUTES.RUNS}                element={<RunsPage />} />
              <Route path={ROUTES.WORKFLOW_RUNS}       element={<RunsPageWrapper />} />
              <Route path={ROUTES.INSPECTOR}           element={<InspectorPageWrapper />} />
              <Route path={ROUTES.WORKFLOW_SETTINGS}   element={<WorkflowSettingsPageWrapper />} />
              {/* Fallback */}
              <Route path="*" element={<Navigate to={ROUTES.HOME} replace />} />
            </Route>
          )}
        </Routes>
      </BrowserRouter>
    </AppContext.Provider>
  );
}

// ── Login view ─────────────────────────────────────────────────────────────────
function LoginView() {
  const ctx = useAppContext();
  const {
    isLightTheme, loginUsername, setLoginUsername, loginPassword, setLoginPassword,
    loginError, loginLoading, showLoginPwd, setShowLoginPwd, handleLoginSubmit
  } = ctx;

  return (
    <div className={`app-container ${isLightTheme ? 'light-theme' : ''}`} style={{
      display: 'flex', justifyContent: 'center', alignItems: 'center',
      background: 'var(--bg-main)', minHeight: '100vh', width: '100vw'
    }}>
      <div className="glass" style={{
        width: '400px', padding: '40px', borderRadius: '24px',
        border: '1px solid var(--border-color)', boxShadow: '0 20px 40px rgba(0,0,0,0.3)',
        display: 'flex', flexDirection: 'column', gap: '24px'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'var(--accent-glow)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px auto', border: '1px solid var(--accent-light)' }}>
            <Activity size={24} color="var(--accent-light)" />
          </div>
          <h2 style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '8px' }}>FlowOrchestra SSO</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Sign in to manage database workflows & environments</p>
        </div>
        <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '6px', fontWeight: 600 }}>Username / Service Account</label>
            <input type="text" className="form-input" placeholder="e.g. admin, dev_user" value={loginUsername}
              onChange={(e) => setLoginUsername(e.target.value)} style={{ width: '100%', height: '40px' }} required />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '6px', fontWeight: 600 }}>Password</label>
            <div style={{ position: 'relative' }}>
              <input type={showLoginPwd ? 'text' : 'password'} className="form-input" placeholder="Enter your password"
                value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)}
                style={{ width: '100%', height: '40px', paddingRight: '44px' }} required />
              <button type="button" onClick={() => setShowLoginPwd((v: any) => !v)}
                style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', padding: '4px' }}>
                {showLoginPwd ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>
          {loginError && (
            <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: 'var(--danger)', padding: '10px 14px', borderRadius: '8px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertCircle size={16} /><span>{loginError}</span>
            </div>
          )}
          <button type="submit" className="btn btn-primary" style={{ width: '100%', height: '42px', justifyContent: 'center', fontWeight: 600, fontSize: '0.9rem', marginTop: '8px' }} disabled={loginLoading}>
            {loginLoading ? 'Authenticating...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}

// ── Navigate capture — populates navigateRef from inside the Router ───────────
function NavigateCapture({ navigateRef }: { navigateRef: React.MutableRefObject<any> }) {
  const nav = useNavigate();
  React.useEffect(() => { navigateRef.current = nav; }, [nav]);
  return null;
}

// ── Router sync hook — keeps page state in sync with URL ───────────────────────
function RouterSync() {
  const ctx = useAppContext();
  const location = useLocation();

  React.useEffect(() => {
    const path = location.pathname;
    if (path === '/' || path === '') ctx.setPage('projects');
    else if (path.startsWith('/profile')) ctx.setPage('profile');
    else if (path.startsWith('/admin')) ctx.setPage('admin');
    else if (path.includes('/editor/')) ctx.setPage('editor');
    else if (path.includes('/inspector/')) ctx.setPage('inspector');
    else if (path.includes('/settings/')) ctx.setPage('workflow_settings');
    else if (path.includes('/runs')) ctx.setPage('runs');
    else if (path.includes('/projects/')) ctx.setPage('workflows');
  }, [location.pathname]);

  return null;
}

// ── Page wrappers that load data from URL params ───────────────────────────────
function WorkflowsPageWrapper() {
  const { projectId } = useParams<{ projectId: string }>();
  const ctx = useAppContext();
  const navigate = useNavigate();

  // Fetch projects if not yet loaded (e.g. direct URL visit / refresh)
  React.useEffect(() => {
    if (ctx.projects.length === 0 && ctx.currentUser) {
      ctx.fetchProjects();
    }
  }, []);

  React.useEffect(() => {
    if (!projectId) return;
    // Wait until projects have been fetched before deciding to redirect
    if (ctx.projects.length === 0) return;
    if (ctx.activeProject?.id !== projectId) {
      const found = ctx.projects.find((p: any) => p.id === projectId);
      if (found) {
        ctx.setActiveProject(found);
        ctx.fetchWorkflows(projectId);
      } else {
        navigate(buildRoute.home());
      }
    } else if (ctx.workflows.length === 0) {
      ctx.fetchWorkflows(projectId);
    }
  }, [projectId, ctx.projects]);

  return <WorkflowsPage />;
}

function EditorPageWrapper() {
  const { projectId, workflowId } = useParams<{ projectId: string; workflowId: string }>();
  const ctx = useAppContext();

  React.useEffect(() => {
    if (!workflowId || ctx.activeWorkflow?.id === workflowId) return;
    ctx.handleSelectWorkflow({ id: workflowId });
  }, [workflowId]);

  React.useEffect(() => {
    if (!projectId || ctx.activeProject?.id === projectId) return;
    if (ctx.projects.length === 0) return;
    const found = ctx.projects.find((p: any) => p.id === projectId);
    if (found) { ctx.setActiveProject(found); ctx.fetchWorkflows(projectId); }
  }, [projectId, ctx.projects]);

  if (!ctx.activeWorkflow) return null;
  return <EditorPage />;
}

function RunsPageWrapper() {
  const { projectId, workflowId } = useParams<{ projectId: string; workflowId?: string }>();
  const ctx = useAppContext();

  React.useEffect(() => {
    if (!projectId || ctx.activeProject?.id === projectId) return;
    const found = ctx.projects.find((p: any) => p.id === projectId);
    if (found) { ctx.setActiveProject(found); ctx.fetchWorkflows(projectId); }
  }, [projectId, ctx.projects]);

  React.useEffect(() => {
    if (!workflowId) { ctx.setActiveWorkflow(null); return; }
    if (ctx.activeWorkflow?.id !== workflowId) {
      const found = ctx.workflows.find((w: any) => w.id === workflowId);
      if (found) ctx.setActiveWorkflow(found);
    }
  }, [workflowId, ctx.workflows]);

  return <RunsPage />;
}

function InspectorPageWrapper() {
  const { projectId, runId } = useParams<{ projectId: string; runId: string }>();
  const ctx = useAppContext();

  React.useEffect(() => {
    if (!runId || ctx.activeRunId === runId) return;
    ctx.handleViewRunInspector(runId);
  }, [runId]);

  React.useEffect(() => {
    if (!projectId || ctx.activeProject?.id === projectId) return;
    const found = ctx.projects.find((p: any) => p.id === projectId);
    if (found) { ctx.setActiveProject(found); ctx.fetchWorkflows(projectId); }
  }, [projectId, ctx.projects]);

  if (!ctx.inspectorRun) return null;
  return <InspectorPage />;
}

function WorkflowSettingsPageWrapper() {
  const { projectId, workflowId } = useParams<{ projectId: string; workflowId: string }>();
  const ctx = useAppContext();

  React.useEffect(() => {
    if (!workflowId || ctx.editingConfigWf?.id === workflowId) return;
    const found = ctx.workflows.find((w: any) => w.id === workflowId);
    if (found) { ctx.setActiveWorkflow(found); ctx.setEditingConfigWf({ ...found }); }
  }, [workflowId, ctx.workflows]);

  React.useEffect(() => {
    if (!projectId || ctx.activeProject?.id === projectId) return;
    const found = ctx.projects.find((p: any) => p.id === projectId);
    if (found) { ctx.setActiveProject(found); ctx.fetchWorkflows(projectId); }
  }, [projectId, ctx.projects]);

  if (!ctx.activeWorkflow || !ctx.editingConfigWf) return null;
  return <WorkflowSettingsPage />;
}

// Inline SVG X icon (used in modals across pages)
const X = ({ size, ...props }: any) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
);
