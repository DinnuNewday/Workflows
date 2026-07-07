import React from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { buildRoute } from '../routes';
import {
  Folder, Plus, Trash2, ArrowLeft, Send, Database, GitBranch, RefreshCw,
  Key, Settings, Play, History, Activity, AlertCircle, CheckCircle, Copy, Terminal,
  Save, Undo, Redo, Clock, Sun, Moon, ChevronLeft, ChevronRight, RotateCcw,
  ShieldAlert, Lock, Unlock, Square, Eye, EyeOff, LayoutGrid, List, Zap,
  ExternalLink, X, RefreshCw as Refresh
} from 'lucide-react';
import { ReactFlow, Controls, Background, MiniMap } from '@xyflow/react';
import { useAppContext } from '../context/AppContext';
import { NodeConfigurator } from '../components/NodeConfigurator';

export function EditorPage() {
  const ctx = useAppContext();
  const navigate = useNavigate();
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
    authToken, setAuthToken, loginUsername, setLoginUsername, loginPassword,
    setLoginPassword, loginError, loginLoading, showLoginPwd, setShowLoginPwd,
    profileDisplayName, setProfileDisplayName, profileCurrentPwd, setProfileCurrentPwd,
    profileNewPwd, setProfileNewPwd, profileConfirmPwd, setProfileConfirmPwd,
    profileShowPwd, setProfileShowPwd, profileShowToken, setProfileShowToken,
    profileSaving, showNewUserPwd, setShowNewUserPwd, showResetPwd, setShowResetPwd,
    isLightTheme, sidebarCollapsed, setSidebarCollapsed,
    adminUsers, adminUsersLoading, showAddUserModal, setShowAddUserModal,
    adminActiveTab, setAdminActiveTab, adminUserSearch, setAdminUserSearch,
    adminUserSort, setAdminUserSort, newUserForm, setNewUserForm,
    newUserSaving, resetPwdTarget, setResetPwdTarget, resetPwdValue, setResetPwdValue,
    resetPwdSaving, handleLoginSubmit, handleSaveProfile, handleThemeToggle, savePreference,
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
<div style={{ display: 'flex', flex: 1, flexDirection: 'column', height: 'calc(100vh - 56px)', overflow: 'hidden' }}>

  {/* ── Editor Top Bar (no palette — palette is on the left) ──────── */}
  <div className="editor-topbar">
    {/* Left: back + workflow name */}
    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
      <button className="editor-topbar-btn" onClick={() => navigate(buildRoute.workflows(activeProject.id))} title="Back to workflows">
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

      <button className="editor-topbar-btn" onClick={() => { setEditingConfigWf({ ...activeWorkflow }); navigate(buildRoute.workflowSettings(activeProject.id, activeWorkflow.id)); }} title="Workflow settings">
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
  );
}
