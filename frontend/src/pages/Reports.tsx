import React, { useState, useEffect } from 'react';
import { FileText, Download, Copy, Check, RefreshCw, Printer, ExternalLink } from 'lucide-react';
import { api } from '../services/api';
import { BenchmarkRun } from '../types';

interface ReportsProps {
  benchmarkRuns: BenchmarkRun[];
  activeRunId?: string;
}

export const Reports: React.FC<ReportsProps> = ({ benchmarkRuns, activeRunId }) => {
  const [selectedRunId, setSelectedRunId] = useState<string>(activeRunId || '');
  const [markdown, setMarkdown] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    if (activeRunId && !selectedRunId) {
      setSelectedRunId(activeRunId);
    } else if (benchmarkRuns.length > 0 && !selectedRunId) {
      setSelectedRunId(benchmarkRuns[0].id);
    }
  }, [activeRunId, benchmarkRuns]);

  useEffect(() => {
    loadReport();
  }, [selectedRunId]);

  const loadReport = async () => {
    setLoading(true);
    try {
      if (selectedRunId) {
        const res = await api.getReportMarkdown(selectedRunId);
        setMarkdown(res.markdown);
      } else {
        const res = await api.getLatestReport();
        setMarkdown(res.markdown);
      }
    } catch (e) {
      console.error('Failed to load report:', e);
      setMarkdown('Failed to load benchmark report. Please execute a benchmark first.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `benchmark_report_${selectedRunId || 'latest'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 pb-12 font-sans max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight font-mono uppercase">
            Benchmark Reports & Export
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Reproducible, audit-ready Markdown evaluation reports including methodology, metrics, and Proofline self-review.
          </p>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {benchmarkRuns.length > 0 && (
            <select
              value={selectedRunId}
              onChange={(e) => setSelectedRunId(e.target.value)}
              className="bg-[#121622] border border-gray-700 rounded-lg px-3 py-1.5 text-xs font-mono text-gray-200 focus:outline-none max-w-full sm:max-w-xs truncate"
            >
              {benchmarkRuns.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.id} ({r.pr_title.slice(0, 25)}...)
                </option>
              ))}
            </select>
          )}

          <button
            onClick={handleCopy}
            className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-mono border border-gray-700 transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Markdown'}</span>
          </button>

          <button
            onClick={handleDownload}
            className="flex items-center space-x-1 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-mono font-medium shadow-md shadow-indigo-600/25 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download .md</span>
          </button>
        </div>
      </div>

      {/* Markdown Document Preview */}
      <div className="glass-card rounded-xl border border-gray-800 overflow-hidden">
        <div className="px-6 py-3.5 border-b border-gray-800 bg-[#121622] flex items-center justify-between">
          <div className="flex items-center space-x-2 text-xs font-mono text-gray-400">
            <FileText className="w-4 h-4 text-indigo-400" />
            <span>reports/benchmark_report.md</span>
          </div>
          <span className="text-[11px] font-mono text-gray-500">GitHub Flavored Markdown</span>
        </div>

        <div className="p-8 bg-[#0a0d14] max-h-[750px] overflow-y-auto">
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center text-gray-500 font-mono text-xs">
              <RefreshCw className="w-6 h-6 animate-spin text-indigo-400 mb-2" />
              <span>Generating benchmark report...</span>
            </div>
          ) : (
            <pre className="text-xs font-mono text-gray-300 whitespace-pre-wrap leading-relaxed selection:bg-indigo-500 selection:text-white">
              {markdown}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
};
