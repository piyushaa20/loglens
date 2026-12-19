export function StatCard({ label, value, hint, icon: Icon, valueColor }) {
  return (
    <div className="kpi-card">
      <div className="kpi-top">
        <span>{label}</span>
        {Icon ? <Icon size={16} /> : null}
      </div>
      <div className="kpi-value" style={valueColor ? { color: valueColor } : undefined}>
        {value}
      </div>
      {hint ? <div className="kpi-hint">{hint}</div> : null}
    </div>
  );
}
