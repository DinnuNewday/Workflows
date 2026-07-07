import React from 'react';
import { useNavigate } from 'react-router-dom';
import { buildRoute } from '../routes';
import {
  Folder, Plus, Trash2, ArrowLeft, Send, Database, GitBranch, RefreshCw,
  Key, Settings, Play, History, Activity, AlertCircle, CheckCircle, Copy, Terminal,
  Save, Undo, Redo, Clock, Sun, Moon, ChevronLeft, ChevronRight, RotateCcw,
  ShieldAlert, Lock, Unlock, Square, Eye, EyeOff, LayoutGrid, List, Zap,
  ExternalLink
} from 'lucide-react';
import { ReactFlow, Controls, Background, MiniMap } from '@xyflow/react';
import { useAppContext } from '../context/AppContext';
import { NodeConfigurator } from '../components/NodeConfigurator';

export function WorkflowSettingsPage() {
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
  <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflowY: 'auto' }}>
    <div className="top-header">
      <div className="page-title-area" style={{ flexDirection: 'row', alignItems: 'center', gap: '12px' }}>
        <button className="btn btn-secondary" style={{ padding: '8px' }} onClick={() => navigate(buildRoute.editor(activeProject.id, activeWorkflow.id))}>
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
                ├░┼╕ΓÇÖ┬í Enter one or multiple email addresses separated by commas. If a step fails and terminates the run, a simulated failure alert email will be sent and logged in the backend.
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
              <button type="button" className="btn btn-secondary" onClick={() => navigate(buildRoute.editor(activeProject.id, activeWorkflow.id))}>Back to Designer</button>
          <button type="submit" className="btn btn-primary">Save Settings</button>
        </div>
      </form>
    </div>
  </div>
  );
}
