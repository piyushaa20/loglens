import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Bell,
  FolderKanban,
  GitBranch,
  LayoutDashboard,
  Search,
  Terminal,
} from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { SeverityBadge } from './Badges.jsx';

const NAV_ITEMS = [
  { label: 'Go to Overview', path: '/', icon: LayoutDashboard },
  { label: 'Go to Issues', path: '/issues', icon: AlertTriangle },
  { label: 'Go to Releases', path: '/releases', icon: GitBranch },
  { label: 'Go to Alerts & Rules', path: '/alerts', icon: Bell },
  { label: 'Go to Projects & API Keys', path: '/projects', icon: FolderKanban },
  { label: 'Go to Ingest Lab', path: '/ingest', icon: Terminal },
];

export function CommandPalette({ open, onClose }) {
  const navigate = useNavigate();
  const { projects, setActiveProjectId } = useAuth();
  const [query, setQuery] = useState('');
  const [issues, setIssues] = useState([]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setIssues([]);
      return undefined;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api.listIssues({ search: query.trim(), limit: 5 });
        setIssues(res.items);
      } catch {
        setIssues([]);
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [open, query]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const filteredNav = NAV_ITEMS.filter((item) => !q || item.label.toLowerCase().includes(q));

  const go = (path) => {
    navigate(path);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="palette" onClick={(e) => e.stopPropagation()}>
        <input
          autoFocus
          className="palette-input"
          placeholder="Search issues, navigate pages, or switch projects..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="palette-list">
          <div className="palette-section">Navigation</div>
          {filteredNav.map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.path} className="palette-item" onClick={() => go(item.path)}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                  <Icon size={15} color="#94a3b8" />
                  {item.label}
                </span>
              </button>
            );
          })}

          {projects.length > 0 ? (
            <>
              <div className="palette-section">Switch Project</div>
              <button
                className="palette-item"
                onClick={() => {
                  setActiveProjectId('');
                  onClose();
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                  <Activity size={15} color="#38bdf8" />
                  All Projects
                </span>
              </button>
              {projects.map((p) => (
                <button
                  key={p._id}
                  className="palette-item"
                  onClick={() => {
                    setActiveProjectId(p._id);
                    onClose();
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                    <FolderKanban size={15} color="#94a3b8" />
                    {p.name}
                  </span>
                  <span className="tag">{p.stats?.issues || 0} issues</span>
                </button>
              ))}
            </>
          ) : null}

          {issues.length > 0 ? (
            <>
              <div className="palette-section">Matching Issues</div>
              {issues.map((issue) => (
                <button
                  key={issue._id}
                  className="palette-item"
                  onClick={() => go(`/issues/${issue._id}`)}
                >
                  <span
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      minWidth: 0,
                      overflow: 'hidden',
                    }}
                  >
                    <Search size={13} color="#64748b" />
                    <span
                      style={{
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {issue.title}
                    </span>
                  </span>
                  <SeverityBadge severity={issue.severity} />
                </button>
              ))}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
