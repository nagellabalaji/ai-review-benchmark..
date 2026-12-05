import React from 'react';
import { GitBranch, Play, RefreshCw, Menu } from 'lucide-react';
import { BenchmarkRun, PullRequest } from '../../types';

interface NavbarProps {
  currentPR?: PullRequest;
  activeRun?: BenchmarkRun;
  onQuickBenchmark: () => void;
  isRunningBenchmark: boolean;
  onRefresh: () => void;
  onOpenMobileMenu?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentPR,
  activeRun,
  onQuickBenchmark,
  isRunningBenchmark,
  onRefresh,
  onOpenMobileMenu,
}) => {
  return (
    <header className="h-16 bg-[#0e121b] border-b border-gray-800/80 px-4 sm:px-6 flex items-center justify-between shrink-0">
      <div className="flex items-center space-x-3 overflow-hidden">
        {onOpenMobileMenu && (
          <button
            onClick={onOpenMobileMenu}
            className="md:hidden p-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 border border-gray-800 shrink-0"
            title="Open Menu"
          >
            <Menu className="w-4 h-4" />
          </button>
        )}

        {currentPR ? (
          <div className="flex items-center space-x-2 text-xs font-mono truncate">
            <span className="text-gray-400 hidden sm:inline shrink-0">Target PR:</span>
            <span className="px-2 py-0.5 rounded bg-gray-800 text-indigo-300 font-semibold border border-gray-700 shrink-0">
              {currentPR.repo_owner}/{currentPR.repo_name}#{currentPR.pr_number}
            </span>
            <span className="text-gray-400 hidden lg:inline truncate max-w-xs xl:max-w-md">
              — {currentPR.title}
            </span>
          </div>
        ) : (
          <div className="text-xs font-mono text-gray-400 flex items-center space-x-2 truncate">
            <GitBranch className="w-4 h-4 text-indigo-400 shrink-0" />
            <span className="truncate">Select a pull request to benchmark</span>
          </div>
        )}
      </div>

      <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
        <button
          onClick={onRefresh}
          title="Refresh Data"
          className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors border border-gray-800"
        >
          <RefreshCw className="w-4 h-4" />
        </button>

        <button
          onClick={onQuickBenchmark}
          disabled={isRunningBenchmark}
          className="flex items-center space-x-2 px-3 sm:px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-medium font-mono shadow-lg shadow-indigo-600/25 transition-all"
        >
          {isRunningBenchmark ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span className="hidden sm:inline">Benchmarking...</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" />
              <span className="hidden sm:inline">Run Multi-Reviewer Eval</span>
              <span className="sm:hidden">Run Eval</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
};
