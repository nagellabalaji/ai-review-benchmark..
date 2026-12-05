import React, { useState } from 'react';
import {
  Scale,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Copy,
  HelpCircle,
  BarChart2,
  PieChart as PieIcon,
  Filter,
} from 'lucide-react';
import { BenchmarkRun, Finding, FindingSeverity } from '../types';
import { ComparisonChart } from '../components/Charts/ComparisonChart';
import { MetricRadar } from '../components/Charts/MetricRadar';
import { Badge } from '../components/Common/Badge';

interface ReviewerComparisonProps {
  benchmarkRun?: BenchmarkRun;
  onSelectFinding: (finding: Finding) => void;
}

export const ReviewerComparison: React.FC<ReviewerComparisonProps> = ({
  benchmarkRun,
  onSelectFinding,
}) => {
  const [selectedReviewerFilter, setSelectedReviewerFilter] = useState<string>('all');
  const [selectedSeverityFilter, setSelectedSeverityFilter] = useState<string>('all');

  if (!benchmarkRun) {
    return (
      <div className="p-12 text-center glass-card rounded-xl border border-gray-800">
        <Scale className="w-12 h-12 text-gray-500 mx-auto mb-3" />
        <h3 className="text-base font-bold text-white mb-1">No Benchmark Comparison Data</h3>
        <p className="text-xs text-gray-400">
          Run an evaluation benchmark from the Pull Request Analysis tab to compare AI reviewer models.
        </p>
      </div>
    );
  }

  const { reviewer_metrics, findings } = benchmarkRun;

  // Filter findings
  const filteredFindings = findings.filter((f) => {
    if (selectedReviewerFilter !== 'all' && f.reviewer_id !== selectedReviewerFilter) {
      return false;
    }
    if (selectedSeverityFilter !== 'all' && f.severity !== selectedSeverityFilter) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      {/* Page Header */}
      <div>
        <h1 className="text-xl font-bold text-white tracking-tight font-mono uppercase">
          Reviewer Benchmark Comparison Matrix
        </h1>
        <p className="text-xs text-gray-400 mt-1">
          Objective side-by-side evaluation of Security, Bug Detection, and Code Quality reviewer personas.
        </p>
      </div>

      {/* Reviewer Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {Object.values(reviewer_metrics).map((m) => {
          const precisionPct = Math.round(m.precision * 100);
          const recallText =
            m.recall !== undefined && m.recall !== null
              ? `${Math.round(m.recall * 100)}%`
              : 'N/A';
          const f1Text =
            m.f1_score !== undefined && m.f1_score !== null
              ? `${Math.round(m.f1_score * 100)}%`
              : 'N/A';

          return (
            <div
              key={m.reviewer_id}
              className="glass-card rounded-xl p-5 border border-gray-800 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-mono font-bold text-white tracking-wide uppercase">
                    {m.reviewer_name}
                  </span>
                  <span className="text-[11px] font-mono text-gray-400 flex items-center space-x-1">
                    <Clock className="w-3 h-3 inline text-gray-500" />
                    <span>{m.execution_time_seconds.toFixed(2)}s</span>
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center py-3 my-2 border-y border-gray-800/80 bg-[#121622]/60 rounded-lg">
                  <div>
                    <div className="text-[10px] font-mono text-gray-400 uppercase">Precision</div>
                    <div
                      className={`text-lg font-bold font-mono ${
                        precisionPct >= 80
                          ? 'text-emerald-400'
                          : precisionPct >= 60
                          ? 'text-amber-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {precisionPct}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-mono text-gray-400 uppercase">Recall</div>
                    <div className="text-lg font-bold font-mono text-gray-200">{recallText}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-mono text-gray-400 uppercase">F1 Score</div>
                    <div className="text-lg font-bold font-mono text-indigo-400">{f1Text}</div>
                  </div>
                </div>

                {/* Submetrics breakdown */}
                <div className="space-y-1.5 text-xs font-mono text-gray-400 mt-3">
                  <div className="flex justify-between">
                    <span className="flex items-center space-x-1 text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Confirmed:</span>
                    </span>
                    <span className="font-bold text-gray-200">{m.confirmed_count}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="flex items-center space-x-1 text-rose-400">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>False Positives:</span>
                    </span>
                    <span className="font-bold text-gray-200">{m.false_positive_count}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="flex items-center space-x-1 text-amber-400">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>False Negatives:</span>
                    </span>
                    <span className="font-bold text-gray-200">
                      {m.false_negative_count !== undefined && m.false_negative_count !== null
                        ? m.false_negative_count
                        : 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="flex items-center space-x-1 text-purple-400">
                      <Copy className="w-3.5 h-3.5" />
                      <span>Duplicates:</span>
                    </span>
                    <span className="font-bold text-gray-200">{m.duplicate_count}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="flex items-center space-x-1 text-amber-400">
                      <HelpCircle className="w-3.5 h-3.5" />
                      <span>Unverified:</span>
                    </span>
                    <span className="font-bold text-gray-200">{m.unverified_count}</span>
                  </div>
                </div>
              </div>

              {/* Severity breakdown pill bar */}
              <div className="pt-4 mt-3 border-t border-gray-800/80">
                <div className="text-[10px] font-mono text-gray-500 uppercase mb-1.5">
                  Severity Distribution
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {['critical', 'high', 'medium', 'low', 'info'].map((sev) => {
                    const cnt = (m.severity_breakdown || {})[sev] || 0;
                    if (cnt === 0) return null;
                    return (
                      <span
                        key={sev}
                        className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-gray-800 text-gray-300 border border-gray-700"
                        title={`${cnt} ${sev} findings`}
                      >
                        {sev[0].toUpperCase()}: {cnt}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Visual Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="min-w-0 glass-card rounded-xl p-5 border border-gray-800 overflow-hidden">
          <h3 className="text-sm font-semibold text-white font-mono uppercase tracking-wider mb-2">
            Verification Status Distribution
          </h3>
          <ComparisonChart metrics={reviewer_metrics} />
        </div>
        <div className="min-w-0 glass-card rounded-xl p-5 border border-gray-800 overflow-hidden">
          <h3 className="text-sm font-semibold text-white font-mono uppercase tracking-wider mb-2">
            Performance Radar Overlay
          </h3>
          <MetricRadar metrics={reviewer_metrics} />
        </div>
      </div>

      {/* Filterable Findings Explorer */}
      <div className="glass-card rounded-xl border border-gray-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-800 bg-[#121622] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wider">
              Findings Explorer ({filteredFindings.length})
            </h3>
            <p className="text-xs text-gray-400">
              Filter and inspect each comment across reviewers to evaluate accuracy and evidence.
            </p>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedReviewerFilter}
              onChange={(e) => setSelectedReviewerFilter(e.target.value)}
              className="bg-[#161b28] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-gray-200 focus:outline-none"
            >
              <option value="all">All Reviewers</option>
              {Object.values(reviewer_metrics).map((m) => (
                <option key={m.reviewer_id} value={m.reviewer_id}>
                  {m.reviewer_name}
                </option>
              ))}
            </select>

            <select
              value={selectedSeverityFilter}
              onChange={(e) => setSelectedSeverityFilter(e.target.value)}
              className="bg-[#161b28] border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-gray-200 focus:outline-none"
            >
              <option value="all">All Severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>

        <div className="divide-y divide-gray-800/60">
          {filteredFindings.map((f) => (
            <div
              key={f.id}
              onClick={() => onSelectFinding(f)}
              className="p-5 hover:bg-gray-800/40 cursor-pointer transition-colors space-y-2"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <Badge type="severity" value={f.severity} />
                  <Badge type="category" value={f.category} />
                  <span className="text-xs font-bold text-white font-mono break-words">{f.title}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span className="text-[11px] font-mono text-gray-400">{f.reviewer_name}</span>
                  <Badge type="status" value={f.verification_status} />
                </div>
              </div>

              <div className="text-xs text-gray-300 font-mono">
                <span className="text-gray-500">File: </span>
                <span className="text-indigo-400">
                  {f.file_path}:{f.line_number}
                </span>
              </div>

              <p className="text-xs text-gray-400">{f.description}</p>

              {f.verification_evidence && (
                <div className="p-2.5 rounded bg-[#0d1017] border border-gray-800 text-[11px] font-mono text-emerald-400">
                  <span className="text-gray-500 font-bold">Evidence: </span>
                  {f.verification_evidence}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
