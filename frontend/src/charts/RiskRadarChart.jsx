import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

export function RiskRadarChart({ risks = [] }) {
  const data = risks.map((r) => ({
    subject: r.risk_type.replace(' Risk', ''),
    score: r.score,
    fullMark: 100,
  }));

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="74%" data={data}>
          <PolarGrid stroke="rgba(113,130,123,0.25)" />
          <PolarAngleAxis dataKey="subject" stroke="#183A30" fontSize={12} />
          <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="#71827B" fontSize={10} />
          <Tooltip
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#D9EAE0',
              borderRadius: '14px',
              color: '#183A30',
              fontSize: '12px',
            }}
          />
          <Radar
            name="Risk Score"
            dataKey="score"
            stroke="#21865B"
            fill="#75C8EA"
            fillOpacity={0.45}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
