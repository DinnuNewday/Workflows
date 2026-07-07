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

export function RunsPage() {
  const ctx = useAppContext();
  const navigate = useNavigate();
  const {
    page, setPage, activeProject, setActiveProject, activeWorkflow, setActiveWorkflow,
    activeRunId, projects, setProjects, workflows, setWorkflows, runs, nodeExecutions,
    auditLogs, showAuditLog, setShowAuditLog, filteredProjects,
    runsTotal, runsPage, setRunsPage, runsLimit, setRunsLimit,
    runSearch, setRunSearch, runSort, setRunSort,
    auditTotal, auditPage, setAuditPage, auditLimit, setAuditLimit,
    auditSearch, setAuditSearch, auditSort, setAuditSort, setAuditLogs, setAuditTotal,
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
      <button className="btn btn-secondary" style={{ padding: '8px' }} onClick={() => navigate(activeWorkflow ? buildRoute.workflows(activeProject?.id) : buildRoute.home())}>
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
                    <tr key={run.id} onClick={() => {
                      // Use run.project_id when available (global runs view has no activeProject)
                      if (run.project_id) {
                        navigate(buildRoute.inspector(run.project_id, run.id));
                        fetchRunDetails(run.id, true);
                      } else {
                        handleViewRunInspector(run.id);
                      }
                    }} style={{ cursor: 'pointer' }}>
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
  );
}
