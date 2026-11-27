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
          <PolarGrid stroke="rgba(148,163,184,0.22)" />
          <PolarAngleAxis dataKey="subject" stroke="#cbd5e1" fontSize={12} />
          <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="#64748b" fontSize={10} />
          <Tooltip
            contentStyle={{
              backgroundColor: 'rgba(8, 18, 41, 0.95)',
              borderColor: 'rgba(34, 211, 238, 0.4)',
              borderRadius: '12px',
              color: '#f8fafc',
              fontSize: '12px',
            }}
          />
          <Radar
            name="Risk Score"
            dataKey="score"
            stroke="#22d3ee"
            fill="#0ea5e9"
            fillOpacity={0.38}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
