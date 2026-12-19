import { useState } from 'react';
import { Copy, KeyRound, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { api, formatRelativeTime } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export function ProjectsPage() {
  const { projects, refreshProjects, setActiveProjectId, pushToast } = useAuth();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [platform, setPlatform] = useState('node');
  const [creating, setCreating] = useState(false);
  const [revealedKey, setRevealedKey] = useState(null);
  const [error, setError] = useState('');

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    setError('');
    try {
      const res = await api.createProject({ name, description, platform });
      setRevealedKey({ projectName: res.project.name, key: res.rawApiKey });
      setName('');
      setDescription('');
      await refreshProjects();
      pushToast(`Project "${res.project.name}" created.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleRotate = async (project) => {
    if (
      !window.confirm(
        `Rotate API key for "${project.name}"? The previous key will stop working immediately.`
      )
    ) {
      return;
    }
    setError('');
    try {
      const res = await api.rotateApiKey(project._id);
      setRevealedKey({ projectName: project.name, key: res.rawApiKey });
      await refreshProjects();
      pushToast(`Rotated API key for "${project.name}".`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (project) => {
    if (!window.confirm(`Delete project "${project.name}" and ALL of its issues/events/rules?`)) {
      return;
    }
    try {
      await api.deleteProject(project._id);
      setActiveProjectId('');
      await refreshProjects();
      pushToast(`Deleted project "${project.name}".`);
    } catch (err) {
      setError(err.message);
    }
  };

  const copyText = async (text) => {
    await navigator.clipboard.writeText(text);
    pushToast('Copied to clipboard.');
  };

  const sdkSnippet = `// Express.js error-capture middleware
app.use(async (err, req, res, next) => {
  await fetch('http://localhost:5000/api/ingest', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.LOGLENS_API_KEY,
    },
    body: JSON.stringify({
      service: 'orders-api',
      environment: process.env.NODE_ENV || 'production',
      release: process.env.APP_VERSION || 'v2.4.1',
      severity: err.status >= 500 ? 'critical' : 'error',
      errorType: err.name || 'Error',
      message: err.message,
      stackTrace: err.stack,
      metadata: { path: req.originalUrl, method: req.method },
    }),
  }).catch(() => {});

  next(err);
});`;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Projects & API Keys</h1>
          <p className="page-subtitle">
            Manage isolated project workspaces and SHA-256 hashed ingestion keys.
          </p>
        </div>
      </div>

      {error ? (
        <div className="banner banner-error">
          <span>{error}</span>
        </div>
      ) : null}

      {revealedKey ? (
        <div className="key-reveal">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <strong style={{ color: 'var(--warning)' }}>
              Save this API key for "{revealedKey.projectName}" — it won't be shown again!
            </strong>
            <button className="btn btn-sm" onClick={() => setRevealedKey(null)}>
              Hide
            </button>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <code className="code-block" style={{ padding: '8px 12px', flex: 1 }}>
              {revealedKey.key}
            </code>
            <button className="btn btn-sm" onClick={() => copyText(revealedKey.key)}>
              <Copy size={13} /> Copy Key
            </button>
          </div>
        </div>
      ) : null}

      <div className="two-col-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="card-header">
              <div className="card-title">Your Projects ({projects.length})</div>
            </div>
            <div className="event-list">
              {projects.map((p) => (
                <div key={p._id} className="event-item">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                    <div>
                      <strong style={{ fontSize: 14 }}>{p.name}</strong>
                      <div className="issue-meta-row" style={{ marginTop: 4 }}>
                        <span className="tag">{p.platform}</span>
                        <span className="tag">{p.stats?.issues || 0} issues</span>
                        <span className="tag">{p.stats?.events || 0} events</span>
                        <span className="tag mono">
                          <KeyRound size={11} style={{ marginRight: 4 }} />
                          {p.apiKeyPrefix}
                        </span>
                      </div>
                      {p.description ? (
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6 }}>
                          {p.description}
                        </div>
                      ) : null}
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                        Last key used:{' '}
                        {p.apiKeyLastUsedAt ? formatRelativeTime(p.apiKeyLastUsedAt) : 'never'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                      <button className="btn btn-sm" onClick={() => handleRotate(p)}>
                        <RefreshCw size={12} /> Rotate Key
                      </button>
                      <button className="btn btn-danger btn-sm" onClick={() => handleDelete(p)}>
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Drop-in Express.js Integration Snippet</div>
                <div className="card-subtitle">
                  Only hashed API keys are stored in MongoDB — safe to rotate anytime.
                </div>
              </div>
              <button className="btn btn-sm" onClick={() => copyText(sdkSnippet)}>
                <Copy size={13} /> Copy
              </button>
            </div>
            <div className="code-block">{sdkSnippet}</div>
          </div>
        </div>

        <div className="card" style={{ alignSelf: 'start' }}>
          <div className="card-header">
            <div className="card-title">Create New Project</div>
          </div>
          <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="field">
              <label>Project Name</label>
              <input
                className="input"
                placeholder="e.g. Billing Service"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Platform</label>
              <select className="select" value={platform} onChange={(e) => setPlatform(e.target.value)}>
                <option value="node">Node.js / Express</option>
                <option value="react">React / Browser</option>
                <option value="python">Python / FastAPI</option>
                <option value="go">Go</option>
                <option value="java">Java / Spring</option>
                <option value="general">General</option>
              </select>
            </div>
            <div className="field">
              <label>Description</label>
              <textarea
                className="textarea"
                rows={3}
                placeholder="What services report into this project?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={creating}>
              <Plus size={14} /> {creating ? 'Creating...' : 'Create Project & Generate Key'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
