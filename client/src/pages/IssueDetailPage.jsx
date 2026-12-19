import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, MessageSquarePlus, Save, Trash2 } from 'lucide-react';
import { api, formatDateTime, formatRelativeTime } from '../api/client.js';
import { SeverityBadge, StatusBadge } from '../components/Badges.jsx';
import { ErrorState, LoadingState } from '../components/States.jsx';

export function IssueDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  const [status, setStatus] = useState('open');
  const [severity, setSeverity] = useState('error');
  const [assignee, setAssignee] = useState('');
  const [noteText, setNoteText] = useState('');

  const fetchDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getIssue(id);
      setDetail(res);
      setStatus(res.issue.status);
      setSeverity(res.issue.severity);
      setAssignee(res.issue.assignee || '');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const handleSaveTriage = async (e) => {
    e.preventDefault();
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const res = await api.updateIssue(id, { status, severity, assignee });
      setDetail((prev) => ({ ...prev, issue: res.issue }));
      setNotice('Issue triage updated.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const res = await api.updateIssue(id, { note: { text: noteText.trim() } });
      setDetail((prev) => ({ ...prev, issue: res.issue }));
      setNoteText('');
      setNotice('Note added.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this issue and all of its linked error events?')) return;
    try {
      await api.deleteIssue(id);
      navigate('/issues');
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) {
    return (
      <div className="card">
        <LoadingState label="Loading issue details..." />
      </div>
    );
  }

  if (error && !detail) {
    return (
      <div className="card">
        <ErrorState message={error} onRetry={fetchDetail} />
      </div>
    );
  }

  if (!detail) return null;
  const { issue, events } = detail;

  return (
    <div>
      <div style={{ marginBottom: 14 }}>
        <Link to="/issues" className="btn btn-sm">
          <ArrowLeft size={13} /> Back to Issues
        </Link>
      </div>

      <div className="page-header">
        <div style={{ minWidth: 0, flex: 1 }}>
          <h1 className="page-title" style={{ wordBreak: 'break-word' }}>
            {issue.title}
          </h1>
          <div className="issue-meta-row" style={{ marginTop: 10 }}>
            <SeverityBadge severity={issue.severity} />
            <StatusBadge status={issue.status} />
            <span className="tag">{issue.service}</span>
            {issue.introducedInRelease ? (
              <span className="tag">introduced: {issue.introducedInRelease}</span>
            ) : null}
            {issue.environments?.map((env) => (
              <span key={env} className="tag">
                {env}
              </span>
            ))}
            {issue.regressionCount > 0 ? (
              <span className="tag tag-regression">Regressed ×{issue.regressionCount}</span>
            ) : null}
            <span className="mono" style={{ fontSize: 12 }}>
              fingerprint: {issue.fingerprint}
            </span>
          </div>
        </div>
        <button className="btn btn-danger btn-sm" onClick={handleDelete}>
          <Trash2 size={14} /> Delete Issue
        </button>
      </div>

      {notice ? (
        <div className="banner banner-success">
          <span>{notice}</span>
          <button className="btn btn-sm" onClick={() => setNotice('')}>
            Dismiss
          </button>
        </div>
      ) : null}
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
                <div className="card-title">Normalized Grouping Signature</div>
                <div className="card-subtitle">
                  Dynamic tokens are normalized before SHA-256 hashing.
                </div>
              </div>
            </div>
            <div className="code-block">
              {issue.service} | {issue.errorType} | {issue.normalizedMessage}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">Sample Stack Trace</div>
            </div>
            <div className="code-block">
              {issue.sampleStackTrace || 'No stack trace attached to this issue.'}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Recent Occurrences ({events.length})</div>
                <div className="card-subtitle">Total grouped count: {issue.occurrenceCount}</div>
              </div>
            </div>
            <div className="event-list">
              {events.map((ev) => (
                <div key={ev._id} className="event-item">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                    <div className="issue-meta-row">
                      <SeverityBadge severity={ev.severity} />
                      <span className="tag">{ev.environment}</span>
                      {ev.release ? <span className="tag">{ev.release}</span> : null}
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {formatDateTime(ev.timestamp)} ({formatRelativeTime(ev.timestamp)})
                    </span>
                  </div>
                  <div className="mono" style={{ fontSize: 12 }}>
                    {ev.message}
                  </div>
                  {ev.metadata && Object.keys(ev.metadata).length > 0 ? (
                    <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      metadata: {JSON.stringify(ev.metadata)}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="card-header">
              <div className="card-title">Triage Controls</div>
            </div>
            <form onSubmit={handleSaveTriage} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="field">
                <label htmlFor="triage-status">Status</label>
                <select id="triage-status" className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="open">Open</option>
                  <option value="investigating">Investigating</option>
                  <option value="resolved">Resolved</option>
                  <option value="ignored">Ignored</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="triage-severity">Severity</label>
                <select id="triage-severity" className="select" value={severity} onChange={(e) => setSeverity(e.target.value)}>
                  <option value="critical">Critical</option>
                  <option value="error">Error</option>
                  <option value="warning">Warning</option>
                  <option value="info">Info</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="triage-assignee">Assignee</label>
                <input
                  id="triage-assignee"
                  className="input"
                  placeholder="e.g. backend-oncall"
                  value={assignee}
                  onChange={(e) => setAssignee(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <Save size={14} /> {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </form>

            <div
              style={{
                marginTop: 16,
                paddingTop: 14,
                borderTop: '1px solid var(--border)',
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 10,
                fontSize: 12,
              }}
            >
              <div>
                <div style={{ color: 'var(--text-muted)' }}>First seen</div>
                <div>{formatDateTime(issue.firstSeen)}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)' }}>Last seen</div>
                <div>{formatDateTime(issue.lastSeen)}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)' }}>Occurrences</div>
                <div className="mono">{issue.occurrenceCount}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)' }}>Regressions</div>
                <div className="mono">{issue.regressionCount}</div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">Investigation Notes ({issue.notes?.length || 0})</div>
            </div>
            <form onSubmit={handleAddNote} style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
              <textarea
                className="textarea"
                rows={3}
                placeholder="Root cause findings, mitigation steps, PR link..."
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
              />
              <button type="submit" className="btn" disabled={saving || !noteText.trim()}>
                <MessageSquarePlus size={14} /> Add Note
              </button>
            </form>
            {issue.notes?.length > 0 ? (
              <div className="note-list">
                {[...issue.notes].reverse().map((n) => (
                  <div key={n._id} className="note-item">
                    <div className="note-meta">
                      <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>{n.author}</span>
                      <span>{formatDateTime(n.createdAt)}</span>
                    </div>
                    <div>{n.text}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>No investigation notes yet.</p>
            )}
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">Audit Activity Log</div>
            </div>
            {issue.activityLog?.length > 0 ? (
              <div className="timeline">
                {[...issue.activityLog].reverse().map((entry) => (
                  <div key={entry._id} className="timeline-item">
                    <span className="timeline-dot" />
                    <div>
                      <div>
                        <strong style={{ color: 'var(--text-primary)' }}>{entry.actor}</strong>{' '}
                        {entry.action}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {formatDateTime(entry.createdAt)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>No audit entries yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
