export function SeverityBadge({ severity }) {
  const safe = ['critical', 'error', 'warning', 'info'].includes(severity)
    ? severity
    : 'error';
  return <span className={`badge badge-${safe}`}>{safe}</span>;
}

export function StatusBadge({ status }) {
  const safe = ['open', 'investigating', 'resolved', 'ignored'].includes(status)
    ? status
    : 'open';
  return (
    <span className={`status-pill status-${safe}`}>
      <span className="status-dot" />
      {safe}
    </span>
  );
}
