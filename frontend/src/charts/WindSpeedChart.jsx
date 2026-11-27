import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export function WindSpeedChart({ hourly = [] }) {
  const data = hourly.slice(0, 24).map((item) => ({
    time: item.time?.slice(11, 16) || item.time,
    wind: item.wind_speed_kmh ?? 0,
  }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="windGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.4} />
              <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
          <XAxis dataKey="time" stroke="#94a3b8" fontSize={11} tickLine={false} />
          <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} unit=" km/h" />
          <Tooltip
            contentStyle={{
              backgroundColor: 'rgba(8, 18, 41, 0.94)',
              borderColor: 'rgba(56, 189, 248, 0.35)',
              borderRadius: '12px',
              color: '#f8fafc',
              fontSize: '12px',
            }}
          />
          <Area
            type="monotone"
            dataKey="wind"
            name="Wind Speed (km/h)"
            stroke="#38bdf8"
            strokeWidth={2.2}
            fill="url(#windGrad)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
