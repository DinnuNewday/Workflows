import React from 'react';
import { useNavigate } from 'react-router-dom';
import { buildRoute } from '../routes';
import axios from 'axios';
import {
  Folder, Plus, Trash2, ArrowLeft, Send, Database, GitBranch, RefreshCw,
  Key, Settings, Play, History, Activity, AlertCircle, CheckCircle, Copy, Terminal,
  Save, Undo, Redo, Clock, Sun, Moon, ChevronLeft, ChevronRight, RotateCcw,
  ShieldAlert, Lock, Unlock, Square, Eye, EyeOff, LayoutGrid, List, Zap,
  ExternalLink, X, RefreshCw as Refresh, Loader, ChevronDown, ChevronUp
} from 'lucide-react';
import { ReactFlow, Controls, Background, MiniMap } from '@xyflow/react';
import { useAppContext } from '../context/AppContext';
import { NodeConfigurator } from '../components/NodeConfigurator';

export function WorkflowsPage() {
  const ctx = useAppContext();
  const navigate = useNavigate();

  // ── Inline run result panel ─────────────────────────────────────────────
  const [inlineRun, setInlineRun] = React.useState<{
    runId: string;
    workflowName: string;
    workflowId: string;
    status: 'running' | 'completed' | 'failed';
    steps: any[];
    startedAt: string;
    completedAt?: string;
    errorMessage?: string;
    expanded: boolean;
  } | null>(null);
  const pollRef = React.useRef<any>(null);

  const stopPolling = () => {
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
  };

  const pollRun = React.useCallback(async (runId: string) => {
    try {
      const [runRes, stepsRes] = await Promise.all([
        axios.get(`/api/runs/${runId}`),
        axios.get(`/api/runs/${runId}/details`),
      ]);
      const run = runRes.data;
      const steps = stepsRes.data;
      setInlineRun(prev => prev ? {
        ...prev,
        status: run.status,
        steps,
        completedAt: run.completed_at,
      } : prev);
      if (run.status !== 'running') stopPolling();
    } catch {}
  }, []);

  const handleRunInline = async (w: any, e: React.MouseEvent) => {
    e.stopPropagation();
    if (w.active !== 1) {
      ctx.showToast(`"${w.name}" is inactive — activate it first.`, 'error');
      return;
    }
    stopPolling();
    setInlineRun({
      runId: '',
      workflowName: w.name,
      workflowId: w.id,
      status: 'running',
      steps: [],
      startedAt: new Date().toISOString(),
      expanded: true,
    });
    try {
      const headers = ctx.currentUser?.sso_token ? { 'X-SSO-Token': ctx.currentUser.sso_token } : undefined;
      const res = await axios.post(`/api/workflows/${w.id}/trigger`, {}, { headers });
      const runId: string = res.data.runId;
      setInlineRun(prev => prev ? { ...prev, runId } : prev);
      // Poll immediately then every second
      pollRun(runId);
      pollRef.current = setInterval(() => pollRun(runId), 1000);
    } catch (err: any) {
      setInlineRun(prev => prev ? {
        ...prev, status: 'failed',
        errorMessage: err.response?.data?.error || err.message,
        completedAt: new Date().toISOString(),
      } : prev);
    }
  };

  // Stop polling on unmount
  React.useEffect(() => () => stopPolling(), []);
  const {
    page, setPage, activeProject, setActiveProject, activeWorkflow, setActiveWorkflow,
    activeRunId, projects, setProjects, workflows, setWorkflows, runs, nodeExecutions,
    auditLogs, showAuditLog, setShowAuditLog, filteredProjects,
    runsTotal, runsPage, setRunsPage, runsLimit, setRunsLimit,
    runSearch, setRunSearch, runSort, setRunSort,
    auditTotal, auditPage, setAuditPage, auditLimit, setAuditLimit,
    auditSearch, setAuditSearch, auditSort,
    projectSort, setProjectSort, projectSearch, setProjectSearch,
    workflowSearch, setWorkflowSearch, workflowSort, setWorkflowSort,
    workflowView, setWorkflowView, toasts, showToast, confirmDialog, setConfirmDialog,
    triggerConfirm, showProjectModal, setShowProjectModal, newProject, setNewProject,
    isEditingProject, setIsEditingProject, editingProjectId, setEditingProjectId,
    showWorkflowModal, setShowWorkflowModal, newWorkflow, setNewWorkflow,
    showWorkflowConfigModal, setShowWorkflowConfigModal, editingConfigWf, setEditingConfigWf,
    showRunWarningModal, setShowRunWarningModal, showSaveVersionModal, setShowSaveVersionModal,
    postSaveAction, setPostSaveAction, nodes, setNodes, edges, setEdges, selectedNode,
    setSelectedNode, isDirty, setIsDirty, isLocked, setIsLocked, reactFlowInstance,
    pastStates, futureStates, editorPaletteCollapsed, setEditorPaletteCollapsed,
    workspacePopoverOpen, setWorkspacePopoverOpen, selectedRunIds, setSelectedRunIds,
    nodeTypes, inspectorRun, selectedInspectorNode, setSelectedInspectorNode,
    inspectorViewMode, setInspectorViewMode, expandedExecId, setExpandedExecId,
    inspectorFlowInstance, setInspectorFlowInstance, currentUser, setCurrentUser,
    authToken, setAuthToken,
    profileDisplayName, setProfileDisplayName,
    profileShowPwd, setProfileShowPwd, profileShowToken, setProfileShowToken,
    profileSaving, showNewUserPwd, setShowNewUserPwd, showResetPwd, setShowResetPwd,
    isLightTheme, sidebarCollapsed, setSidebarCollapsed,
    adminUsers, adminUsersLoading, showAddUserModal, setShowAddUserModal,
    adminActiveTab, setAdminActiveTab, adminUserSearch, setAdminUserSearch,
    adminUserSort, setAdminUserSort, newUserForm, setNewUserForm,
    newUserSaving, resetPwdTarget, setResetPwdTarget, resetPwdValue, setResetPwdValue,
    resetPwdSaving, handleThemeToggle, savePreference,
    handleAddUser, handleResetPassword, handleToggleUserStatus, fetchProjects,
    handleSelectProject, handleCreateProject, handleToggleActiveProject, handleEditProjectClick,
    handleDeleteProject, fetchWorkflows, handleSelectWorkflow, handleViewWorkflowHistory,
    handleToggleActiveWorkflow, handleToggleWorkflowLock, handleDuplicateWorkflow,
    handleDeleteWorkflow, handleRunWorkflowDirect, handleCreateWorkflow, handleSaveWorkflowConfig,
    onNodesChange, onEdgesChange, onConnect, onNodeClick, onEdgeClick, onInitReactFlow,
    onDragOver, onDrop, onDragStart, addNodeToCanvas, deleteNode, handleConfiguratorChange,
    handleUndo, handleRedo, saveCanvas, saveCanvasSilently, executeSaveCanvas,
    runTestWorkflow, executeRunFlow, fetchRuns, fetchRunDetails, fetchAuditLogs,
    handleViewRunInspector, handleDeleteRun, handleRerunRun, handleBulkDelete,
    getSortIndicator, getAuditSortIndicator, handleToggleRunSort, handleToggleAuditSort,
  } = ctx;

  return (
<>
  <div className="top-header">
    <div className="page-title-area" style={{ flexDirection: 'row', alignItems: 'center', gap: '12px' }}>
      <button className="btn btn-secondary" style={{ padding: '8px' }} onClick={() => navigate(buildRoute.home())}>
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
                          onClick={(e) => { if (wfLocked) { e.stopPropagation(); return; } e.stopPropagation(); setActiveWorkflow(w); setEditingConfigWf({ ...w }); navigate(buildRoute.workflowSettings(activeProject.id, w.id)); }}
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
                          onClick={(e) => handleRunInline(w, e)}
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
                          onClick={(e) => { e.stopPropagation(); handleRunInline(w, e); }}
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
                          onClick={(e) => { if (wfLocked) { e.stopPropagation(); return; } e.stopPropagation(); setActiveWorkflow(w); setEditingConfigWf({ ...w }); navigate(buildRoute.workflowSettings(activeProject.id, w.id)); }}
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

  {/* ── Inline Run Result Panel ─────────────────────────────────────── */}
  {inlineRun && (
    <div style={{
      position: 'fixed', bottom: 0, left: sidebarCollapsed ? '60px' : '220px', right: 0,
      background: 'var(--card-bg)', borderTop: '1px solid var(--border-color)',
      boxShadow: '0 -4px 24px rgba(0,0,0,0.25)', zIndex: 100,
      transition: 'left 0.2s',
    }}>
      {/* Header bar */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: '10px',
        padding: '10px 20px', borderBottom: inlineRun.expanded ? '1px solid var(--border-color)' : 'none',
        cursor: 'pointer',
      }} onClick={() => setInlineRun(r => r ? { ...r, expanded: !r.expanded } : r)}>
        {/* Status icon */}
        {inlineRun.status === 'running' && (
          <span style={{ display: 'flex', animation: 'spin 1s linear infinite' }}>
            <Loader size={15} color="var(--accent-light)" />
          </span>
        )}
        {inlineRun.status === 'completed' && <CheckCircle size={15} color="var(--success)" />}
        {inlineRun.status === 'failed'    && <AlertCircle size={15} color="var(--danger)" />}

        <span style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-main)' }}>
          {inlineRun.workflowName}
        </span>
        <span style={{
          padding: '2px 8px', fontSize: '0.7rem', fontWeight: 700, borderRadius: '4px',
          background: inlineRun.status === 'running'   ? 'rgba(99,102,241,0.15)'
                    : inlineRun.status === 'completed' ? 'rgba(16,185,129,0.12)'
                    : 'rgba(239,68,68,0.12)',
          color:      inlineRun.status === 'running'   ? 'var(--accent-light)'
                    : inlineRun.status === 'completed' ? 'var(--success)'
                    : 'var(--danger)',
        }}>
          {inlineRun.status === 'running' ? 'Running…' : inlineRun.status === 'completed' ? 'Completed' : 'Failed'}
        </span>

        {inlineRun.completedAt && (
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            {(() => {
              const ms = new Date(inlineRun.completedAt).getTime() - new Date(inlineRun.startedAt).getTime();
              return ms < 1000 ? `${ms}ms` : `${(ms/1000).toFixed(1)}s`;
            })()}
          </span>
        )}

        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '8px' }}>
          {inlineRun.runId && (
            <button
              className="btn btn-secondary"
              style={{ height: '26px', padding: '0 10px', fontSize: '0.72rem', gap: '4px' }}
              onClick={(e) => {
                e.stopPropagation();
                if (inlineRun.runId) {
                  stopPolling();
                  navigate(buildRoute.inspector(activeProject?.id, inlineRun.runId));
                }
              }}
            >
              <ExternalLink size={11} />
              <span>Full Inspector</span>
            </button>
          )}
          <button
            className="btn btn-secondary"
            style={{ height: '26px', width: '26px', padding: '0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            onClick={(e) => { e.stopPropagation(); setInlineRun(r => r ? { ...r, expanded: !r.expanded } : r); }}
            aria-label={inlineRun.expanded ? 'Collapse panel' : 'Expand panel'}
          >
            {inlineRun.expanded ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
          </button>
          <button
            className="btn btn-secondary"
            style={{ height: '26px', width: '26px', padding: '0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            onClick={(e) => { e.stopPropagation(); stopPolling(); setInlineRun(null); }}
            aria-label="Dismiss"
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {/* Expanded step list */}
      {inlineRun.expanded && (
        <div style={{ maxHeight: '220px', overflowY: 'auto', padding: '10px 20px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {inlineRun.status === 'running' && inlineRun.steps.length === 0 && (
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', padding: '8px 0' }}>
              Waiting for first step to execute…
            </div>
          )}
          {inlineRun.errorMessage && inlineRun.steps.length === 0 && (
            <div style={{ fontSize: '0.8rem', color: 'var(--danger)', padding: '8px 0' }}>
              {inlineRun.errorMessage}
            </div>
          )}
          {inlineRun.steps.map((step: any, i: number) => (
            <div key={step.id || i} style={{
              display: 'flex', alignItems: 'center', gap: '10px', padding: '7px 12px',
              background: 'var(--bg-tertiary)', borderRadius: '6px',
              border: `1px solid ${step.status === 'completed' ? 'rgba(16,185,129,0.2)' : step.status === 'failed' ? 'rgba(239,68,68,0.2)' : 'rgba(99,102,241,0.2)'}`,
            }}>
              {step.status === 'completed' && <CheckCircle size={13} color="var(--success)" style={{ flexShrink: 0 }} />}
              {step.status === 'failed'    && <AlertCircle size={13} color="var(--danger)"  style={{ flexShrink: 0 }} />}
              {step.status === 'running'   && <span style={{ animation: 'spin 1s linear infinite', display: 'flex' }}><Loader size={13} color="var(--accent-light)" style={{ flexShrink: 0 }} /></span>}
              <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-main)', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {step.node_name || step.node_id}
              </span>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', flexShrink: 0, textTransform: 'capitalize' }}>
                {step.node_type}
              </span>
              {step.error_message && (
                <span style={{ fontSize: '0.7rem', color: 'var(--danger)', maxWidth: '260px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={step.error_message}>
                  {step.error_message}
                </span>
              )}
              {step.completed_at && step.started_at && (
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', flexShrink: 0 }}>
                  {(() => {
                    const ms = new Date(step.completed_at).getTime() - new Date(step.started_at).getTime();
                    return ms < 1000 ? `${ms}ms` : `${(ms/1000).toFixed(1)}s`;
                  })()}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )}

  <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
</>
  );
}
