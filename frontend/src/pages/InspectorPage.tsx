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

export function InspectorPage() {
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
              navigate(activeWorkflow ? buildRoute.runs(activeProject.id, activeWorkflow.id) : buildRoute.runs(activeProject.id));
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
  );
}
