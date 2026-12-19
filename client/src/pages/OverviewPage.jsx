import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertOctagon,
  ArrowRight,
  Bell,
  DatabaseZap,
  Flame,
  Layers,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { api, formatRelativeTime } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { StatCard } from '../components/StatCard.jsx';
import { SeverityBadge, StatusBadge } from '../components/Badges.jsx';
import { SeverityChart, TrendChart } from '../components/Charts.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/States.jsx';

export function OverviewPage() {
  const { activeProjectId, projects, liveTick, refreshProjects } = useAuth();
  const [days, setDays] = useState(7);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [seeding, setSeeding] = useState(false);
  const [notice, setNotice] = useState('');

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getStats({ projectId: activeProjectId, days });
      setStats(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [activeProjectId, days]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats, liveTick]);

  const handleLoadSamples = async () => {
    setSeeding(true);
    setNotice('');
    setError('');
    try {
      const targetProjectId = activeProjectId || projects[0]?._id;
      const res = await api.loadSampleData(targetProjectId);
      setNotice(
        `Ingested ${res.ingested} sample events (${res.summary.created} new issues, ${res.summary.grouped} grouped duplicates, ${res.summary.alertsTriggered} alerts fired).`
      );
      await Promise.all([fetchStats(), refreshProjects()]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Overview</h1>
          <p className="page-subtitle">
            Live error grouping, noise reduction, alert status, and release health metrics.
          </p>
        </div>
        <div className="header-actions">
          <div className="tabs-inline">
            {[7, 14, 30].map((d) => (
              <button
                key={d}
                type="button"
                className={`tab-btn${days === d ? ' active' : ''}`}
                onClick={() => setDays(d)}
              >
                {d}d
              </button>
            ))}
          </div>
          <button className="btn" onClick={fetchStats} disabled={loading}>
            <RefreshCw size={14} />
            Refresh
          </button>
          <button className="btn btn-primary" onClick={handleLoadSamples} disabled={seeding}>
            <Sparkles size={14} />
            {seeding ? 'Loading...' : 'Load Sample Errors'}
          </button>
        </div>
      </div>

      {notice ? (
        <div className="banner banner-success">
          <span>{notice}</span>
          <button className="btn btn-sm" onClick={() => setNotice('')}>
            Dismiss
          </button>
        </div>
      ) : null}

      {loading && !stats ? (
        <div className="card">
          <LoadingState label="Loading dashboard metrics..." />
        </div>
      ) : error && !stats ? (
        <div className="card">
          <ErrorState message={error} onRetry={fetchStats} />
        </div>
      ) : stats && stats.totals.totalIssues === 0 ? (
        <div className="card">
          <EmptyState
            icon={DatabaseZap}
            title="No errors ingested for this scope"
            description="Load realistic multi-service sample errors or send a JSON payload via the Ingest Lab / project API key to see live grouping."
            action={
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="btn btn-primary" onClick={handleLoadSamples} disabled={seeding}>
                  <Sparkles size={14} />
                  {seeding ? 'Loading...' : 'Load Sample Errors'}
                </button>
                <Link to="/ingest" className="btn">
                  Open Ingest Lab
                </Link>
              </div>
            }
          />
        </div>
      ) : stats ? (
        <>
          <div className="kpi-grid">
            <StatCard
              label="Open Issues"
              value={stats.totals.openIssues}
              hint={`${stats.totals.investigatingIssues} investigating · ${stats.totals.resolvedIssues} resolved`}
              icon={AlertOctagon}
              valueColor="#fda4af"
            />
            <StatCard
              label="Critical / Alerts"
              value={`${stats.totals.criticalIssues}`}
              hint={
                <Link to="/alerts" style={{ color: stats.totals.firingAlerts > 0 ? '#f43f5e' : undefined }}>
                  <Bell size={11} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                  {stats.totals.firingAlerts} firing alerts
                </Link>
              }
              icon={Flame}
              valueColor="#f43f5e"
            />
            <StatCard
              label="Total Events"
              value={stats.totals.totalEvents}
              hint={`Across ${stats.totals.totalIssues} unique issues`}
              icon={Layers}
            />
            <StatCard
              label="Noise Reduction"
              value={`${stats.totals.noiseReductionPct}%`}
              hint="Duplicates collapsed by fingerprinting"
              icon={Sparkles}
              valueColor="#10b981"
            />
          </div>

          <div className="charts-grid">
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">Error Events (Last {days} Days)</div>
                  <div className="card-subtitle">Total ingested events per day (UTC)</div>
                </div>
              </div>
              <TrendChart data={stats.trend} />
            </div>

            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">Issues by Severity</div>
                  <div className="card-subtitle">Grouped issue distribution</div>
                </div>
              </div>
              <SeverityChart bySeverity={stats.bySeverity} />
            </div>
          </div>

          <div className="two-col-grid">
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">Active Recent Issues</div>
                  <div className="card-subtitle">Open and investigating issues seen last</div>
                </div>
                <Link to="/issues" className="btn btn-sm">
                  View all <ArrowRight size={13} />
                </Link>
              </div>
              {stats.recentIssues.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', padding: '12px 0' }}>
                  All issues in this scope are resolved or ignored.
                </p>
              ) : (
                <div className="table-wrap">
                  <table className="issues-table">
                    <thead>
                      <tr>
                        <th>Issue</th>
                        <th>Severity</th>
                        <th>Events</th>
                        <th>Last Seen</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.recentIssues.map((issue) => (
                        <tr key={issue._id}>
                          <td>
                            <Link to={`/issues/${issue._id}`} className="issue-link">
                              {issue.title}
                            </Link>
                            <div className="issue-meta-row">
                              <span className="tag">{issue.service}</span>
                              {issue.introducedInRelease ? (
                                <span className="tag">{issue.introducedInRelease}</span>
                              ) : null}
                              <StatusBadge status={issue.status} />
                            </div>
                          </td>
                          <td>
                            <SeverityBadge severity={issue.severity} />
                          </td>
                          <td className="mono">{issue.occurrenceCount}</td>
                          <td style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                            {formatRelativeTime(issue.lastSeen)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="card">
                <div className="card-header">
                  <div>
                    <div className="card-title">Top Affected Services</div>
                    <div className="card-subtitle">Ranked by total event volume</div>
                  </div>
                </div>
                <div className="service-list">
                  {stats.topServices.map((svc) => {
                    const maxEvents = stats.topServices[0]?.events || 1;
                    const pct = Math.max(6, Math.round((svc.events / maxEvents) * 100));
                    return (
                      <div key={svc.service} className="service-row">
                        <div className="service-row-top">
                          <Link
                            to={`/issues?service=${encodeURIComponent(svc.service)}`}
                            className="mono"
                            style={{ color: 'var(--text-primary)', fontWeight: 500 }}
                          >
                            {svc.service}
                          </Link>
                          <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                            {svc.events} events · {svc.issues} issues
                          </span>
                        </div>
                        <div className="progress-track">
                          <div className="progress-fill" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <div className="card-title">Events by Environment</div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                  {['production', 'staging', 'development'].map((env) => (
                    <Link
                      key={env}
                      to={`/issues?environment=${env}`}
                      style={{
                        background: 'var(--bg)',
                        border: '1px solid var(--border)',
                        borderRadius: 6,
                        padding: '10px 12px',
                      }}
                    >
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'capitalize' }}>
                        {env}
                      </div>
                      <div className="mono" style={{ fontSize: 20, fontWeight: 700, marginTop: 2 }}>
                        {stats.byEnvironment?.[env] || 0}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
