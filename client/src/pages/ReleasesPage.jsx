import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GitBranch, RefreshCw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, formatDateTime } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/States.jsx';

export function ReleasesPage() {
  const { activeProjectId, liveTick } = useAuth();
  const [releases, setReleases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchReleases = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const stats = await api.getStats({ projectId: activeProjectId, days: 30 });
      setReleases(stats.releases || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [activeProjectId]);

  useEffect(() => {
    fetchReleases();
  }, [fetchReleases, liveTick]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Releases</h1>
          <p className="page-subtitle">
            Track which deployments correlate with error spikes and critical regressions.
          </p>
        </div>
        <button className="btn" onClick={fetchReleases} disabled={loading}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {loading ? (
        <div className="card">
          <LoadingState label="Analyzing releases..." />
        </div>
      ) : error ? (
        <div className="card">
          <ErrorState message={error} onRetry={fetchReleases} />
        </div>
      ) : releases.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={GitBranch}
            title="No release tags ingested yet"
            description='Include a "release" field (e.g. "v2.4.1") in POST /api/ingest payloads to correlate deployments with error trends.'
            action={
              <Link to="/ingest" className="btn btn-primary btn-sm">
                Open Ingest Lab
              </Link>
            }
          />
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Error Events per Release</div>
                <div className="card-subtitle">Compare stability across recent versions</div>
              </div>
            </div>
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={releases} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="#1f2a37" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="release" stroke="#64748b" fontSize={12} tickLine={false} />
                  <YAxis allowDecimals={false} stroke="#64748b" fontSize={12} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      background: '#11161d',
                      border: '1px solid #2d3b4e',
                      borderRadius: 8,
                      color: '#e6edf3',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="events" name="Total Events" fill="#38bdf8" radius={[5, 5, 0, 0]} />
                  <Bar
                    dataKey="criticalEvents"
                    name="Critical Events"
                    fill="#f43f5e"
                    radius={[5, 5, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">Release Breakdown</div>
            </div>
            <div className="table-wrap">
              <table className="issues-table">
                <thead>
                  <tr>
                    <th>Release</th>
                    <th>Unique Issues</th>
                    <th>Total Events</th>
                    <th>Critical Events</th>
                    <th>First Seen</th>
                    <th>Last Seen</th>
                    <th style={{ textAlign: 'right' }}>Explore</th>
                  </tr>
                </thead>
                <tbody>
                  {releases.map((rel) => (
                    <tr key={rel.release}>
                      <td>
                        <span className="tag" style={{ color: 'var(--accent)', fontSize: 12 }}>
                          {rel.release}
                        </span>
                      </td>
                      <td className="mono">{rel.issueCount}</td>
                      <td className="mono" style={{ fontWeight: 600 }}>
                        {rel.events}
                      </td>
                      <td
                        className="mono"
                        style={{ color: rel.criticalEvents > 0 ? 'var(--critical)' : 'var(--text-muted)' }}
                      >
                        {rel.criticalEvents}
                      </td>
                      <td style={{ color: 'var(--text-muted)' }}>{formatDateTime(rel.firstSeen)}</td>
                      <td style={{ color: 'var(--text-muted)' }}>{formatDateTime(rel.lastSeen)}</td>
                      <td style={{ textAlign: 'right' }}>
                        <Link
                          to={`/issues?release=${encodeURIComponent(rel.release)}`}
                          className="btn btn-sm"
                        >
                          View Issues →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
