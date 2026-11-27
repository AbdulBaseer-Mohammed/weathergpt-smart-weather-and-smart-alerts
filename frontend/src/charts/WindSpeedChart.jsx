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
              <stop offset="5%" stopColor="#75C8EA" stopOpacity={0.42} />
              <stop offset="95%" stopColor="#75C8EA" stopOpacity={0.04} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(113,130,123,0.18)" />
          <XAxis dataKey="time" stroke="#71827B" fontSize={11} tickLine={false} />
          <YAxis stroke="#71827B" fontSize={11} tickLine={false} unit=" km/h" />
          <Tooltip
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#D9EAE0',
              borderRadius: '14px',
              color: '#183A30',
              fontSize: '12px',
            }}
          />
          <Area
            type="monotone"
            dataKey="wind"
            name="Wind Speed (km/h)"
            stroke="#21865B"
            strokeWidth={2.2}
            fill="url(#windGrad)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
