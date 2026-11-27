import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export function RainProbabilityChart({ hourly = [] }) {
  const data = hourly.slice(0, 24).map((item) => ({
    time: item.time?.slice(11, 16) || item.time,
    probability: item.rain_probability ?? 0,
    mm: item.precipitation_mm ?? 0,
  }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
          <XAxis dataKey="time" stroke="#94a3b8" fontSize={11} tickLine={false} />
          <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} domain={[0, 100]} unit="%" />
          <Tooltip
            contentStyle={{
              backgroundColor: 'rgba(8, 18, 41, 0.94)',
              borderColor: 'rgba(59, 130, 246, 0.35)',
              borderRadius: '12px',
              color: '#f8fafc',
              fontSize: '12px',
            }}
          />
          <Bar
            dataKey="probability"
            name="Rain Probability (%)"
            fill="#3b82f6"
            radius={[6, 6, 0, 0]}
            barSize={14}
          />
          <Line
            type="monotone"
            dataKey="mm"
            name="Rainfall (mm)"
            stroke="#22d3ee"
            strokeWidth={2}
            dot={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
