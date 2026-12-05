import React from 'react';
import {
  CheckCircle2,
  ShieldAlert,
  Target,
  Scale,
  ExternalLink,
  ChevronRight,
  PlusCircle,
  Play,
} from 'lucide-react';
import { BenchmarkRun, PullRequest, Finding } from '../types';
import { StatCard } from '../components/Common/StatCard';
import { Badge } from '../components/Common/Badge';
import { ComparisonChart } from '../components/Charts/ComparisonChart';
import { MetricRadar } from '../components/Charts/MetricRadar';

interface DashboardProps {
  benchmarkRun?: BenchmarkRun;
  pullRequests: PullRequest[];
  selectedPRId: string;
  onSelectPR: (id: string) => void;
  onSelectFinding: (finding: Finding) => void;
  onNavigateTab: (tab: string) => void;
  onRunSelectedPR?: () => void;
  isRunningBenchmark?: boolean;
}

function resolveRepoSlug(run: BenchmarkRun, matchingPR?: PullRequest): string {
  if (run.repo_owner && run.repo_name) {
    return `${run.repo_owner}/${run.repo_name}`;
  }
  if (matchingPR?.repo_owner && matchingPR?.repo_name) {
    return `${matchingPR.repo_owner}/${matchingPR.repo_name}`;
  }
  const match = run.repo_url?.match(/github\.com\/([^\/]+\/[^\/]+)/i);
  if (match) {
    return match[1];
  }
  return run.repo_url || 'Unknown Repository';
}

