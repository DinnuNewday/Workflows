import { useEffect, useState } from 'react';
import { Folder, Plus, Trash2, Settings, ChevronRight, Activity } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

export function ProjectsPage() {
  const {
    projects, filteredProjects, projectSearch, setProjectSearch,
    projectSort, setProjectSort, currentUser, setIsEditingProject,
    setNewProject, setShowProjectModal, handleSelectProject,
    handleToggleActiveProject, handleEditProjectClick, handleDeleteProject,
    fetchProjects,
  } = useAppContext();

  // Local status filter — driven by clicking stat chips
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Refetch on every mount so navigating back or refreshing always gets fresh data
  useEffect(() => { fetchProjects(); }, []);

  const displayProjects = filteredProjects.filter(p => {
    if (statusFilter === 'active')   return p.active === 1;
    if (statusFilter === 'inactive') return p.active !== 1;
    return true;
  });

  const stats = [
    { key: null,       label: 'Total',    value: projects.length,                               color: 'var(--text-main)' },
    { key: 'active',   label: 'Active',   value: projects.filter(p => p.active === 1).length,   color: 'var(--success)' },
    { key: 'inactive', label: 'Inactive', value: projects.filter(p => p.active !== 1).length,  color: 'var(--text-dark)' },
    { key: null,       label: 'Showing',  value: displayProjects.length,                        color: 'var(--accent-light)' },
  ] as const;

  const avatarColors = ['#6366f1','#10b981','#f59e0b','#ef4444','#06b6d4','#8b5cf6','#ec4899','#14b8a6'];

  return (
    <>
      {/* ── Header ─────────────────────────────────────────────────── */}
      <div className="top-header">
        <div className="page-title-area">
          <h1 className="page-title">Projects Dashboard</h1>
          <span className="page-subtitle">Manage workspace scopes and trigger environments</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <input type="text" className="form-input"
            style={{ width: '200px', height: '32px', fontSize: '0.8rem', padding: '4px 10px' }}
            placeholder="Search projects..." value={projectSearch}
            onChange={(e) => setProjectSearch(e.target.value)}
          />
          <select className="form-select"
            style={{ height: '32px', padding: '4px 8px', fontSize: '0.8rem', width: '160px' }}
            value={projectSort} onChange={(e) => setProjectSort(e.target.value)}
          >
            <option value="name-asc">Name: A → Z</option>
            <option value="name-desc">Name: Z → A</option>
            <option value="created-desc">Newest First</option>
            <option value="created-asc">Oldest First</option>
            <option value="updated-desc">Recently Updated</option>
            <option value="status-desc">Active First</option>
            <option value="status-asc">Inactive First</option>
          </select>
          {currentUser?.role === 'admin' && (
            <button className="btn btn-primary" onClick={() => {
              setIsEditingProject(false);
              setNewProject({ name: '', description: '' });
              setShowProjectModal(true);
            }}>
              <Plus size={16} /><span>New Project</span>
            </button>
          )}
        </div>
      </div>

      {/* ── Clickable Stats Bar ─────────────────────────────────────── */}
      <div style={{ display: 'flex', gap: '1px', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-secondary)', flexShrink: 0 }}>
        {stats.map((stat) => {
          const active = stat.key !== null && statusFilter === stat.key;
          return (
            <button
              key={stat.label}
              onClick={() => stat.key !== null && setStatusFilter(prev => prev === stat.key ? 'all' : stat.key as 'active' | 'inactive')}
              style={{
                padding: '10px 22px', display: 'flex', alignItems: 'center', gap: '10px',
                borderRight: '1px solid var(--border-color)', border: 'none',
                background: active ? 'rgba(99,102,241,0.1)' : 'transparent',
                cursor: stat.key !== null ? 'pointer' : 'default',
                borderBottom: active ? '2px solid var(--accent)' : '2px solid transparent',
                transition: 'background 0.15s',
                position: 'relative',
              }}
              title={stat.key !== null ? `Filter by ${stat.label.toLowerCase()}` : undefined}
            >
              <span style={{ fontSize: '1.2rem', fontWeight: 800, color: active ? 'var(--accent-light)' : stat.color, lineHeight: 1 }}>
                {stat.value}
              </span>
              <span style={{ fontSize: '0.7rem', color: active ? 'var(--accent-light)' : 'var(--text-dark)', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>
                {stat.label}
                {active && ' ✕'}
              </span>
            </button>
          );
        })}
        {statusFilter !== 'all' && (
          <button
            onClick={() => setStatusFilter('all')}
            style={{ marginLeft: 'auto', padding: '10px 16px', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.72rem', color: 'var(--text-muted)', borderLeft: '1px solid var(--border-color)' }}
          >
            Clear filter ✕
          </button>
        )}
      </div>

      {/* ── Card Grid ───────────────────────────────────────────────── */}
      <div style={{ padding: '24px', overflowY: 'auto', flex: 1 }}>
        {displayProjects.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '80px 0', color: 'var(--text-muted)' }}>
            <Folder size={48} style={{ opacity: 0.2, marginBottom: '16px' }} />
            <h3 style={{ marginBottom: '8px' }}>
              {statusFilter !== 'all' ? `No ${statusFilter} projects` : 'No projects found'}
            </h3>
            <p style={{ fontSize: '0.85rem' }}>
              {statusFilter !== 'all' ? 'Try a different filter.' : 'Try adjusting your search, or create a new project.'}
            </p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: '16px' }}>
            {displayProjects.map((project) => {
              const initials = project.name.trim().split(/\s+/).slice(0, 2).map((w: string) => w[0]?.toUpperCase()).join('');
              const avatarBg = avatarColors[project.name.charCodeAt(0) % avatarColors.length];
              const isActive = project.active === 1;

              return (
                <div
                  key={project.id}
                  className="project-card glass"
                  onClick={() => handleSelectProject(project)}
                  style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', padding: '0', overflow: 'hidden', position: 'relative' }}
                >
                  {/* Top colour stripe */}
                  <div style={{
                    height: '4px', flexShrink: 0,
                    background: isActive
                      ? `linear-gradient(90deg, ${avatarBg}, ${avatarBg}88)`
                      : 'linear-gradient(90deg, var(--text-dark), var(--bg-tertiary))',
                  }} />

                  {/* Card body */}
                  <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px', flex: 1 }}>
                    {/* Avatar + name row */}
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px' }}>
                      <div style={{
                        width: '44px', height: '44px', borderRadius: '10px', flexShrink: 0,
                        background: `linear-gradient(135deg, ${avatarBg}dd, ${avatarBg}88)`,
                        border: `1px solid ${avatarBg}44`,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '0.9rem', fontWeight: 800, color: '#fff',
                        boxShadow: `0 2px 10px ${avatarBg}33`,
                      }}>
                        {initials}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                          <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '190px' }}>
                            {project.name}
                          </span>
                          {/* Status badge — clickable by admin */}
                          <div
                            onClick={(e) => { e.stopPropagation(); if (currentUser?.role === 'admin') handleToggleActiveProject(project, e); }}
                            title={currentUser?.role === 'admin' ? (isActive ? 'Click to deactivate' : 'Click to activate') : undefined}
                            style={{
                              display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0,
                              padding: '2px 8px', fontSize: '0.66rem', fontWeight: 700,
                              cursor: currentUser?.role === 'admin' ? 'pointer' : 'default',
                              background: isActive ? 'rgba(16,185,129,0.1)' : 'rgba(100,116,139,0.08)',
                              color: isActive ? 'var(--success)' : 'var(--text-dark)',
                              border: `1px solid ${isActive ? 'rgba(16,185,129,0.25)' : 'rgba(100,116,139,0.2)'}`,
                            }}
                          >
                            <div style={{ width: '4px', height: '4px', borderRadius: '50%', background: 'currentColor' }} />
                            {isActive ? 'Active' : 'Inactive'}
                          </div>
                        </div>
                        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.4,
                          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                          {project.description || <span style={{ fontStyle: 'italic', color: 'var(--text-dark)' }}>No description</span>}
                        </p>
                      </div>
                    </div>

                    {/* Dates */}
                    <div style={{ display: 'flex', gap: '12px', fontSize: '0.7rem', color: 'var(--text-dark)' }}>
                      <span>Created {new Date(project.created_at).toLocaleDateString()}</span>
                      {project.updated_at && <span>· Updated {new Date(project.updated_at).toLocaleDateString()}</span>}
                    </div>
                  </div>

                  {/* Card footer with action buttons */}
                  <div style={{
                    padding: '10px 16px', borderTop: '1px solid var(--border-color)',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    background: 'rgba(0,0,0,0.08)',
                  }} onClick={e => e.stopPropagation()}>
                    <button
                      className="btn btn-primary"
                      style={{ height: '28px', padding: '0 14px', fontSize: '0.76rem', gap: '5px' }}
                      onClick={() => handleSelectProject(project)}
                    >
                      <Activity size={12} /><span>Open</span>
                    </button>
                    {currentUser?.role === 'admin' && (
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button className="btn btn-secondary"
                          style={{ height: '28px', padding: '0 10px', fontSize: '0.74rem', gap: '4px' }}
                          onClick={(e) => handleEditProjectClick(project, e)}>
                          <Settings size={11} /><span>Edit</span>
                        </button>
                        <button className="btn btn-danger"
                          style={{ height: '28px', width: '28px', padding: '0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                          onClick={(e) => handleDeleteProject(project.id, e)}>
                          <Trash2 size={11} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
