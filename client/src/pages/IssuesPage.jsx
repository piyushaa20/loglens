import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Download, Filter, RefreshCw, Search, Trash2 } from 'lucide-react';
import { api, formatRelativeTime } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { SeverityBadge, StatusBadge } from '../components/Badges.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/States.jsx';

export function IssuesPage() {
  const { activeProjectId, liveTick, pushToast } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState({
    items: [],
    services: [],
    releases: [],
    pagination: { page: 1, totalPages: 1, total: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const [selectedIds, setSelectedIds] = useState([]);
  const [busy, setBusy] = useState(false);

  const status = searchParams.get('status') || '';
  const severity = searchParams.get('severity') || '';
  const service = searchParams.get('service') || '';
  const environment = searchParams.get('environment') || '';
  const release = searchParams.get('release') || '';
  const sort = searchParams.get('sort') || 'lastSeen_desc';
  const search = searchParams.get('search') || '';
  const page = Number(searchParams.get('page') || 1);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };

  const fetchIssues = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.listIssues({
        projectId: activeProjectId,
        search,
        status,
        severity,
        service,
        environment,
        release,
        sort,
        page,
        limit: 12,
      });
      setData(res);
      setSelectedIds([]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [activeProjectId, search, status, severity, service, environment, release, sort, page]);

  useEffect(() => {
    fetchIssues();
  }, [fetchIssues, liveTick]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== search) {
        updateParam('search', searchInput.trim());
      }
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === data.items.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(data.items.map((i) => i._id));
    }
  };

  const handleBulkAction = async (action) => {
    if (selectedIds.length === 0) return;
    if (
      action === 'delete' &&
      !window.confirm(`Delete ${selectedIds.length} selected issues and all linked events?`)
    ) {
      return;
    }
    setBusy(true);
    try {
      const res = await api.bulkUpdateIssues(selectedIds, action);
      pushToast(`Bulk action "${action}" applied to ${res.affected} issue(s).`);
      await fetchIssues();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleQuickResolve = async (issue) => {
    const nextStatus = issue.status === 'resolved' ? 'open' : 'resolved';
    setBusy(true);
    try {
      await api.updateIssue(issue._id, { status: nextStatus });
      await fetchIssues();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async (format) => {
    try {
      await api.downloadExport(
        { projectId: activeProjectId, search, status, severity, service, environment, release, sort },
        format
      );
      pushToast(`Exported filtered issues as ${format.toUpperCase()}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const clearFilters = () => {
    setSearchInput('');
    setSearchParams({});
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Issues</h1>
          <p className="page-subtitle">
            Search, filter, bulk-triage, and export grouped error issues.
          </p>
        </div>
        <div className="header-actions">
          <button className="btn btn-sm" onClick={() => handleExport('csv')}>
            <Download size={13} /> CSV
          </button>
          <button className="btn btn-sm" onClick={() => handleExport('json')}>
            <Download size={13} /> JSON
          </button>
          <button className="btn" onClick={fetchIssues} disabled={loading}>
            <RefreshCw size={14} /> Refresh
          </button>
          <Link to="/ingest" className="btn btn-primary">
            Send Test Error
          </Link>
        </div>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search-box">
            <Search size={15} />
            <input
              type="text"
              className="input"
              placeholder="Search title, service, error type, or fingerprint..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          <select className="select" value={status} onChange={(e) => updateParam('status', e.target.value)}>
            <option value="">All statuses</option>
            <option value="open">Open</option>
            <option value="investigating">Investigating</option>
            <option value="resolved">Resolved</option>
            <option value="ignored">Ignored</option>
          </select>

          <select className="select" value={severity} onChange={(e) => updateParam('severity', e.target.value)}>
            <option value="">All severities</option>
            <option value="critical">Critical</option>
            <option value="error">Error</option>
            <option value="warning">Warning</option>
            <option value="info">Info</option>
          </select>

          <select className="select" value={service} onChange={(e) => updateParam('service', e.target.value)}>
            <option value="">All services</option>
            {data.services.map((svc) => (
              <option key={svc} value={svc}>
                {svc}
              </option>
            ))}
          </select>

          <select className="select" value={environment} onChange={(e) => updateParam('environment', e.target.value)}>
            <option value="">All envs</option>
            <option value="production">Production</option>
            <option value="staging">Staging</option>
            <option value="development">Development</option>
          </select>

          <select className="select" value={release} onChange={(e) => updateParam('release', e.target.value)}>
            <option value="">All releases</option>
            {data.releases.map((rel) => (
              <option key={rel} value={rel}>
                {rel}
              </option>
            ))}
          </select>

          <select className="select" value={sort} onChange={(e) => updateParam('sort', e.target.value)}>
            <option value="lastSeen_desc">Sort: Last seen</option>
            <option value="occurrences_desc">Sort: Most frequent</option>
            <option value="severity_desc">Sort: Highest severity</option>
            <option value="lastSeen_asc">Sort: Oldest seen</option>
          </select>
        </div>

        {selectedIds.length > 0 ? (
          <div className="bulk-bar">
            <span>
              <strong>{selectedIds.length}</strong> issue(s) selected
            </span>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button className="btn btn-sm" disabled={busy} onClick={() => handleBulkAction('investigating')}>
                Investigating
              </button>
              <button className="btn btn-sm" disabled={busy} onClick={() => handleBulkAction('resolved')}>
                Resolve
              </button>
              <button className="btn btn-sm" disabled={busy} onClick={() => handleBulkAction('ignored')}>
                Ignore
              </button>
              <button className="btn btn-sm" disabled={busy} onClick={() => handleBulkAction('open')}>
                Reopen
              </button>
              <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => handleBulkAction('delete')}>
                <Trash2 size={12} /> Delete
              </button>
            </div>
          </div>
        ) : null}

        {loading ? (
          <LoadingState label="Loading issues..." />
        ) : error ? (
          <ErrorState message={error} onRetry={fetchIssues} />
        ) : data.items.length === 0 ? (
          <EmptyState
            icon={Filter}
            title="No matching issues"
            description="No error issues match your current filters. Clear filters or ingest new events."
            action={
              <button className="btn btn-sm" onClick={clearFilters}>
                Clear Filters
              </button>
            }
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="issues-table">
                <thead>
                  <tr>
                    <th style={{ width: 34 }}>
                      <input
                        type="checkbox"
                        className="checkbox"
                        checked={data.items.length > 0 && selectedIds.length === data.items.length}
                        onChange={toggleSelectAll}
                      />
                    </th>
                    <th>Issue & Fingerprint</th>
                    <th>Severity</th>
                    <th>Status</th>
                    <th>Events</th>
                    <th>Last Seen</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((issue) => (
                    <tr key={issue._id}>
                      <td>
                        <input
                          type="checkbox"
                          className="checkbox"
                          checked={selectedIds.includes(issue._id)}
                          onChange={() => toggleSelect(issue._id)}
                        />
                      </td>
                      <td style={{ maxWidth: 440 }}>
                        <Link to={`/issues/${issue._id}`} className="issue-link">
                          {issue.title}
                        </Link>
                        <div className="issue-meta-row">
                          <span className="tag">{issue.service}</span>
                          {issue.introducedInRelease ? (
                            <span className="tag">{issue.introducedInRelease}</span>
                          ) : null}
                          {issue.environments?.map((env) => (
                            <span key={env} className="tag">
                              {env}
                            </span>
                          ))}
                          {issue.regressionCount > 0 ? (
                            <span className="tag tag-regression">
                              Regressed ×{issue.regressionCount}
                            </span>
                          ) : null}
                          <span className="mono">#{issue.fingerprint.slice(0, 8)}</span>
                        </div>
                      </td>
                      <td>
                        <SeverityBadge severity={issue.severity} />
                      </td>
                      <td>
                        <StatusBadge status={issue.status} />
                      </td>
                      <td className="mono" style={{ fontWeight: 600 }}>
                        {issue.occurrenceCount}
                      </td>
                      <td style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                        {formatRelativeTime(issue.lastSeen)}
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <button
                          className="btn btn-sm"
                          disabled={busy}
                          onClick={() => handleQuickResolve(issue)}
                        >
                          <CheckCircle2 size={13} />
                          {issue.status === 'resolved' ? 'Reopen' : 'Resolve'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pagination">
              <span>
                Showing {data.items.length} of {data.pagination.total} issues (page{' '}
                {data.pagination.page} of {data.pagination.totalPages})
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  className="btn btn-sm"
                  disabled={data.pagination.page <= 1}
                  onClick={() => updateParam('page', String(page - 1))}
                >
                  Previous
                </button>
                <button
                  className="btn btn-sm"
                  disabled={data.pagination.page >= data.pagination.totalPages}
                  onClick={() => updateParam('page', String(page + 1))}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