export const Dashboard: React.FC<DashboardProps> = ({
  benchmarkRun,
  pullRequests,
  selectedPRId,
  onSelectPR,
  onSelectFinding,
  onNavigateTab,
  onRunSelectedPR,
  isRunningBenchmark = false,
}) => {
  const selectedPR = pullRequests.find((p) => p.id === selectedPRId);

  const prSelectorControls = (
    <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0 w-full lg:w-auto">
      <div className="flex items-center space-x-2 bg-[#121622] border border-gray-700/80 rounded-lg px-2.5 py-1.5 flex-1 sm:flex-initial min-w-0">
        <span className="text-xs font-mono text-gray-400 hidden sm:inline shrink-0">Candidate PR:</span>
        <select
          aria-label="Select Candidate Pull Request"
          value={selectedPRId}
          onChange={(e) => onSelectPR(e.target.value)}
          className="bg-transparent text-xs font-mono text-gray-200 focus:outline-none cursor-pointer w-full sm:max-w-[260px] truncate"
        >
          {pullRequests.map((pr) => (
            <option key={pr.id} value={pr.id} className="bg-[#121622] text-gray-200">
              [{pr.is_demonstration ? 'DEMO' : 'LIVE'}] #{pr.pr_number} — {pr.repo_name}: {pr.title.slice(0, 28)}
            </option>
          ))}
        </select>
      </div>

      <button
        onClick={() => onNavigateTab('pr-analysis')}
        className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-xs font-mono text-gray-200 border border-gray-700 transition-colors shrink-0"
        title="Ingest another GitHub repo or PR"
      >
        <PlusCircle className="w-3.5 h-3.5 text-indigo-400" />
        <span>Check New Repo/PR</span>
      </button>
    </div>
  );

  if (!benchmarkRun) {
    return (
      <div className="space-y-6 pb-12 w-full max-w-7xl mx-auto">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-gray-800/80">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight truncate">
              {selectedPR ? selectedPR.title : 'AI Review Benchmark'}
            </h1>
            {selectedPR && (
              <p className="text-xs text-gray-400 mt-1 font-mono truncate">
                {selectedPR.repo_owner}/{selectedPR.repo_name} • PR #{selectedPR.pr_number} •{' '}
                {selectedPR.is_demonstration ? 'Demonstration Dataset' : 'Live GitHub Repository / PR'}
              </p>
            )}
          </div>
          {prSelectorControls}
        </div>

        <div className="p-8 text-center glass-card rounded-2xl max-w-xl mx-auto my-8 border border-gray-800">
          <Scale className="w-12 h-12 text-indigo-400 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-white mb-2">
            {selectedPR
              ? `No Benchmark Run Executed Yet for #${selectedPR.pr_number}`
              : 'No Benchmark Runs Executed Yet'}
          </h3>
          <p className="text-xs text-gray-400 mb-6 leading-relaxed">
            Run a multi-reviewer benchmark evaluation across Security, Bug Detection, and Code Quality
            reviewers on <span className="text-gray-200 font-mono">{selectedPR?.repo_name || 'this PR'}</span> to
            generate verified metrics from actual code findings.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {selectedPR && onRunSelectedPR && (
              <button
                onClick={onRunSelectedPR}
                disabled={isRunningBenchmark}
                className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-mono text-xs font-semibold shadow-lg shadow-emerald-600/25 flex items-center space-x-2"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{isRunningBenchmark ? 'Running Benchmark...' : 'Run Benchmark Now'}</span>
              </button>
            )}
            <button
              onClick={() => onNavigateTab('pr-analysis')}
              className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-mono text-xs font-semibold shadow-lg shadow-indigo-600/30"
            >
              Inspect Diff & Reviewers
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { overall_metrics, reviewer_metrics, findings } = benchmarkRun;
  const matchingPR = pullRequests.find((p) => p.id === benchmarkRun.pr_id);
  const isDemonstration = Boolean(benchmarkRun.is_demonstration ?? matchingPR?.is_demonstration);
  const repoSlug = resolveRepoSlug(benchmarkRun, matchingPR);
  const recentFindings = findings.slice(0, 8);
  const confirmedPct =
    overall_metrics.total_findings > 0
      ? Math.round((overall_metrics.total_confirmed / overall_metrics.total_findings) * 100)
      : 0;

  return (
    <div className="space-y-6 pb-12 w-full max-w-7xl mx-auto">
      {/* Header Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-gray-800/80">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-indigo-950/80 text-indigo-400 border border-indigo-800/60 font-semibold">
              ACTIVE BENCHMARK RUN
            </span>
            {isDemonstration ? (
              <span
                className="text-[11px] font-mono px-2 py-0.5 rounded bg-amber-950/80 text-amber-300 border border-amber-800/60 font-semibold"
                title="Curated ground-truth demonstration dataset for reproducible evaluation"
              >
                DEMONSTRATION DATASET
              </span>
            ) : (
              <span
                className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-800/60 font-semibold"
                title="Ingested directly from a live public GitHub repository or pull request"
              >
                LIVE GITHUB PR / REPO
              </span>
            )}
            <span className="text-[11px] font-mono text-gray-400">ID: {benchmarkRun.id}</span>
          </div>

          <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight flex items-center gap-2 min-w-0">
            <span className="truncate">{benchmarkRun.pr_title}</span>
            {benchmarkRun.repo_url && (
              <a
                href={benchmarkRun.repo_url}
                target="_blank"
                rel="noreferrer"
                title="View on GitHub"
                className="text-gray-400 hover:text-indigo-400 transition-colors shrink-0"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </h1>
          <p className="text-xs text-gray-400 mt-1 font-mono truncate">
            Repository: {repoSlug} • PR #{benchmarkRun.pr_number} • Evaluated with independent verification.
          </p>
        </div>

        {prSelectorControls}
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Reviewers"
          value={overall_metrics.total_reviewers}
          subtitle={`${Object.keys(reviewer_metrics).length} evaluated on identical diff`}
          icon={Scale}
          badge={`${overall_metrics.total_findings} Findings`}
          color="blue"
        />
        <StatCard
          title="True Confirmed"
          value={overall_metrics.total_confirmed}
          subtitle={`${confirmedPct}% of ${overall_metrics.total_findings} total findings`}
          icon={CheckCircle2}
          color="emerald"
        />
        <StatCard
          title="False Positives"
          value={overall_metrics.total_false_positives}
          subtitle={`${overall_metrics.total_unverified} unverified • ${overall_metrics.total_duplicates} dup`}
          icon={ShieldAlert}
          color="rose"
        />
        <StatCard
          title="Average Precision"
          value={`${Math.round(overall_metrics.average_precision * 100)}%`}
          subtitle={
            overall_metrics.average_recall !== undefined && overall_metrics.average_recall !== null
              ? `Avg Recall: ${Math.round(overall_metrics.average_recall * 100)}%`
              : 'Recall: N/A (No Ground Truth)'
          }
          icon={Target}
          color="purple"
        />
      </div>

      {/* Visual Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="min-w-0 lg:col-span-2 glass-card rounded-xl p-5 border border-gray-800/80 overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-white font-mono uppercase tracking-wider">
                Reviewer Finding Verification Breakdown
              </h3>
              <p className="text-xs text-gray-400">
                Comparing Confirmed (TP), False Positives (FP), Duplicates, and Unverified.
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('comparison')}
              className="text-xs font-mono text-indigo-400 hover:text-indigo-300 flex items-center space-x-1 shrink-0 self-start sm:self-auto"
            >
              <span>Full Comparison</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <ComparisonChart metrics={reviewer_metrics} />
        </div>

        <div className="min-w-0 glass-card rounded-xl p-5 border border-gray-800/80 overflow-hidden">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-white font-mono uppercase tracking-wider">
              Multidimensional Capability Radar
            </h3>
            <p className="text-xs text-gray-400">
              {benchmarkRun.ground_truth_count > 0
                ? 'Precision, Recall, Speed, FP resistance, and confirmed findings.'
                : 'Precision, Speed, FP resistance, and confirmed findings (unannotated PR).'}
            </p>
          </div>
          <MetricRadar metrics={reviewer_metrics} />
        </div>
      </div>

      {/* Reviewer Comparison Summary Table */}
      <div className="glass-card rounded-xl border border-gray-800/80 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-800/80 bg-[#121622] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wider">
              Reviewer Benchmark Leaderboard
            </h3>
            <p className="text-xs text-gray-400">
              Evaluated concurrently against identical code changes.
            </p>
          </div>
          <span className="text-xs font-mono text-gray-400 shrink-0">
            Ground Truth Known Defects:{' '}
            <span className="text-white font-bold">{benchmarkRun.ground_truth_count}</span>
          </span>
        </div>
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left font-mono text-xs min-w-[700px]">
            <thead className="bg-[#161b28] text-gray-400 uppercase text-[11px] border-b border-gray-800">
              <tr>
                <th className="px-5 py-3">Reviewer Model & Persona</th>
                <th className="px-3 py-3 text-center">Total</th>
                <th className="px-3 py-3 text-center">Confirmed</th>
                <th className="px-3 py-3 text-center">False Positives</th>
                <th className="px-3 py-3 text-center">False Negatives</th>
                <th className="px-3 py-3 text-center">Duplicates</th>
                <th className="px-3 py-3 text-center">Precision</th>
                <th className="px-3 py-3 text-center">Recall</th>
                <th className="px-3 py-3 text-center">F1 Score</th>
                <th className="px-4 py-3 text-right">Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60 text-gray-300">
              {Object.values(reviewer_metrics).map((m) => {
                const precisionPct = Math.round(m.precision * 100);
                const recallPct =
                  m.recall !== undefined && m.recall !== null
                    ? `${Math.round(m.recall * 100)}%`
                    : 'N/A';
                const f1Pct =
                  m.f1_score !== undefined && m.f1_score !== null
                    ? `${Math.round(m.f1_score * 100)}%`
                    : 'N/A';
                const fnCount =
                  m.false_negative_count !== undefined && m.false_negative_count !== null
                    ? m.false_negative_count
                    : 'N/A';

                return (
                  <tr key={m.reviewer_id} className="hover:bg-gray-800/30 transition-colors">
                    <td className="px-5 py-3.5 font-medium text-white">
                      <div className="flex items-center space-x-2">
                        <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0" />
                        <span className="truncate">{m.reviewer_name}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-center font-bold text-gray-200">
                      {m.total_findings}
                    </td>
                    <td className="px-3 py-3.5 text-center text-emerald-400 font-bold">
                      {m.confirmed_count}
                    </td>
                    <td className="px-3 py-3.5 text-center text-rose-400 font-bold">
                      {m.false_positive_count}
                    </td>
                    <td className="px-3 py-3.5 text-center text-amber-400 font-bold">
                      {fnCount}
                    </td>
                    <td className="px-3 py-3.5 text-center text-purple-400">
                      {m.duplicate_count}
                    </td>
                    <td className="px-3 py-3.5 text-center font-bold">
                      <span
                        className={
                          precisionPct >= 80
                            ? 'text-emerald-400'
                            : precisionPct >= 60
                            ? 'text-amber-400'
                            : 'text-rose-400'
                        }
                      >
                        {precisionPct}%
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-center text-gray-300">{recallPct}</td>
                    <td className="px-3 py-3.5 text-center text-gray-300">{f1Pct}</td>
                    <td className="px-4 py-3.5 text-right text-gray-400 font-mono">
                      {m.execution_time_seconds.toFixed(2)}s
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Verified Findings Preview List */}
      <div className="glass-card rounded-xl border border-gray-800/80 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-800/80 bg-[#121622] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wider">
              Verified Reviewer Findings ({findings.length})
            </h3>
            <p className="text-xs text-gray-400">
              Click any finding to inspect code diff, evidence trace, and AST verification proofs.
            </p>
          </div>
          <button
            onClick={() => onNavigateTab('verification')}
            className="text-xs font-mono text-indigo-400 hover:text-indigo-300 flex items-center space-x-1 shrink-0 self-start sm:self-auto"
          >
            <span>Audit All Findings</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="divide-y divide-gray-800/60">
          {recentFindings.length === 0 ? (
            <div className="px-5 py-8 text-center text-xs font-mono text-gray-400">
              No findings were flagged by the selected reviewers for this pull request.
            </div>
          ) : (
            recentFindings.map((finding) => (
              <div
                key={finding.id}
                onClick={() => onSelectFinding(finding)}
                className="px-5 py-3.5 hover:bg-gray-800/40 cursor-pointer transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start space-x-3 min-w-0">
                  <div className="shrink-0 pt-0.5">
                    <Badge type="severity" value={finding.severity} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="truncate max-w-full">{finding.title}</span>
                      <span className="text-[11px] font-mono text-gray-500 font-normal shrink-0">
                        ({finding.file_path}:{finding.line_number})
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-400 truncate max-w-2xl mt-0.5">
                      {finding.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-3 shrink-0 self-end sm:self-center">
                  <span className="text-[11px] font-mono text-gray-400">
                    {finding.reviewer_name}
                  </span>
                  <Badge type="status" value={finding.verification_status} />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
