import { NavLink } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Bell,
  FolderKanban,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Search,
  Terminal,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function Sidebar({ onOpenPalette }) {
  const {
    user,
    projects,
    activeProjectId,
    setActiveProjectId,
    streamConnected,
    firingAlertsCount,
    logout,
  } = useAuth();

  return (
    <aside className="sidebar">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <div className="brand" style={{ padding: 0 }}>
          <div className="brand-mark">
            <Activity size={18} />
          </div>
          <div>
            <div className="brand-name">LogLens</div>
            <div className="brand-sub">Observability Suite</div>
          </div>
        </div>
        <span
          className={`live-pill${streamConnected ? '' : ' offline'}`}
          title={streamConnected ? 'Real-time SSE stream connected' : 'Stream reconnecting'}
        >
          <span className="live-dot" />
          {streamConnected ? 'LIVE' : 'OFF'}
        </span>
      </div>

      <button type="button" className="cmd-trigger" onClick={onOpenPalette}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <Search size={13} />
          Quick jump...
        </span>
        <span className="kbd">Ctrl+K</span>
      </button>

      <div className="sidebar-section">
        <div className="nav-label" style={{ paddingBottom: 0 }}>
          Project Scope
        </div>
        <select
          className="select"
          style={{ width: '100%' }}
          value={activeProjectId}
          onChange={(e) => setActiveProjectId(e.target.value)}
        >
          <option value="">All Projects ({projects.length})</option>
          {projects.map((p) => (
            <option key={p._id} value={p._id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      <nav className="nav-group">
        <div className="nav-label">Monitor</div>
        <NavLink to="/" end className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
          <LayoutDashboard size={16} />
          Overview
        </NavLink>
        <NavLink to="/issues" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
          <AlertTriangle size={16} />
          Issues
        </NavLink>
        <NavLink to="/releases" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
          <GitBranch size={16} />
          Releases
        </NavLink>
        <NavLink to="/alerts" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
          <Bell size={16} />
          Alerts & Rules
          {firingAlertsCount > 0 ? <span className="nav-badge">{firingAlertsCount}</span> : null}
        </NavLink>
      </nav>

      <nav className="nav-group">
        <div className="nav-label">Configure</div>
        <NavLink to="/projects" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
          <FolderKanban size={16} />
          Projects & Keys
        </NavLink>
        <NavLink to="/ingest" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
          <Terminal size={16} />
          Ingest Lab
        </NavLink>
      </nav>

      <div style={{ marginTop: 'auto' }}>
        <div className="user-card">
          <div style={{ minWidth: 0 }}>
            <div className="user-name">{user?.name}</div>
            <div className="user-email">{user?.email}</div>
          </div>
          <button
            className="btn btn-sm"
            style={{ padding: '6px 8px' }}
            onClick={logout}
            title="Sign out"
          >
            <LogOut size={14} />
          </button>
        </div>
      </div>
    </aside>
  );
}
