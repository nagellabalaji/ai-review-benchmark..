import React from 'react';
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ResponsiveContainer,
  Legend,
  Tooltip,
} from 'recharts';
import { ReviewerMetrics } from '../../types';

interface MetricRadarProps {
  metrics: Record<string, ReviewerMetrics>;
}

export const MetricRadar: React.FC<MetricRadarProps> = ({ metrics }) => {
  const reviewerList = Object.values(metrics);
  if (reviewerList.length === 0) {
    return (
      <div className="h-72 flex items-center justify-center text-gray-500 font-mono text-xs">
        No reviewer metrics available yet.
      </div>
    );
  }

  const hasGroundTruth = reviewerList.some(
    (rev) => rev.recall !== undefined && rev.recall !== null
  );

  // Only include Recall when ground truth exists; never fabricate a placeholder recall score
  const categories = [
    { key: 'precision', label: 'Precision' },
    ...(hasGroundTruth ? [{ key: 'recall', label: 'Recall' }] : []),
    { key: 'speed', label: 'Speed' },
    { key: 'low_fp', label: 'Low FP Rate' },
    { key: 'specificity', label: 'Confirmed' },
  ];

  const maxConfirmed = Math.max(1, ...reviewerList.map((r) => r.confirmed_count));

  const radarData = categories.map((cat) => {
    const item: Record<string, any> = { subject: cat.label };
    reviewerList.forEach((rev) => {
      let val = 0;
      if (cat.key === 'precision') {
        val = Math.round(rev.precision * 100);
      } else if (cat.key === 'recall') {
        val = rev.recall !== undefined && rev.recall !== null ? Math.round(rev.recall * 100) : 0;
      } else if (cat.key === 'speed') {
        const time = rev.execution_time_seconds || 0.01;
        val = Math.min(100, Math.max(10, Math.round(100 - time * 20)));
      } else if (cat.key === 'low_fp') {
        const total = rev.total_findings;
        if (total === 0) {
          val = 100;
        } else {
          const fpRate = rev.false_positive_count / total;
          val = Math.round((1 - fpRate) * 100);
        }
      } else if (cat.key === 'specificity') {
        val = Math.round((rev.confirmed_count / maxConfirmed) * 100);
      }
      item[rev.reviewer_name.replace(' Reviewer', '')] = val;
    });
    return item;
  });

  const colors = ['#ef4444', '#f59e0b', '#3b82f6', '#10b981'];

  return (
    <div className="h-72 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="66%" data={radarData}>
          <PolarGrid stroke="#262d3d" />
          <PolarAngleAxis dataKey="subject" tick={{ fill: '#9ca3af', fontSize: 11 }} />
          <PolarRadiusAxis
            angle={30}
            domain={[0, 100]}
            stroke="#374151"
            tick={{ fill: '#6b7280', fontSize: 10 }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#111827',
              borderColor: '#374151',
              borderRadius: '8px',
              fontSize: '11px',
              color: '#f3f4f6',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '5px' }} />
          {reviewerList.map((rev, idx) => {
            const shortName = rev.reviewer_name.replace(' Reviewer', '');
            const color = colors[idx % colors.length];
            return (
              <Radar
                key={rev.reviewer_id}
                name={shortName}
                dataKey={shortName}
                stroke={color}
                fill={color}
                fillOpacity={0.25}
              />
            );
          })}
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
};
