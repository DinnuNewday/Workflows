/**
 * AppLayout.tsx — Persistent shell rendered for all authenticated routes.
 *
 * Renders:
 *  • Sidebar navigation (with workspace popover, tree connectors, etc.)
 *  • <Outlet /> — React Router injects the matched page here
 *  • Global modals: Create Project, Create Workflow, Confirm, Toast stack
 *
 * All sidebar and modal JSX has been lifted out of App.tsx into this file.
 */
import React from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import {
  Folder, Plus, ArrowLeft, History, Activity, Play, Settings, ChevronLeft,
  ChevronRight, ShieldAlert, Lock, ExternalLink, RefreshCw, Key, Eye, EyeOff,
  AlertCircle, CheckCircle, X, Square, Trash2
} from 'lucide-react';
import { useAppContext } from './context/AppContext';
import { buildRoute } from './routes';

export function AppLayout() {
  const ctx = useAppContext();
  const navigate = useNavigate();

  const {
    currentUser, setCurrentUser, setAuthToken,
    page, setPage,
    activeProject, setActiveProject, activeWorkflow, setActiveWorkflow,
    workflows, isLightTheme,
    sidebarCollapsed, setSidebarCollapsed, savePreference,
    workspacePopoverOpen, setWorkspacePopoverOpen,
    editingConfigWf, setEditingConfigWf,
    runsPage: _runsPage, setRunsPage, runSearch: _runSearch, setRunSearch,
    showToast, toasts,
    confirmDialog, setConfirmDialog,
    showProjectModal, setShowProjectModal, newProject, setNewProject,
    showWorkflowModal, setShowWorkflowModal,
    isEditingProject, setIsEditingProject, setEditingProjectId,
    handleCreateProject, handleSelectWorkflow,
    showAddUserModal, setShowAddUserModal,
    showNewUserPwd, setShowNewUserPwd,
    newUserForm, setNewUserForm, newUserSaving, handleAddUser,
    resetPwdTarget, setResetPwdTarget, resetPwdValue, setResetPwdValue,
    resetPwdSaving, handleResetPassword, showResetPwd, setShowResetPwd,
    showSaveVersionModal, setShowSaveVersionModal, postSaveAction, setPostSaveAction,
    executeSaveCanvas, activeWorkflow: aw, showRunWarningModal, setShowRunWarningModal,
    saveCanvas, executeRunFlow,
    showWorkflowConfigModal, setShowWorkflowConfigModal, handleSaveWorkflowConfig,
    handleSelectWorkflow: selectWf,
    newWorkflow, setNewWorkflow, handleCreateWorkflow,
    profileDisplayName, setProfileDisplayName,
  } = ctx;

  return (
    <div className={`app-container ${isLightTheme ? 'light-theme' : ''}`}>

      {/* ── Sidebar ─────────────────────────────────────────────────────── */}
      <div
        className="sidebar"
        style={{
          width: sidebarCollapsed ? '58px' : '220px',
          transition: 'width 0.22s cubic-bezier(0.4,0,0.2,1)',
          overflowX: 'hidden',
          flexShrink: 0,
        }}
      >
        {/* Logo + collapse */}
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
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
            >
              <ChevronLeft size={13} />
            </button>
          )}
        </div>

        {/* Expand button (collapsed only) */}
        {sidebarCollapsed && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '6px 0 4px' }}>
            <button
              className="sidebar-collapse-btn"
              onClick={() => { setSidebarCollapsed(false); savePreference('sidebarCollapsed', false); }}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              style={{ width: '30px', height: '30px' }}
            >
              <ChevronRight size={13} />
            </button>
          </div>
        )}

        {/* Scrollable nav */}
        <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', display: 'flex', flexDirection: 'column' }}>
          {!sidebarCollapsed && <div className="sidebar-section-label">Main</div>}
          {sidebarCollapsed && <div style={{ height: '8px' }} />}

          <ul className="nav-list" style={{ padding: sidebarCollapsed ? '0 6px' : '0 8px' }}>
            <li
              className={`nav-item ${page === 'projects' ? 'active' : ''}`}
              style={{ justifyContent: sidebarCollapsed ? 'center' : 'flex-start', padding: sidebarCollapsed ? '10px' : '9px 12px' }}
              onClick={() => { navigate(buildRoute.home()); setActiveProject(null); setActiveWorkflow(null); }}
              title={sidebarCollapsed ? 'All Projects' : undefined}
            >
              <Folder size={15} style={{ flexShrink: 0 }} />
              {!sidebarCollapsed && <span>All Projects</span>}
            </li>
            <li
              className={`nav-item ${page === 'runs' && !activeWorkflow ? 'active' : ''}`}
              style={{ justifyContent: sidebarCollapsed ? 'center' : 'flex-start', padding: sidebarCollapsed ? '10px' : '9px 12px' }}
              onClick={() => { setActiveWorkflow(null); setRunsPage(1); setRunSearch(''); navigate(activeProject ? buildRoute.runs(activeProject.id) : buildRoute.globalRuns()); }}
              title={sidebarCollapsed ? 'Global Runs Log' : undefined}
            >
              <History size={15} style={{ flexShrink: 0 }} />
              {!sidebarCollapsed && <span>Global Runs Log</span>}
            </li>
            {currentUser?.role === 'admin' && (
              <li
                className={`nav-item ${page === 'admin' ? 'active' : ''}`}
                style={{ justifyContent: sidebarCollapsed ? 'center' : 'flex-start', padding: sidebarCollapsed ? '10px' : '9px 12px' }}
                onClick={() => navigate(buildRoute.admin())}
                title={sidebarCollapsed ? 'Admin Panel' : undefined}
              >
                <ShieldAlert size={15} style={{ flexShrink: 0 }} />
                {!sidebarCollapsed && <span>Admin Panel</span>}
              </li>
            )}
          </ul>

          {/* Workspace section — only shown when a project is active */}
          {activeProject && (
            <>
              {!sidebarCollapsed && <div className="sidebar-divider" />}
              {!sidebarCollapsed && <div className="sidebar-section-label">Workspace</div>}
              {sidebarCollapsed && <div style={{ height: '6px' }} />}

              <ul className="nav-list" style={{ padding: sidebarCollapsed ? '0 6px' : '0 8px' }}>

                {/* Collapsed: folder icon → popover */}
                {sidebarCollapsed && (
                  <li style={{ listStyle: 'none', position: 'relative' }}>
                    <div
                      className={`nav-item ${['workflows','editor','runs','workflow_settings'].includes(page) ? 'active' : ''}`}
                      style={{ justifyContent: 'center', padding: '10px', position: 'relative' }}
                      onClick={() => setWorkspacePopoverOpen(v => !v)}
                      title={activeProject.name}
                    >
                      <Folder size={15} color="var(--accent-light)" />
                      {activeWorkflow && (
                        <div style={{ position: 'absolute', top: '6px', right: '6px', width: '5px', height: '5px', borderRadius: '50%', background: 'var(--accent-light)' }} />
                      )}
                    </div>

                    {workspacePopoverOpen && (
                      <>
                        <div style={{ position: 'fixed', inset: 0, zIndex: 49 }} onClick={() => setWorkspacePopoverOpen(false)} />
                        <div className="sidebar-popover">
                          <div className="sidebar-popover-header">
                            <Folder size={13} color="var(--accent-light)" />
                            <span style={{ fontWeight: 700, color: 'var(--accent-light)', fontSize: '0.8rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {activeProject.name}
                            </span>
                            <button className="sidebar-popover-view-btn"
                              onClick={() => { navigate(buildRoute.workflows(activeProject.id)); setActiveWorkflow(null); setWorkspacePopoverOpen(false); }}
                              title="Open workflows list">
                              <ExternalLink size={11} />
                            </button>
                          </div>
                          <div className="sidebar-popover-body">
                            {workflows.length === 0 && (
                              <div style={{ padding: '12px 14px', fontSize: '0.75rem', color: 'var(--text-dark)', fontStyle: 'italic' }}>No workflows yet</div>
                            )}
                            <div style={{ borderLeft: '1px solid var(--border-color)', margin: '4px 0 4px 14px' }}>
                              {workflows.map((w) => {
                                const isSel = activeWorkflow?.id === w.id;
                                return (
                                  <div key={w.id} style={{ position: 'relative', paddingLeft: '14px' }}>
                                    <div style={{ position: 'absolute', left: 0, top: '50%', width: '14px', height: '1px', background: 'var(--border-color)' }} />
                                    <div className={`sidebar-popover-item ${isSel ? 'active' : ''}`}
                                      onClick={() => handleSelectWorkflow(w)}>
                                      <div style={{ width: '7px', height: '7px', borderRadius: '50%', flexShrink: 0, background: w.active === 1 ? 'var(--success)' : 'var(--danger)', opacity: w.active === 1 ? 1 : 0.7 }} />
                                      <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{w.name}</span>
                                    </div>
                                    {isSel && (
                                      <div className="sidebar-popover-sub">
                                        <div className={`sidebar-popover-subitem ${page === 'editor' ? 'active' : ''}`}
                                          onClick={() => { navigate(buildRoute.editor(activeProject.id, w.id)); setWorkspacePopoverOpen(false); }}>
                                          <Play size={10} /><span>Canvas</span>
                                        </div>
                                        <div className={`sidebar-popover-subitem ${page === 'runs' ? 'active' : ''}`}
                                          onClick={() => { setActiveWorkflow(w); setRunsPage(1); setRunSearch(''); navigate(buildRoute.runs(activeProject.id, w.id)); setWorkspacePopoverOpen(false); }}>
                                          <History size={10} /><span>Runs</span>
                                        </div>
                                        <div className={`sidebar-popover-subitem ${page === 'workflow_settings' ? 'active' : ''}`}
                                          onClick={() => { setEditingConfigWf({ ...w }); navigate(buildRoute.workflowSettings(activeProject.id, w.id)); setWorkspacePopoverOpen(false); }}>
                                          <Settings size={10} /><span>Settings</span>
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

                {/* Expanded: project + workflow tree */}
                {!sidebarCollapsed && (
                  <>
                    <li className={`nav-item ${page === 'workflows' ? 'active' : ''}`} style={{ padding: '9px 12px' }}
                      onClick={() => { navigate(buildRoute.workflows(activeProject.id)); setActiveWorkflow(null); }}>
                      <Folder size={14} color="var(--accent-light)" style={{ flexShrink: 0 }} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '0.82rem', fontWeight: 600, color: 'var(--accent-light)' }}>
                        {activeProject.name}
                      </span>
                    </li>
                    <div className="sidebar-tree-trunk">
                      {workflows.map((w) => {
                        const isSel = activeWorkflow?.id === w.id;
                        return (
                          <div key={w.id} className="sidebar-tree-leaf">
                            <div className={`nav-item ${isSel && !['runs','workflow_settings'].includes(page) ? 'active' : ''}`}
                              style={{ fontSize: '0.8rem', padding: '7px 10px', display: 'flex', alignItems: 'center', gap: '7px' }}
                              onClick={() => handleSelectWorkflow(w)}>
                              <div style={{ width: '7px', height: '7px', borderRadius: '50%', flexShrink: 0, background: w.active === 1 ? 'var(--success)' : 'var(--danger)', boxShadow: w.active === 1 ? '0 0 5px var(--success)' : 'none', opacity: w.active === 1 ? 1 : 0.7 }} />
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, color: w.active === 1 ? undefined : 'var(--text-dark)' }}>{w.name}</span>
                            </div>
                            {isSel && (
                              <div className="sidebar-subtree-trunk">
                                <div className="sidebar-subtree-leaf">
                                  <div className={`nav-item-sub ${page === 'editor' ? 'active' : ''}`}
                                    onClick={() => navigate(buildRoute.editor(activeProject.id, w.id))}>
                                    <Play size={11} style={{ flexShrink: 0 }} /><span>Canvas</span>
                                  </div>
                                </div>
                                <div className="sidebar-subtree-leaf">
                                  <div className={`nav-item-sub ${page === 'runs' ? 'active' : ''}`}
                                    onClick={() => { setActiveWorkflow(w); setRunsPage(1); setRunSearch(''); navigate(buildRoute.runs(activeProject.id, w.id)); }}>
                                    <History size={11} style={{ flexShrink: 0 }} /><span>Runs</span>
                                  </div>
                                </div>
                                <div className="sidebar-subtree-leaf">
                                  <div className={`nav-item-sub ${page === 'workflow_settings' ? 'active' : ''}`}
                                    onClick={() => { setEditingConfigWf({ ...w }); navigate(buildRoute.workflowSettings(activeProject.id, w.id)); }}>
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
                  </>
                )}
              </ul>
            </>
          )}
        </div>

        {/* User footer */}
        {currentUser && (
          <div className="sidebar-user-card" style={{
            flexDirection: sidebarCollapsed ? 'column' : 'row',
            justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
            padding: sidebarCollapsed ? '10px 0' : undefined,
            gap: sidebarCollapsed ? '6px' : '10px',
          }}>
            <div className="sidebar-avatar" style={{ borderRadius: sidebarCollapsed ? '10px' : '8px' }}
              title={`${currentUser.display_name || currentUser.username} · ${currentUser.role}`}
              onClick={() => { setProfileDisplayName(currentUser.display_name || currentUser.username); navigate(buildRoute.profile()); }}>
              {currentUser.username.substring(0, 2).toUpperCase()}
            </div>
            {!sidebarCollapsed && (
              <div className="sidebar-user-info"
                onClick={() => { setProfileDisplayName(currentUser.display_name || currentUser.username); navigate(buildRoute.profile()); }}
                title="View profile">
                <div className="sidebar-user-name">{currentUser.display_name || currentUser.username}</div>
                <div className="sidebar-user-role">{currentUser.role}</div>
              </div>
            )}
            <button className="sidebar-signout-btn"
              onClick={() => {
                // HIGH #7 — Clear httpOnly cookie on the server + local state
                import('axios').then(({ default: axios }) => axios.post('/api/auth/logout').catch(() => {}));
                localStorage.removeItem('orchestrator_user');
                localStorage.removeItem('orchestrator_token');
                setCurrentUser(null);
                setAuthToken(null);
                showToast('Signed out successfully.', 'info');
              }}
              aria-label="Sign out"
              title="Sign out">
              <Lock size={13} />
            </button>
          </div>
        )}
      </div>

      {/* ── Main content (route outlet) ─────────────────────────────────── */}
      <div className="main-content">
        <Outlet />
      </div>

      {/* ── Global modals (visible from any route) ───────────────────────── */}

      {/* Add User Modal */}
      {showAddUserModal && (
        <div className="modal-overlay" onClick={() => setShowAddUserModal(false)}>
          <div className="modal-container" onClick={e => e.stopPropagation()} style={{ maxWidth: '460px' }}>
            <div style={{ marginBottom: '20px' }}>
              <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)' }}>Add New User</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>Create a new account with login credentials</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {[
                { label: 'Username *', key: 'username', type: 'text', placeholder: 'e.g. john.doe' },
              ].map(f => (
                <div key={f.key}>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase' as const, letterSpacing: '0.05em' }}>{f.label}</label>
                  <input className="form-input" type={f.type} placeholder={f.placeholder}
                    value={(newUserForm as any)[f.key]}
                    onChange={e => setNewUserForm((v: any) => ({ ...v, [f.key]: e.target.value }))} />
                </div>
              ))}
              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase' as const, letterSpacing: '0.05em' }}>Password * (min 6 chars)</label>
                <div style={{ position: 'relative' }}>
                  <input className="form-input" type={showNewUserPwd ? 'text' : 'password'} placeholder="Temporary password"
                    value={newUserForm.password} onChange={e => setNewUserForm((f: any) => ({ ...f, password: e.target.value }))} style={{ paddingRight: '44px' }} />
                  <button type="button" onClick={() => setShowNewUserPwd((v: any) => !v)}
                    style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', padding: '4px' }}>
                    {showNewUserPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase' as const, letterSpacing: '0.05em' }}>Role</label>
                <select className="form-input" value={newUserForm.role} onChange={e => setNewUserForm((f: any) => ({ ...f, role: e.target.value }))}>
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                  <option value="service">Service</option>
                </select>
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
            <div style={{ position: 'relative' }}>
              <input className="form-input" type={showResetPwd ? 'text' : 'password'} placeholder="Enter new password"
                value={resetPwdValue} onChange={e => setResetPwdValue(e.target.value)}
                style={{ paddingRight: '44px', borderColor: resetPwdValue && resetPwdValue.length < 6 ? '#ef4444' : undefined }} />
              <button type="button" onClick={() => setShowResetPwd((v: any) => !v)}
                style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', padding: '4px' }}>
                {showResetPwd ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
            {resetPwdValue && resetPwdValue.length < 6 && (
              <div style={{ fontSize: '0.72rem', color: '#ef4444', marginTop: '4px' }}>Must be at least 6 characters</div>
            )}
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

      {/* Create / Edit Project Modal */}
      {showProjectModal && (
        <div className="modal-overlay">
          <div className="modal-content glass" style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>{isEditingProject ? 'Edit Project' : 'Create New Project'}</h2>
              <button onClick={() => { setShowProjectModal(false); setIsEditingProject(false); setEditingProjectId(null); setNewProject({ name: '', description: '' }); }}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleCreateProject}>
              <div className="form-group">
                <label className="form-label">Project Name</label>
                <input type="text" className="form-input" required value={newProject.name}
                  onChange={(e) => setNewProject({ ...newProject, name: e.target.value })}
                  placeholder="E.g., Production Billing Pipelines" />
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea className="form-textarea" rows={2} value={newProject.description}
                  onChange={(e) => setNewProject({ ...newProject, description: e.target.value })}
                  placeholder="Describe the scope of this workflow group..." />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button type="button" className="btn btn-secondary"
                  onClick={() => { setShowProjectModal(false); setIsEditingProject(false); setEditingProjectId(null); setNewProject({ name: '', description: '' }); }}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">{isEditingProject ? 'Save Changes' : 'Create Project'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm dialog */}
      {confirmDialog?.isOpen && (
        <div className="modal-overlay" style={{ zIndex: 1500 }}>
          <div className="modal-content glass" style={{ maxWidth: '420px', padding: '20px' }}>
            <div className="modal-header" style={{ marginBottom: '12px' }}>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertCircle size={16} color="var(--danger)" style={{ flexShrink: 0 }} />
                {confirmDialog.title}
              </h2>
              <button onClick={() => setConfirmDialog(null)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: '1.5', marginBottom: confirmDialog.warning ? '12px' : '20px' }}>
              {confirmDialog.message}
            </div>
            {confirmDialog.warning && (
              <div style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: '7px', padding: '10px 12px', marginBottom: '20px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {confirmDialog.warning.split('\n').map((line: string, i: number) => (
                  <div key={i} style={{ fontSize: '0.78rem', color: 'var(--warning)', lineHeight: '1.45' }}>{line}</div>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setConfirmDialog(null)} style={{ padding: '6px 12px', fontSize: '0.75rem' }}>
                {confirmDialog.cancelText || 'Cancel'}
              </button>
              <button type="button" className="btn btn-danger" onClick={() => { confirmDialog.onConfirm(); setConfirmDialog(null); }} style={{ padding: '6px 12px', fontSize: '0.75rem' }}>
                {confirmDialog.confirmText || 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Create New Workflow Modal ───────────────────────────────────────── */}
      {showWorkflowModal && (
        <div className="modal-overlay">
          <div className="modal-content glass" style={{ maxWidth: '850px', width: '90%' }}>
            <div className="modal-header">
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Create New Workflow</h2>
              <button onClick={() => setShowWorkflowModal(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleCreateWorkflow} style={{ maxHeight: '75vh', overflowY: 'auto', paddingRight: '4px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
                {/* Left: General & Trigger */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">Workflow Name</label>
                    <input type="text" className="form-input" required value={newWorkflow.name}
                      onChange={(e) => setNewWorkflow({ ...newWorkflow, name: e.target.value })}
                      placeholder="E.g., Sync Bank Transactions" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Description</label>
                    <textarea className="form-textarea" rows={2} value={newWorkflow.description}
                      onChange={(e) => setNewWorkflow({ ...newWorkflow, description: e.target.value })}
                      placeholder="What operations does this sequence handle?" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Trigger Event Type</label>
                    <select className="form-select" value={newWorkflow.trigger_type}
                      onChange={(e) => setNewWorkflow({ ...newWorkflow, trigger_type: e.target.value })}>
                      <option value="manual">Manual Trigger Only (REST API / UI button)</option>
                      <option value="webhook">HTTP Webhook Listener (Accepts JSON body POSTs)</option>
                      <option value="file_watcher">Filesystem Watcher (Fires when file is created)</option>
                      <option value="db_poller">Database Entry Watcher (Queries target DB table periodically)</option>
                      <option value="timer">Timer / Scheduler Trigger (Interval or Calendar Schedule)</option>
                    </select>
                  </div>
                  {newWorkflow.trigger_type === 'file_watcher' && (
                    <fieldset style={{ border: '1px solid var(--border-color)', borderRadius: '8px', padding: '16px' }}>
                      <legend style={{ fontSize: '0.8rem', fontWeight: 'bold', color: 'var(--accent-light)', padding: '0 8px' }}>File Trigger Config</legend>
                      <div className="form-group">
                        <label className="form-label">Watch Directory Path</label>
                        <input type="text" className="form-input" required value={newWorkflow.trigger_config.folderPath}
                          onChange={(e) => setNewWorkflow({ ...newWorkflow, trigger_config: { ...newWorkflow.trigger_config, folderPath: e.target.value } })}
                          placeholder="E.g., D:/Projects/temp_watcher" />
                      </div>
                      <div className="form-group">
                        <label className="form-label">File Pattern Glob</label>
                        <input type="text" className="form-input" value={newWorkflow.trigger_config.pattern}
                          onChange={(e) => setNewWorkflow({ ...newWorkflow, trigger_config: { ...newWorkflow.trigger_config, pattern: e.target.value } })}
                          placeholder="E.g., *.json or *.*" />
                      </div>
                    </fieldset>
                  )}
                  {newWorkflow.trigger_type === 'db_poller' && (
                    <fieldset style={{ border: '1px solid var(--border-color)', borderRadius: '8px', padding: '16px' }}>
                      <legend style={{ fontSize: '0.8rem', fontWeight: 'bold', color: 'var(--accent-light)', padding: '0 8px' }}>Database Poller Config</legend>
                      <div className="form-group">
                        <label className="form-label">Target Database Type</label>
                        <select className="form-select" value={newWorkflow.trigger_config.dbType}
                          onChange={(e) => setNewWorkflow({ ...newWorkflow, trigger_config: { ...newWorkflow.trigger_config, dbType: e.target.value } })}>
                          <option value="sqlite">SQLite</option>
                          <option value="postgres">PostgreSQL</option>
                          <option value="mssql">MSSQL</option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Connection String</label>
                        <input type="text" className="form-input" required value={newWorkflow.trigger_config.connectionString}
                          onChange={(e) => setNewWorkflow({ ...newWorkflow, trigger_config: { ...newWorkflow.trigger_config, connectionString: e.target.value } })}
                          placeholder="Connection URL or sqlite file path" />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Polling Query SQL</label>
                        <textarea className="form-textarea" rows={2} required value={newWorkflow.trigger_config.query}
                          onChange={(e) => setNewWorkflow({ ...newWorkflow, trigger_config: { ...newWorkflow.trigger_config, query: e.target.value } })}
                          placeholder="SELECT * FROM transactions WHERE status = 'pending' LIMIT 5" />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Polling Interval (ms)</label>
                        <input type="number" className="form-input" min={1000} value={newWorkflow.trigger_config.intervalMs}
                          onChange={(e) => setNewWorkflow({ ...newWorkflow, trigger_config: { ...newWorkflow.trigger_config, intervalMs: Number(e.target.value) } })} />
                      </div>
                    </fieldset>
                  )}
                  {newWorkflow.trigger_type === 'timer' && (
                    <fieldset style={{ border: '1px solid var(--border-color)', borderRadius: '8px', padding: '16px' }}>
                      <legend style={{ fontSize: '0.8rem', fontWeight: 'bold', color: 'var(--accent-light)', padding: '0 8px' }}>Timer / Calendar Config</legend>
                      <div className="form-group">
                        <label className="form-label">Timer Mode</label>
                        <select className="form-select" value={newWorkflow.trigger_config.type || 'interval'}
                          onChange={(e) => setNewWorkflow({ ...newWorkflow, trigger_config: { ...newWorkflow.trigger_config, type: e.target.value } })}>
                          <option value="interval">Run at regular intervals</option>
                          <option value="schedule">Run on calendar schedule</option>
                        </select>
                      </div>
                      {(newWorkflow.trigger_config.type || 'interval') === 'interval' ? (
                        <div className="form-group">
                          <label className="form-label">Run every (Minutes)</label>
                          <input type="number" className="form-input" min={1} value={newWorkflow.trigger_config.intervalMins || 5}
                            onChange={(e) => setNewWorkflow({ ...newWorkflow, trigger_config: { ...newWorkflow.trigger_config, intervalMins: Number(e.target.value) } })} />
                        </div>
                      ) : (
                        <>
                          <div className="form-group">
                            <label className="form-label">Frequency</label>
                            <select className="form-select" value={newWorkflow.trigger_config.repeated || 'daily'}
                              onChange={(e) => setNewWorkflow({ ...newWorkflow, trigger_config: { ...newWorkflow.trigger_config, repeated: e.target.value } })}>
                              <option value="daily">Daily</option>
                              <option value="weekly">Weekly</option>
                              <option value="monthly">Monthly</option>
                            </select>
                          </div>
                          <div className="form-group">
                            <label className="form-label">Scheduled Time (HH:MM)</label>
                            <input type="text" className="form-input" value={newWorkflow.trigger_config.time || '12:00'}
                              onChange={(e) => setNewWorkflow({ ...newWorkflow, trigger_config: { ...newWorkflow.trigger_config, time: e.target.value } })} />
                          </div>
                        </>
                      )}
                    </fieldset>
                  )}
                </div>
                {/* Right: Schemas & Auth */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">API Custom URL Alias (Optional)</label>
                    <input type="text" className="form-input" value={newWorkflow.alias || ''}
                      onChange={(e) => setNewWorkflow({ ...newWorkflow, alias: e.target.value })}
                      placeholder="E.g., process-leads" />
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Trigger via <code>/api/workflows/alias/{'{alias}'}</code></span>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Authorization Token (Optional)</label>
                    <input type="text" className="form-input" value={newWorkflow.auth_token || ''}
                      onChange={(e) => setNewWorkflow({ ...newWorkflow, auth_token: e.target.value })}
                      placeholder="E.g., custom_token_xyz" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Input Variables Schema (JSON)</label>
                    <textarea className="form-textarea" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }} rows={4}
                      value={newWorkflow.input_schema || ''}
                      onChange={(e) => setNewWorkflow({ ...newWorkflow, input_schema: e.target.value })}
                      placeholder={'{\n  "param": { "type": "string", "default": "" }\n}'} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Result Schema (JSON)</label>
                    <textarea className="form-textarea" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }} rows={3}
                      value={newWorkflow.result_schema || ''}
                      onChange={(e) => setNewWorkflow({ ...newWorkflow, result_schema: e.target.value })}
                      placeholder={'{\n  "success": { "type": "boolean" }\n}'} />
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

      {/* ── Save Version Modal ─────────────────────────────────────────────── */}
      {showSaveVersionModal && activeWorkflow && (
        <div className="modal-overlay" style={{ zIndex: 1600 }}>
          <div className="modal-content glass" style={{ maxWidth: '420px', padding: '24px' }}>
            <div className="modal-header" style={{ marginBottom: '12px' }}>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-main)' }}>Save Workflow Version</h2>
              <button onClick={() => { setShowSaveVersionModal(false); setPostSaveAction(null); }}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: '1.5', marginBottom: '24px' }}>
              Would you like to increment the workflow version (creates a historical snapshot) or save directly to the current version ({activeWorkflow.version || 1})?
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button className="btn btn-primary" onClick={() => executeSaveCanvas(true)} style={{ justifyContent: 'center' }}>
                Create New Version (v{(activeWorkflow.version || 1) + 1})
              </button>
              <button className="btn btn-secondary" onClick={() => executeSaveCanvas(false)} style={{ justifyContent: 'center' }}>
                Overwrite Current Version (v{activeWorkflow.version || 1})
              </button>
              <button className="btn btn-secondary" onClick={() => { setShowSaveVersionModal(false); setPostSaveAction(null); }}
                style={{ justifyContent: 'center', border: 'none', background: 'transparent', color: 'var(--text-muted)' }}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Unsaved Changes Run Warning Modal ────────────────────────────── */}
      {showRunWarningModal && (
        <div className="modal-overlay" style={{ zIndex: 1600 }}>
          <div className="modal-content glass" style={{ maxWidth: '420px', padding: '24px' }}>
            <div className="modal-header" style={{ marginBottom: '12px' }}>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--warning)' }}>Unsaved Designer Changes</h2>
              <button onClick={() => setShowRunWarningModal(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: '1.5', marginBottom: '24px' }}>
              You have unsaved changes on the canvas. Running now will execute the last saved state.
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button className="btn btn-primary" onClick={() => { setShowRunWarningModal(false); setPostSaveAction(() => () => executeRunFlow()); saveCanvas(); }}
                style={{ justifyContent: 'center' }}>
                Save Changes &amp; Run
              </button>
              <button className="btn btn-secondary" onClick={() => { setShowRunWarningModal(false); executeRunFlow(); }}
                style={{ justifyContent: 'center' }}>
                Run Last Saved Layout
              </button>
              <button className="btn btn-secondary" onClick={() => setShowRunWarningModal(false)}
                style={{ justifyContent: 'center', border: 'none', background: 'transparent', color: 'var(--text-muted)' }}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast stack */}
      <div style={{ position: 'fixed', top: '20px', right: '20px', display: 'flex', flexDirection: 'column', gap: '8px', zIndex: 2000 }}>
        {toasts.map(t => (
          <div key={t.id} className="glass" style={{
            padding: '10px 16px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '10px',
            minWidth: '260px', maxWidth: '360px', boxShadow: 'var(--shadow-lg)',
            borderLeft: `4px solid ${t.type === 'success' ? 'var(--success)' : t.type === 'error' ? 'var(--danger)' : 'var(--accent)'}`,
            animation: 'slide-in 0.2s cubic-bezier(0, 0, 0.2, 1)', background: 'rgba(18, 22, 32, 0.9)'
          }}>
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
