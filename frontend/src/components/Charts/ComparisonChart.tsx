import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  CartesianGrid,
} from 'recharts';
import { ReviewerMetrics } from '../../types';

interface ComparisonChartProps {
  metrics: Record<string, ReviewerMetrics>;
}

export const ComparisonChart: React.FC<ComparisonChartProps> = ({ metrics }) => {
  const data = Object.values(metrics).map((m) => ({
    name: m.reviewer_name.replace(' Reviewer', ''),
    Confirmed: m.confirmed_count,
    'False Positives': m.false_positive_count,
    Duplicates: m.duplicate_count,
    Unverified: m.unverified_count,
    'Precision (%)': Math.round(m.precision * 100),
  }));

  if (data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-gray-500 font-mono text-sm">
        No reviewer metrics available yet.
      </div>
    );
  }

  return (
    <div className="h-72 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 16, right: 16, left: -12, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
          <XAxis dataKey="name" stroke="#6b7280" tick={{ fill: '#9ca3af', fontSize: 11 }} />
          <YAxis stroke="#6b7280" tick={{ fill: '#9ca3af', fontSize: 11 }} allowDecimals={false} />
          <Tooltip
            contentStyle={{
              backgroundColor: '#111827',
              borderColor: '#374151',
              borderRadius: '8px',
              color: '#f3f4f6',
              fontSize: '12px',
              fontFamily: 'monospace',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
          <Bar dataKey="Confirmed" fill="#10b981" radius={[4, 4, 0, 0]} />
          <Bar dataKey="False Positives" fill="#f43f5e" radius={[4, 4, 0, 0]} />
          <Bar dataKey="Duplicates" fill="#a855f7" radius={[4, 4, 0, 0]} />
          <Bar dataKey="Unverified" fill="#f59e0b" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
