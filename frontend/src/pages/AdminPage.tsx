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
import { useAppContext } from '../context/AppContext';

export function AdminPage() {
  const ctx = useAppContext();
  const navigate = useNavigate();
  const {
    page, setPage, activeProject, setActiveProject, activeWorkflow, setActiveWorkflow,
    activeRunId, projects, setProjects, workflows, setWorkflows, runs, nodeExecutions,
    auditLogs, showAuditLog, setShowAuditLog, filteredProjects,
    runSearch, setRunSearch, runSort, setRunSort,
    auditSearch, setAuditSearch, auditSort,
    projectSort, setProjectSort, projectSearch, setProjectSearch,
    workflowSearch, setWorkflowSearch, workflowSort, setWorkflowSort,
    toasts, showToast, confirmDialog, setConfirmDialog, triggerConfirm,
    showProjectModal, setShowProjectModal, newProject, setNewProject,
    isEditingProject, setIsEditingProject, editingProjectId, setEditingProjectId,
    showWorkflowModal, setShowWorkflowModal, newWorkflow, setNewWorkflow,
    currentUser, setCurrentUser, authToken, setAuthToken,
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
    handleSelectProject, handleToggleActiveWorkflow,
  } = ctx;

  // Load users on mount (handles direct URL navigation / page refresh to /admin)
  React.useEffect(() => {
    if (currentUser?.role === 'admin' && !adminUsersLoading) {
      // Directly fetch users via the context's existing function
      const anyCtx = ctx as any;
      if (typeof anyCtx.loadAdminUsers === 'function') {
        anyCtx.loadAdminUsers();
      }
    }
  }, []);

  return (
    <>
  <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>

    <div className="top-header">
      <div className="page-title-area" style={{ flexDirection: 'row', alignItems: 'center', gap: '12px' }}>
        <button className="btn btn-secondary" style={{ padding: '8px' }} onClick={() => navigate(buildRoute.home())}>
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
              <option value="username-asc">Username: A → Z</option>
              <option value="username-desc">Username: Z → A</option>
              <option value="role-asc">Role: A → Z</option>
              <option value="role-desc">Role: Z → A</option>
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
                  Username <span style={{ fontSize: '0.65rem', opacity: adminUserSort.startsWith('username') ? 1 : 0.3 }}>{adminUserSort === 'username-asc' ? 'Γû▓' : adminUserSort === 'username-desc' ? 'Γû╝' : 'Γåò'}</span>
                </th>
                <th>Display Name</th>
                <th style={{ cursor: 'pointer', userSelect: 'none' }} onClick={() => setAdminUserSort(s => s === 'role-asc' ? 'role-desc' : 'role-asc')}>
                  Role <span style={{ fontSize: '0.65rem', opacity: adminUserSort.startsWith('role') ? 1 : 0.3 }}>{adminUserSort === 'role-asc' ? 'Γû▓' : adminUserSort === 'role-desc' ? 'Γû╝' : 'Γåò'}</span>
                </th>
                <th style={{ cursor: 'pointer', userSelect: 'none' }} onClick={() => setAdminUserSort(s => s === 'status-asc' ? 'status-desc' : 'status-asc')}>
                  Status <span style={{ fontSize: '0.65rem', opacity: adminUserSort.startsWith('status') ? 1 : 0.3 }}>{adminUserSort === 'status-asc' ? 'Γû▓' : adminUserSort === 'status-desc' ? 'Γû╝' : 'Γåò'}</span>
                </th>
                <th style={{ cursor: 'pointer', userSelect: 'none' }} onClick={() => setAdminUserSort(s => s === 'created-desc' ? 'created-asc' : 'created-desc')}>
                  Created <span style={{ fontSize: '0.65rem', opacity: adminUserSort.startsWith('created') ? 1 : 0.3 }}>{adminUserSort === 'created-asc' ? 'Γû▓' : adminUserSort === 'created-desc' ? 'Γû╝' : 'Γåò'}</span>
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
                  <td style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>{u.created_at ? new Date(u.created_at).toLocaleDateString() : 'ΓÇö'}</td>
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

    </>
  );
}
