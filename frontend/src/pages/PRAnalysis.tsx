import React, { useState } from 'react';
import {
  GitPullRequest,
  Search,
  FileCode,
  CheckCircle,
  ExternalLink,
  Play,
  Layers,
  Shield,
  Bug,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { PullRequest, ReviewerConfig } from '../types';
import { CodeViewer } from '../components/Common/CodeViewer';

interface PRAnalysisProps {
  pullRequests: PullRequest[];
  currentPR?: PullRequest;
  onSelectPR: (id: string) => void;
  onFetchGitHubPR: (url: string, prNumber?: number) => Promise<void>;
  reviewers: ReviewerConfig[];
  onRunBenchmark: (prId: string, reviewerIds: string[]) => Promise<void>;
  isRunningBenchmark: boolean;
  isFetchingPR: boolean;
}

export const PRAnalysis: React.FC<PRAnalysisProps> = ({
  pullRequests,
  currentPR,
  onSelectPR,
  onFetchGitHubPR,
  reviewers,
  onRunBenchmark,
  isRunningBenchmark,
  isFetchingPR,
}) => {
  const [inputUrl, setInputUrl] = useState('');
  const [inputPrNumber, setInputPrNumber] = useState('');
  const [selectedReviewerIds, setSelectedReviewerIds] = useState<string[]>([
    'security',
    'bug-detection',
    'code-quality',
  ]);
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);

  const handleFetchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputUrl.trim()) return;
    const num = inputPrNumber ? parseInt(inputPrNumber, 10) : undefined;
    await onFetchGitHubPR(inputUrl.trim(), num);
    setInputUrl('');
    setInputPrNumber('');
  };

  const toggleReviewer = (id: string) => {
    setSelectedReviewerIds((prev) =>
      prev.includes(id) ? prev.filter((r) => r !== id) : [...prev, id]
    );
  };

  const activeFile =
    currentPR?.changed_files && currentPR.changed_files.length > 0
      ? currentPR.changed_files[selectedFileIndex]
      : null;

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      {/* Page Header */}
      <div>
        <h1 className="text-xl font-bold text-white tracking-tight font-mono uppercase">
          Pull Request Ingestion & Diff Analysis
        </h1>
        <p className="text-xs text-gray-400 mt-1">
          Fetch live pull requests from any public GitHub repository or evaluate curated demonstration datasets.
        </p>
      </div>

      {/* GitHub Live Ingestion Box */}
      <div className="glass-card rounded-xl p-5 border border-gray-800">
        <h3 className="text-xs font-mono uppercase tracking-wider text-gray-300 font-bold mb-3 flex items-center space-x-2">
          <Search className="w-4 h-4 text-indigo-400" />
          <span>Ingest GitHub Pull Request or Public Repository</span>
        </h3>
        <form onSubmit={handleFetchSubmit} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            placeholder="https://github.com/owner/repo/pull/123 or owner/repo or https://owner.github.io/repo/"
            value={inputUrl}
            onChange={(e) => setInputUrl(e.target.value)}
            className="flex-1 bg-[#121622] border border-gray-700 rounded-lg px-4 py-2.5 text-xs font-mono text-gray-200 focus:outline-none focus:border-indigo-500 placeholder-gray-500 min-w-0"
          />
          <input
            type="number"
            placeholder="PR # (opt)"
            value={inputPrNumber}
            onChange={(e) => setInputPrNumber(e.target.value)}
            className="w-full sm:w-28 bg-[#121622] border border-gray-700 rounded-lg px-3 py-2.5 text-xs font-mono text-gray-200 focus:outline-none focus:border-indigo-500 placeholder-gray-500"
          />
          <button
            type="submit"
            disabled={isFetchingPR || !inputUrl.trim()}
            className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-mono text-xs font-medium flex items-center justify-center space-x-2 shadow-lg shadow-indigo-600/20 shrink-0"
          >
            {isFetchingPR ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Fetching PR...</span>
              </>
            ) : (
              <>
                <GitPullRequest className="w-3.5 h-3.5" />
                <span>Fetch from GitHub</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* Curated Benchmark PR Catalog */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-mono uppercase tracking-wider text-gray-400 font-semibold">
            Curated Ground-Truth Benchmark PRs
          </h3>
          <span className="text-[11px] font-mono text-gray-500">
            {pullRequests.length} available pull requests
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {pullRequests.map((pr) => {
            const isSelected = currentPR?.id === pr.id;
            return (
              <div
                key={pr.id}
                onClick={() => {
                  onSelectPR(pr.id);
                  setSelectedFileIndex(0);
                }}
                className={`p-4 rounded-xl cursor-pointer transition-all border min-w-0 ${
                  isSelected
                    ? 'bg-indigo-950/40 border-indigo-500 shadow-md shadow-indigo-500/10'
                    : 'glass-card glass-card-hover border-gray-800'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center space-x-1.5">
                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-gray-800 text-indigo-400 font-semibold border border-gray-700">
                      #{pr.pr_number}
                    </span>
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded border font-semibold ${
                        pr.is_demonstration
                          ? 'bg-amber-950/70 text-amber-300 border-amber-800/60'
                          : 'bg-emerald-950/70 text-emerald-300 border-emerald-800/60'
                      }`}
                    >
                      {pr.is_demonstration ? 'DEMO' : 'LIVE'}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-emerald-400 font-medium">
                    {pr.ground_truth_findings.length > 0
                      ? `${pr.ground_truth_findings.length} Known Defects`
                      : 'Unannotated PR'}
                  </span>
                </div>
                <h4 className="text-xs font-bold text-white mb-1 truncate">{pr.title}</h4>
                <p className="text-[11px] text-gray-400 line-clamp-2 mb-3">{pr.description}</p>
                <div className="flex items-center justify-between text-[10px] font-mono text-gray-500 pt-2 border-t border-gray-800/80">
                  <span className="truncate">{pr.repo_owner}/{pr.repo_name} ({pr.changed_files.length} files)</span>
                  <span className="text-indigo-400 font-medium shrink-0 ml-2">
                    {isSelected ? 'Selected' : 'Load'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Benchmark Execution Configuration */}
      {currentPR && (
        <div className="glass-card rounded-xl p-5 border border-gray-800/80">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wider">
                Select Reviewer Configurations to Benchmark
              </h3>
              <p className="text-xs text-gray-400">
                All selected reviewers will independently evaluate the exact same code changes.
              </p>
            </div>
            <button
              onClick={() => onRunBenchmark(currentPR.id, selectedReviewerIds)}
              disabled={isRunningBenchmark || selectedReviewerIds.length === 0}
              className="px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-mono text-xs font-bold shadow-lg shadow-emerald-600/25 flex items-center justify-center space-x-2"
            >
              {isRunningBenchmark ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Running Benchmark...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>Execute Benchmark ({selectedReviewerIds.length} Reviewers)</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {reviewers.map((rev) => {
              const isChecked = selectedReviewerIds.includes(rev.id);
              const iconMap: Record<string, any> = {
                security: Shield,
                'bug-detection': Bug,
                'code-quality': Sparkles,
              };
              const Icon = iconMap[rev.id] || Layers;

              return (
                <div
                  key={rev.id}
                  onClick={() => toggleReviewer(rev.id)}
                  className={`p-3.5 rounded-lg border cursor-pointer transition-all flex items-start space-x-3 ${
                    isChecked
                      ? 'bg-gray-800/60 border-indigo-500/60'
                      : 'bg-[#10141d]/50 border-gray-800 opacity-60'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => {}}
                    className="mt-0.5 rounded border-gray-700 text-indigo-600 focus:ring-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center space-x-2">
                      <Icon className="w-3.5 h-3.5 text-indigo-400" />
                      <span className="text-xs font-bold font-mono text-white">{rev.name}</span>
                    </div>
                    <p className="text-[11px] text-gray-400 mt-1 line-clamp-2">
                      {rev.role_description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Code Changes & Unified Diff Inspector */}
      {currentPR && (
        <div className="glass-card rounded-xl border border-gray-800/80 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-gray-800/80 bg-[#121622] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center space-x-2 shrink-0">
              <FileCode className="w-4 h-4 text-indigo-400" />
              <span className="text-xs font-mono font-bold text-white uppercase tracking-wider">
                Changed Files ({currentPR.changed_files.length})
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {currentPR.changed_files.map((file, idx) => (
                <button
                  key={file.filename}
                  onClick={() => setSelectedFileIndex(idx)}
                  className={`px-3 py-1 rounded text-xs font-mono transition-colors ${
                    selectedFileIndex === idx
                      ? 'bg-indigo-600 text-white font-semibold'
                      : 'bg-gray-800 text-gray-400 hover:text-gray-200'
                  }`}
                >
                  {file.filename.split('/').pop()}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 bg-[#0a0d14]">
            {activeFile ? (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-gray-400 mb-2 px-1">
                  <span className="truncate">File: <strong className="text-white">{activeFile.filename}</strong></span>
                  <span className="text-emerald-400 shrink-0">+{activeFile.additions}</span>
                </div>
                <CodeViewer
                  code={activeFile.new_content || activeFile.patch || currentPR.diff_content}
                  filename={activeFile.filename}
                  maxHeight="max-h-[500px]"
                />
              </div>
            ) : (
              <div className="p-8 text-center text-gray-500 font-mono text-xs">
                No file contents available for inspection.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
