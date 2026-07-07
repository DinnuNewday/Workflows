import { useEffect } from 'react';
import { Folder, Plus, Trash2, Settings, ChevronRight } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

export function ProjectsPage() {
  const {
    projects, filteredProjects, projectSearch, setProjectSearch,
    projectSort, setProjectSort, currentUser, setIsEditingProject,
    setNewProject, setShowProjectModal, handleSelectProject,
    handleToggleActiveProject, handleEditProjectClick, handleDeleteProject,
    fetchProjects,
  } = useAppContext();

  // Refetch on every mount so navigating back or refreshing always gets fresh data
  useEffect(() => { fetchProjects(); }, []);

  return (
    <>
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

      {/* Stats bar */}
      <div style={{ display: 'flex', gap: '1px', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-secondary)', flexShrink: 0 }}>
        {[
          { label: 'Total Projects', value: projects.length },
          { label: 'Active', value: projects.filter(p => p.active === 1).length, color: 'var(--success)' },
          { label: 'Inactive', value: projects.filter(p => p.active !== 1).length, color: 'var(--text-dark)' },
          { label: 'Showing', value: filteredProjects.length },
        ].map((stat, i) => (
          <div key={i} style={{ padding: '8px 20px', display: 'flex', alignItems: 'center', gap: '8px', borderRight: '1px solid var(--border-color)' }}>
            <span style={{ fontSize: '1.1rem', fontWeight: 800, color: stat.color || 'var(--text-main)', lineHeight: 1 }}>{stat.value}</span>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-dark)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{stat.label}</span>
          </div>
        ))}
      </div>

      <div style={{ padding: '20px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {filteredProjects.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '80px 0', color: 'var(--text-muted)' }}>
            <Folder size={48} style={{ opacity: 0.2, marginBottom: '16px' }} />
            <h3 style={{ marginBottom: '8px' }}>No projects found</h3>
            <p style={{ fontSize: '0.85rem' }}>Try adjusting your search, or create a new project.</p>
          </div>
        ) : (
          filteredProjects.map((project) => {
            const initials = project.name.trim().split(/\s+/).slice(0, 2).map((w: string) => w[0]?.toUpperCase()).join('');
            const avatarColors = ['#6366f1','#10b981','#f59e0b','#ef4444','#06b6d4','#8b5cf6','#ec4899','#14b8a6'];
            const avatarBg = avatarColors[project.name.charCodeAt(0) % avatarColors.length];
            const isActive = project.active === 1;

            return (
              <div key={project.id} className="project-row-card" onClick={() => handleSelectProject(project)}>
                {/* Avatar */}
                <div style={{
                  width: '36px', height: '36px', borderRadius: '8px', flexShrink: 0,
                  background: `linear-gradient(135deg, ${avatarBg}cc, ${avatarBg}88)`,
                  border: `1px solid ${avatarBg}44`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '0.78rem', fontWeight: 800, color: '#fff',
                  boxShadow: `0 2px 8px ${avatarBg}33`,
                }}>
                  {initials}
                </div>

                {/* Name + description */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
                    <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '320px' }}>
                      {project.name}
                    </span>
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
                      <div style={{ width: '4px', height: '4px', borderRadius: '50%', background: 'currentColor', flexShrink: 0 }} />
                      {isActive ? 'Active' : 'Inactive'}
                    </div>
                  </div>
                  <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '500px' }}>
                    {project.description || <span style={{ fontStyle: 'italic', color: 'var(--text-dark)' }}>No description</span>}
                  </p>
                </div>

                {/* Dates */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '3px', flexShrink: 0, minWidth: '140px' }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Created {new Date(project.created_at).toLocaleDateString()}</span>
                  {project.updated_at && (
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-dark)' }}>Updated {new Date(project.updated_at).toLocaleDateString()}</span>
                  )}
                </div>

                {/* Admin actions */}
                {currentUser?.role === 'admin' && (
                  <div className="project-row-actions" onClick={(e) => e.stopPropagation()}>
                    <button className="btn btn-secondary" style={{ height: '28px', padding: '0 10px', fontSize: '0.74rem', gap: '4px' }}
                      onClick={(e) => handleEditProjectClick(project, e)} title="Edit project">
                      <Settings size={11} /><span>Edit</span>
                    </button>
                    <button className="btn btn-danger" style={{ height: '28px', width: '28px', padding: '0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                      onClick={(e) => handleDeleteProject(project.id, e)} title="Delete project">
                      <Trash2 size={11} />
                    </button>
                  </div>
                )}

                <ChevronRight size={15} style={{ color: 'var(--text-dark)', flexShrink: 0, transition: 'color 0.15s' }} className="project-row-chevron" />
              </div>
            );
          })
        )}
      </div>
    </>
  );
}
