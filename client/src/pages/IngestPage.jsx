import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Fingerprint, Send, Sparkles } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export function IngestPage() {
  const { projects, activeProjectId, refreshProjects, pushToast } = useAuth();
  const [projectId, setProjectId] = useState('');
  const [service, setService] = useState('payment-worker');
  const [environment, setEnvironment] = useState('production');
  const [severity, setSeverity] = useState('critical');
  const [release, setRelease] = useState('v2.4.1');
  const [errorType, setErrorType] = useState('ConnectionTimeoutError');
  const [message, setMessage] = useState(
    'Timeout connecting to postgres host 10.0.44.18:5432 after 5000ms'
  );
  const [stackTrace, setStackTrace] = useState(
    'ConnectionTimeoutError: Timeout connecting to postgres\n    at Pool.connect (/app/src/db/pool.js:48:17)'
  );
  const [metadataText, setMetadataText] = useState('{"region": "ap-south-1", "retry": 2}');

  const [submitting, setSubmitting] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  // Fingerprint preview comparator state
  const [msgA, setMsgA] = useState('Timeout connecting to postgres host 10.0.14.22:5432 after 5000ms');
  const [msgB, setMsgB] = useState('Timeout connecting to postgres host 10.0.99.8:5432 after 3000ms');
  const [fpResult, setFpResult] = useState(null);

  useEffect(() => {
    if (!projectId && (activeProjectId || projects[0]?._id)) {
      setProjectId(activeProjectId || projects[0]._id);
    }
  }, [activeProjectId, projects, projectId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!projectId) return;
    setSubmitting(true);
    setError('');
    setResult(null);

    let metadata = {};
    if (metadataText.trim()) {
      try {
        metadata = JSON.parse(metadataText);
      } catch {
        setError('Metadata must be valid JSON.');
        setSubmitting(false);
        return;
      }
    }

    try {
      const res = await api.simulateIngest({
        projectId,
        service,
        environment,
        severity,
        release,
        errorType,
        message,
        stackTrace,
        metadata,
      });
      setResult(res);
      await refreshProjects();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSeed = async () => {
    if (!projectId) return;
    setSeeding(true);
    setError('');
    setResult(null);
    try {
      const res = await api.loadSampleData(projectId);
      setResult({ seeded: true, ...res });
      await refreshProjects();
    } catch (err) {
      setError(err.message);
    } finally {
      setSeeding(false);
    }
  };

  const handleCompare = async (e) => {
    e.preventDefault();
    try {
      const res = await api.previewFingerprint({
        service,
        errorType,
        messageA: msgA,
        messageB: msgB,
      });
      setFpResult(res);
    } catch (err) {
      setError(err.message);
    }
  };

  const curlSnippet = `curl -X POST http://localhost:5000/api/ingest \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: <YOUR_PROJECT_API_KEY>" \\
  -d '${JSON.stringify({ service, environment, severity, release, errorType, message })}'`;

  const copyCurl = async () => {
    await navigator.clipboard.writeText(curlSnippet);
    pushToast('Copied cURL snippet.');
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Ingest Lab</h1>
          <p className="page-subtitle">
            Simulate error ingestion, watch live SSE alerts fire, and test SHA-256 fingerprint
            grouping side-by-side.
          </p>
        </div>
        <button className="btn" onClick={handleSeed} disabled={seeding || !projectId}>
          <Sparkles size={14} /> {seeding ? 'Seeding...' : 'Load 17 Sample Events'}
        </button>
      </div>

      <div className="two-col-grid">
        <div className="card">
          <div className="card-header">
            <div className="card-title">Send Error Event</div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                const oct = Math.floor(Math.random() * 220) + 10;
                setMessage(`Timeout connecting to postgres host 10.0.${oct}.12:5432 after 5000ms`);
              }}
            >
              Randomize IP
            </button>
          </div>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="form-grid">
              <div className="field">
                <label>Target Project</label>
                <select className="select" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                  {projects.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Release Tag</label>
                <input className="input" value={release} onChange={(e) => setRelease(e.target.value)} />
              </div>
              <div className="field">
                <label>Service</label>
                <input className="input" value={service} onChange={(e) => setService(e.target.value)} required />
              </div>
              <div className="field">
                <label>Error Type</label>
                <input className="input" value={errorType} onChange={(e) => setErrorType(e.target.value)} required />
              </div>
              <div className="field">
                <label>Environment</label>
                <select className="select" value={environment} onChange={(e) => setEnvironment(e.target.value)}>
                  <option value="production">production</option>
                  <option value="staging">staging</option>
                  <option value="development">development</option>
                </select>
              </div>
              <div className="field">
                <label>Severity</label>
                <select className="select" value={severity} onChange={(e) => setSeverity(e.target.value)}>
                  <option value="critical">critical</option>
                  <option value="error">error</option>
                  <option value="warning">warning</option>
                  <option value="info">info</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label>Message</label>
              <input className="input" value={message} onChange={(e) => setMessage(e.target.value)} required />
            </div>
            <div className="field">
              <label>Stack Trace</label>
              <textarea className="textarea" rows={3} value={stackTrace} onChange={(e) => setStackTrace(e.target.value)} />
            </div>
            <div className="field">
              <label>Metadata JSON</label>
              <textarea className="textarea" rows={2} value={metadataText} onChange={(e) => setMetadataText(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary" disabled={submitting || !projectId}>
              <Send size={14} /> {submitting ? 'Sending...' : 'Ingest Event'}
            </button>
          </form>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="card-header">
              <div className="card-title">API Response</div>
            </div>
            {error ? (
              <div className="banner banner-error" style={{ marginBottom: 0 }}>
                <span>{error}</span>
              </div>
            ) : result ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="banner banner-success" style={{ marginBottom: 0 }}>
                  {result.seeded ? (
                    <span>
                      Loaded {result.ingested} sample events ({result.summary.created} created,{' '}
                      {result.summary.grouped} grouped, {result.summary.alertsTriggered} alerts fired).
                    </span>
                  ) : (
                    <span>
                      <strong>{result.action}</strong> — count: {result.occurrenceCount} · alerts
                      fired: {result.alertsTriggered}
                      {result.reopened ? ' · Automatically reopened!' : ''}
                    </span>
                  )}
                </div>
                {!result.seeded ? (
                  <Link to={`/issues/${result.issueId}`} className="btn btn-sm">
                    Open Grouped Issue →
                  </Link>
                ) : null}
                <div className="code-block">
                  {JSON.stringify(
                    result.seeded
                      ? result
                      : {
                          action: result.action,
                          reopened: result.reopened,
                          alertsTriggered: result.alertsTriggered,
                          fingerprint: result.fingerprint,
                          occurrenceCount: result.occurrenceCount,
                          normalizedMessage: result.issue?.normalizedMessage,
                        },
                    null,
                    2
                  )}
                </div>
              </div>
            ) : (
              <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                Submit an event to inspect grouping, regression detection, and alert triggers.
              </p>
            )}
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Fingerprint size={15} color="#38bdf8" /> Fingerprint Comparator
              </div>
            </div>
            <form onSubmit={handleCompare} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="field">
                <label>Message A</label>
                <input className="input mono" value={msgA} onChange={(e) => setMsgA(e.target.value)} />
              </div>
              <div className="field">
                <label>Message B</label>
                <input className="input mono" value={msgB} onChange={(e) => setMsgB(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-sm">
                Compare Fingerprints
              </button>
            </form>
            {fpResult ? (
              <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className={`banner ${fpResult.willGroup ? 'banner-success' : 'banner-error'}`} style={{ marginBottom: 0 }}>
                  {fpResult.willGroup
                    ? 'MATCH — These two messages group into the SAME issue!'
                    : 'DISTINCT — These produce different fingerprints.'}
                </div>
                <div className="code-block">
                  A ({fpResult.a.fingerprint.slice(0, 12)}): {fpResult.a.normalizedMessage}
                  {'\n'}
                  B ({fpResult.b.fingerprint.slice(0, 12)}): {fpResult.b.normalizedMessage}
                </div>
              </div>
            ) : null}
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">External SDK cURL</div>
              <button type="button" className="btn btn-sm" onClick={copyCurl}>
                <Copy size={13} /> Copy
              </button>
            </div>
            <div className="code-block">{curlSnippet}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
