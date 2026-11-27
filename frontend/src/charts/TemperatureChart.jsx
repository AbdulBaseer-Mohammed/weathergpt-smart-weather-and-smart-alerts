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
              <stop offset="5%" stopColor="#21865B" stopOpacity={0.32} />
              <stop offset="95%" stopColor="#21865B" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="feelsGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#75C8EA" stopOpacity={0.28} />
              <stop offset="95%" stopColor="#75C8EA" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(113,130,123,0.18)" />
          <XAxis dataKey="time" stroke="#71827B" fontSize={11} tickLine={false} />
          <YAxis stroke="#71827B" fontSize={11} tickLine={false} unit="°" />
          <Tooltip
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#D9EAE0',
              borderRadius: '14px',
              color: '#183A30',
              fontSize: '12px',
              boxShadow: '0 8px 24px rgba(24,58,48,0.1)',
            }}
          />
          <Area
            type="monotone"
            dataKey="temp"
            name="Temp (°C)"
            stroke="#21865B"
            strokeWidth={2.5}
            fill="url(#tempGrad)"
          />
          <Area
            type="monotone"
            dataKey="feelsLike"
            name="Feels Like (°C)"
            stroke="#75C8EA"
            strokeWidth={2}
            strokeDasharray="4 4"
            fill="url(#feelsGrad)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
