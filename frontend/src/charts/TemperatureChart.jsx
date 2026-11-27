import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export function TemperatureChart({ hourly = [] }) {
  const data = hourly.slice(0, 24).map((item) => ({
    time: item.time?.slice(11, 16) || item.time,
    temp: item.temperature_c,
    feelsLike: item.feels_like_c,
  }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="tempGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.45} />
              <stop offset="95%" stopColor="#22d3ee" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="feelsGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
          <XAxis dataKey="time" stroke="#94a3b8" fontSize={11} tickLine={false} />
          <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} unit="°" />
          <Tooltip
            contentStyle={{
              backgroundColor: 'rgba(8, 18, 41, 0.94)',
              borderColor: 'rgba(34, 211, 238, 0.35)',
              borderRadius: '12px',
              color: '#f8fafc',
              fontSize: '12px',
            }}
          />
          <Area
            type="monotone"
            dataKey="temp"
            name="Temp (°C)"
            stroke="#22d3ee"
            strokeWidth={2.5}
            fill="url(#tempGrad)"
          />
          <Area
            type="monotone"
            dataKey="feelsLike"
            name="Feels Like (°C)"
            stroke="#60a5fa"
            strokeWidth={1.8}
            strokeDasharray="4 4"
            fill="url(#feelsGrad)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
