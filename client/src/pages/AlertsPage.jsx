import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { api, formatDateTime } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { SeverityBadge } from '../components/Badges.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/States.jsx';

export function AlertsPage() {
  const { projects, activeProjectId, liveTick, refreshProjects, pushToast } = useAuth();
  const [rules, setRules] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [name, setName] = useState('');
  const [projectId, setProjectId] = useState('');
  const [triggerType, setTriggerType] = useState('threshold');
  const [severityFilter, setSeverityFilter] = useState(['critical', 'error']);
  const [thresholdCount, setThresholdCount] = useState(5);
  const [windowMinutes, setWindowMinutes] = useState(15);
  const [cooldownMinutes, setCooldownMinutes] = useState(30);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!projectId && (activeProjectId || projects[0]?._id)) {
      setProjectId(activeProjectId || projects[0]._id);
    }
  }, [activeProjectId, projects, projectId]);

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [rulesRes, eventsRes] = await Promise.all([
        api.listAlertRules(activeProjectId),
        api.listAlertEvents({ projectId: activeProjectId }),
      ]);
      setRules(rulesRes.items);
      setEvents(eventsRes.items);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [activeProjectId]);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts, liveTick]);

  const toggleSeverity = (sev) => {
    setSeverityFilter((prev) =>
      prev.includes(sev) ? prev.filter((s) => s !== sev) : [...prev, sev]
    );
  };

  const handleCreateRule = async (e) => {
    e.preventDefault();
    if (!projectId) return;
    setCreating(true);
    setError('');
    try {
      await api.createAlertRule({
        projectId,
        name,
        triggerType,
        severityFilter: severityFilter.length > 0 ? severityFilter : ['critical'],
        thresholdCount: Number(thresholdCount),
        windowMinutes: Number(windowMinutes),
        cooldownMinutes: Number(cooldownMinutes),
        webhookUrl,
      });
      setName('');
      setWebhookUrl('');
      pushToast('Alert rule created.');
      await fetchAlerts();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleToggleRule = async (rule) => {
    try {
      await api.updateAlertRule(rule._id, { enabled: !rule.enabled });
      await fetchAlerts();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteRule = async (id) => {
    if (!window.confirm('Delete this alert rule and its alert history?')) return;
    try {
      await api.deleteAlertRule(id);
      await Promise.all([fetchAlerts(), refreshProjects()]);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAlertStatus = async (id, status) => {
    try {
      await api.updateAlertEvent(id, status);
      await Promise.all([fetchAlerts(), refreshProjects()]);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Alerts & Rules</h1>
          <p className="page-subtitle">
            Automated alert evaluation with cooldown deduplication and optional HTTP webhooks.
          </p>
        </div>
        <button className="btn" onClick={fetchAlerts} disabled={loading}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {error ? (
        <div className="banner banner-error">
          <span>{error}</span>
        </div>
      ) : null}

      <div className="two-col-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Triggered Alert Events ({events.length})</div>
                <div className="card-subtitle">Real-time history of fired alerts</div>
              </div>
            </div>
            {loading ? (
              <LoadingState />
            ) : events.length === 0 ? (
              <EmptyState
                icon={Bell}
                title="No alerts fired yet"
                description="When an incoming error matches an enabled rule, the alert appears here and streams live."
              />
            ) : (
              <div className="event-list">
                {events.map((ev) => (
                  <div key={ev._id} className="event-item">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div className="issue-meta-row">
                        <SeverityBadge severity={ev.severity} />
                        <span className="tag">{ev.triggerType}</span>
                        <span
                          className={`status-pill status-${
                            ev.status === 'firing'
                              ? 'open'
                              : ev.status === 'resolved'
                              ? 'resolved'
                              : 'investigating'
                          }`}
                        >
                          <span className="status-dot" />
                          {ev.status}
                        </span>
                      </div>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {formatDateTime(ev.triggeredAt)}
                      </span>
                    </div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{ev.ruleName}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{ev.message}</div>
                    <div style={{ display: 'flex', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                      <Link to={`/issues/${ev.issueId}`} className="btn btn-sm">
                        View Issue
                      </Link>
                      {ev.status === 'firing' ? (
                        <button
                          className="btn btn-sm"
                          onClick={() => handleAlertStatus(ev._id, 'acknowledged')}
                        >
                          <Check size={12} /> Acknowledge
                        </button>
                      ) : null}
                      {ev.status !== 'resolved' ? (
                        <button
                          className="btn btn-sm"
                          onClick={() => handleAlertStatus(ev._id, 'resolved')}
                        >
                          Resolve
                        </button>
                      ) : null}
                      {ev.webhookStatus !== 'none' ? (
                        <span className="tag">webhook: {ev.webhookStatus}</span>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">Configured Alert Rules ({rules.length})</div>
            </div>
            {loading ? (
              <LoadingState />
            ) : rules.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No alert rules configured yet.</p>
            ) : (
              <div className="event-list">
                {rules.map((rule) => (
                  <div key={rule._id} className="event-item">
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                      <div>
                        <strong style={{ fontSize: 13 }}>{rule.name}</strong>
                        <div className="issue-meta-row" style={{ marginTop: 4 }}>
                          <span className="tag">{rule.triggerType}</span>
                          {rule.triggerType === 'threshold' ? (
                            <span className="tag">
                              ≥{rule.thresholdCount} in {rule.windowMinutes}m
                            </span>
                          ) : null}
                          <span className="tag">cooldown {rule.cooldownMinutes}m</span>
                          {rule.severityFilter?.map((s) => (
                            <SeverityBadge key={s} severity={s} />
                          ))}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-sm" onClick={() => handleToggleRule(rule)}>
                          {rule.enabled ? 'Disable' : 'Enable'}
                        </button>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDeleteRule(rule._id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card" style={{ alignSelf: 'start' }}>
          <div className="card-header">
            <div className="card-title">Create Alert Rule</div>
          </div>
          <form onSubmit={handleCreateRule} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="field">
              <label>Project</label>
              <select
                className="select"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                required
              >
                {projects.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Rule Name</label>
              <input
                className="input"
                placeholder="e.g. Payment Spike Alert"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Trigger Condition</label>
              <select
                className="select"
                value={triggerType}
                onChange={(e) => setTriggerType(e.target.value)}
              >
                <option value="new_issue">New issue created</option>
                <option value="regression">Resolved issue regresses</option>
                <option value="threshold">Frequency threshold exceeded</option>
              </select>
            </div>
            {triggerType === 'threshold' ? (
              <div className="form-grid">
                <div className="field">
                  <label>Min Events</label>
                  <input
                    type="number"
                    min="1"
                    className="input"
                    value={thresholdCount}
                    onChange={(e) => setThresholdCount(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Window (minutes)</label>
                  <input
                    type="number"
                    min="1"
                    className="input"
                    value={windowMinutes}
                    onChange={(e) => setWindowMinutes(e.target.value)}
                  />
                </div>
              </div>
            ) : null}
            <div className="field">
              <label>Severity Filter</label>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {['critical', 'error', 'warning', 'info'].map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    className={`btn btn-sm${severityFilter.includes(sev) ? ' btn-primary' : ''}`}
                    onClick={() => toggleSeverity(sev)}
                  >
                    {sev}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <label>Cooldown (minutes)</label>
              <input
                type="number"
                min="1"
                className="input"
                value={cooldownMinutes}
                onChange={(e) => setCooldownMinutes(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Webhook URL (optional)</label>
              <input
                className="input"
                placeholder="https://hooks.example.com/alerts"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={creating || !projectId}>
              <Plus size={14} /> {creating ? 'Creating...' : 'Create Rule'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
