import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

function shortDate(dateStr) {
  const parts = String(dateStr).split('-');
  return parts.length === 3 ? `${parts[1]}/${parts[2]}` : dateStr;
}

export function TrendChart({ data }) {
  return (
    <div style={{ width: '100%', height: 240 }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="eventsGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#1f2a37" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={shortDate}
            stroke="#64748b"
            fontSize={11}
            tickLine={false}
          />
          <YAxis allowDecimals={false} stroke="#64748b" fontSize={11} tickLine={false} />
          <Tooltip
            contentStyle={{
              background: '#11161d',
              border: '1px solid #2d3b4e',
              borderRadius: 8,
              color: '#e6edf3',
              fontSize: 12,
            }}
          />
          <Area
            type="monotone"
            dataKey="total"
            name="Error Events"
            stroke="#38bdf8"
            strokeWidth={2}
            fill="url(#eventsGrad)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

const SEVERITY_COLORS = {
  critical: '#f43f5e',
  error: '#f97316',
  warning: '#eab308',
  info: '#38bdf8',
};

export function SeverityChart({ bySeverity }) {
  const chartData = ['critical', 'error', 'warning', 'info'].map((key) => ({
    name: key.charAt(0).toUpperCase() + key.slice(1),
    key,
    count: bySeverity?.[key] || 0,
  }));

  return (
    <div style={{ width: '100%', height: 240 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="#1f2a37" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} />
          <YAxis allowDecimals={false} stroke="#64748b" fontSize={11} tickLine={false} />
          <Tooltip
            cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
            contentStyle={{
              background: '#11161d',
              border: '1px solid #2d3b4e',
              borderRadius: 8,
              color: '#e6edf3',
              fontSize: 12,
            }}
          />
          <Bar dataKey="count" name="Issues" radius={[5, 5, 0, 0]}>
            {chartData.map((entry) => (
              <Cell key={entry.key} fill={SEVERITY_COLORS[entry.key]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
