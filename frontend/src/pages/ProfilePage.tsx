import React from 'react';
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

export function ProfilePage() {
  const ctx = useAppContext();
  const navigate = useNavigate();

  // MEDIUM #24 — profile password fields are local state, never in global context
  const [profileCurrentPwd, setProfileCurrentPwd] = React.useState('');
  const [profileNewPwd, setProfileNewPwd] = React.useState('');
  const [profileConfirmPwd, setProfileConfirmPwd] = React.useState('');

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
    isLightTheme, setIsLightTheme, sidebarCollapsed, setSidebarCollapsed, saveThemeToServer,
    adminUsers, adminUsersLoading, showAddUserModal, setShowAddUserModal,
    adminActiveTab, setAdminActiveTab, adminUserSearch, setAdminUserSearch,
    adminUserSort, setAdminUserSort, newUserForm, setNewUserForm,
    newUserSaving, resetPwdTarget, setResetPwdTarget, resetPwdValue, setResetPwdValue,
    resetPwdSaving, handleSaveProfile, handleThemeToggle, savePreference,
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
<div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>

  <div className="top-header">
    <div className="page-title-area" style={{ flexDirection: 'row', alignItems: 'center', gap: '12px' }}>
      <button className="btn btn-secondary" style={{ padding: '8px' }} onClick={() => navigate(buildRoute.home())}>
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
          <label htmlFor="profile-display-name" style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '7px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Display Name</label>
          <input
            id="profile-display-name"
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
            <label htmlFor="profile-current-pwd" style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '7px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Current Password</label>
            <div style={{ position: 'relative' }}>
              <input id="profile-current-pwd" className="form-input" type={profileShowPwd ? 'text' : 'password'} placeholder="Enter current password"
                value={profileCurrentPwd} onChange={e => setProfileCurrentPwd(e.target.value)}
                autoComplete="current-password" style={{ fontSize: '0.88rem', paddingRight: '44px' }} />
              <button type="button" onClick={() => setProfileShowPwd(v => !v)} aria-label={profileShowPwd ? 'Hide password' : 'Show password'} title={profileShowPwd ? 'Hide' : 'Show'}
                style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', padding: '4px' }}>
                {profileShowPwd ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="profile-new-pwd" style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '7px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>New Password</label>
            <div style={{ position: 'relative' }}>
              <input id="profile-new-pwd" className="form-input" type={profileShowPwd ? 'text' : 'password'} placeholder="Min. 6 characters"
                value={profileNewPwd} onChange={e => setProfileNewPwd(e.target.value)}
                autoComplete="new-password" style={{ fontSize: '0.88rem', paddingRight: '44px' }} />
              <button type="button" onClick={() => setProfileShowPwd(v => !v)} aria-label={profileShowPwd ? 'Hide password' : 'Show password'} title={profileShowPwd ? 'Hide' : 'Show'}
                style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', padding: '4px' }}>
                {profileShowPwd ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="profile-confirm-pwd" style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '7px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Confirm Password</label>
            <div style={{ position: 'relative' }}>
              <input id="profile-confirm-pwd" className="form-input" type={profileShowPwd ? 'text' : 'password'} placeholder="Re-enter new password"
                value={profileConfirmPwd} onChange={e => setProfileConfirmPwd(e.target.value)}
                autoComplete="new-password"
                style={{ fontSize: '0.88rem', paddingRight: '44px', borderColor: profileNewPwd && profileConfirmPwd && profileNewPwd !== profileConfirmPwd ? '#ef4444' : undefined }} />
              <button type="button" onClick={() => setProfileShowPwd(v => !v)} aria-label={profileShowPwd ? 'Hide password' : 'Show password'} title={profileShowPwd ? 'Hide' : 'Show'}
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
          <button className="btn btn-secondary" onClick={() => navigate(buildRoute.home())} style={{ fontSize: '0.85rem' }}>
        Discard Changes
      </button>
      <button className="btn btn-primary" onClick={() => {
          handleSaveProfile(profileCurrentPwd, profileNewPwd, profileConfirmPwd);
          setProfileCurrentPwd('');
          setProfileNewPwd('');
          setProfileConfirmPwd('');
        }} disabled={profileSaving}
        style={{ minWidth: '150px', fontSize: '0.85rem', background: 'linear-gradient(135deg, #6366f1, #a855f7)', border: 'none', boxShadow: '0 4px 14px rgba(99,102,241,0.4)' }}>
        {profileSaving
          ? <><RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} /> Saving...</>
          : <><Save size={14} /> Save Changes</>
        }
      </button>
    </div>

  </div>
</div>
  );
}
