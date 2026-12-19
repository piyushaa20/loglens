import { AlertCircle } from 'lucide-react';

export function LoadingState({ label = 'Loading data...' }) {
  return (
    <div className="state-box">
      <div className="spinner" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="state-box">
      <AlertCircle size={28} color="#f43f5e" />
      <div className="state-title">Something went wrong</div>
      <p style={{ maxWidth: 420 }}>{message}</p>
      {onRetry ? (
        <button className="btn btn-sm" onClick={onRetry}>
          Try Again
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="state-box">
      {Icon ? <Icon size={28} color="#64748b" /> : null}
      <div className="state-title">{title}</div>
      <p style={{ maxWidth: 440 }}>{description}</p>
      {action ? <div style={{ marginTop: 6 }}>{action}</div> : null}
    </div>
  );
}
