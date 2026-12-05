import React, { useState, useEffect } from 'react';
import { Sidebar } from './components/Layout/Sidebar';
import { Navbar } from './components/Layout/Navbar';
import { Dashboard } from './pages/Dashboard';
import { PRAnalysis } from './pages/PRAnalysis';
import { ReviewerComparison } from './pages/ReviewerComparison';
import { FindingVerification } from './pages/FindingVerification';
import { ProoflineReview } from './pages/ProoflineReview';
import { Reports } from './pages/Reports';
import { Settings } from './pages/Settings';
import { api, isRemoteBackendConfigured, setStoredBackendUrl } from './services/api';
import { Modal } from './components/Common/Modal';
import { Badge } from './components/Common/Badge';
import { CodeViewer } from './components/Common/CodeViewer';
import {
  PullRequest,
  BenchmarkRun,
  ReviewerConfig,
  Finding,
  ProoflineFeedbackItem,
  VerificationStatus,
} from './types';

const VALID_TABS = [
  'dashboard',
  'pr-analysis',
  'comparison',
  'verification',
  'proofline-review',
  'reports',
  'settings',
];

export const App: React.FC = () => {
  // Hash routing for 100% reliable refresh on GitHub Pages
  const getInitialTab = (): string => {
    if (typeof window !== 'undefined' && window.location.hash) {
      const h = window.location.hash.replace('#', '').trim();
      if (VALID_TABS.includes(h)) return h;
    }
    return 'dashboard';
  };

  const [activeTab, setActiveTabState] = useState<string>(getInitialTab);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);

  const setActiveTab = (tab: string) => {
    setActiveTabState(tab);
    if (typeof window !== 'undefined') {
      window.location.hash = tab;
    }
  };

  useEffect(() => {
    const handleHashChange = () => {
      const h = window.location.hash.replace('#', '').trim();
      if (VALID_TABS.includes(h)) {
        setActiveTabState(h);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const [pullRequests, setPullRequests] = useState<PullRequest[]>([]);
  const [selectedPRId, setSelectedPRId] = useState<string>('');
  const [reviewers, setReviewers] = useState<ReviewerConfig[]>([]);
  const [benchmarkRuns, setBenchmarkRuns] = useState<BenchmarkRun[]>([]);
  const [activeRun, setActiveRun] = useState<BenchmarkRun | undefined>(undefined);
  const [prooflineFeedback, setProoflineFeedback] = useState<ProoflineFeedbackItem[]>([]);
  const [selectedFinding, setSelectedFinding] = useState<Finding | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [isRunningBenchmark, setIsRunningBenchmark] = useState<boolean>(false);
  const [isFetchingPR, setIsFetchingPR] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [backendError, setBackendError] = useState<string | null>(null);

  // Initial Data Fetch
  useEffect(() => {
    loadAllData();
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const loadAllData = async () => {
    setBackendError(null);
    try {
      const [prs, revs, runs, feedback] = await Promise.all([
        api.getPullRequests(),
        api.getReviewers(),
        api.getBenchmarkRuns(),
        api.getProoflineFeedback(),
      ]);

      setPullRequests(prs);
      setReviewers(revs);
      setBenchmarkRuns(runs);
      setProoflineFeedback(feedback);

      const activePrId = selectedPRId || (prs.length > 0 ? prs[0].id : '');
      if (prs.length > 0 && !selectedPRId) {
        setSelectedPRId(prs[0].id);
      }

      if (runs.length > 0) {
        const match = runs.find((r) => r.pr_id === activePrId);
        setActiveRun(match || runs[0]);
      } else {
        setActiveRun(undefined);
      }
    } catch (err: any) {
      console.error('Failed to load initial data:', err);
      if (isRemoteBackendConfigured()) {
        setBackendError(err?.message || 'Unable to connect to configured FastAPI backend.');
      } else {
        setBackendError(err?.message || 'Failed to load benchmark data.');
      }
    } finally {
      setLoading(false);
    }
  };

  const currentPR = pullRequests.find((p) => p.id === selectedPRId) || pullRequests[0];

  const handleSelectPR = (id: string) => {
    setSelectedPRId(id);
    const matchingRun = benchmarkRuns.find((r) => r.pr_id === id);
    setActiveRun(matchingRun);
  };

  const handleRunBenchmark = async (prId: string, reviewerIds: string[]) => {
    setIsRunningBenchmark(true);
    const targetPR = pullRequests.find((p) => p.id === prId) || currentPR;
    try {
      const newRun = await api.runBenchmark({
        pr_id: prId,
        reviewer_ids: reviewerIds,
        force_simulation: false,
        prObject: targetPR,
      });

      setBenchmarkRuns((prev) => [newRun, ...prev.filter((r) => r.id !== newRun.id)]);
      setActiveRun(newRun);
      showToast(`Benchmark completed for ${newRun.pr_title}!`);
      setActiveTab('dashboard');
    } catch (err: any) {
      alert(`Benchmark execution failed: ${err.message}`);
    } finally {
      setIsRunningBenchmark(false);
    }
  };

  const handleQuickBenchmark = () => {
    if (!currentPR) return;
    handleRunBenchmark(currentPR.id, ['security', 'bug-detection', 'code-quality']);
  };

  const handleFetchGitHubPR = async (url: string, prNumber?: number) => {
    setIsFetchingPR(true);
    try {
      const fetchedPR = await api.fetchGitHubPR({ repo_url: url, pr_number: prNumber, pr_url: url });
      setPullRequests((prev) => [fetchedPR, ...prev.filter((p) => p.id !== fetchedPR.id)]);
      setSelectedPRId(fetchedPR.id);
      showToast(`Loaded ${fetchedPR.repo_owner}/${fetchedPR.repo_name} (PR #${fetchedPR.pr_number})`);
    } catch (err: any) {
      alert(`GitHub Ingestion: ${err.message}`);
    } finally {
      setIsFetchingPR(false);
    }
  };

  const handleUpdateFindingStatus = async (
    findingId: string,
    status: VerificationStatus,
    notes?: string,
    evidence?: string
  ) => {
    if (!activeRun) return;
    try {
      await api.updateFindingVerification(activeRun.id, findingId, {
        verification_status: status,
        manual_notes: notes,
        verification_evidence: evidence,
      });

      // Refetch run to get freshly calculated metrics
      const refreshedRun = await api.getBenchmarkRun(activeRun.id);
      setActiveRun(refreshedRun);
      setBenchmarkRuns((prev) => prev.map((r) => (r.id === refreshedRun.id ? refreshedRun : r)));
      showToast('Finding verification audit saved and metrics recomputed.');
    } catch (err: any) {
      alert(`Failed to update finding: ${err.message}`);
    }
  };

  const handleUpdateProoflineFeedback = async (
    id: string,
    updates: Partial<ProoflineFeedbackItem>
  ) => {
    try {
      const updated = await api.updateProoflineFeedback(id, updates);
      setProoflineFeedback((prev) => prev.map((item) => (item.id === id ? updated : item)));
      showToast('Proofline decision updated.');
    } catch (err: any) {
      alert(`Failed to update feedback: ${err.message}`);
    }
  };

  const handleSaveReviewer = async (config: ReviewerConfig) => {
    const updated = await api.saveReviewer(config);
    setReviewers((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    showToast(`Updated configuration for ${updated.name}`);
  };

  return (
    <div className="flex h-screen overflow-hidden bg-[#090a0f] text-gray-200">
      {/* Sidebar Navigation */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        runCount={benchmarkRuns.length}
        isOpenMobile={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
        <Navbar
          currentPR={currentPR}
          activeRun={activeRun}
          onQuickBenchmark={handleQuickBenchmark}
          isRunningBenchmark={isRunningBenchmark}
          onRefresh={loadAllData}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        />

        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 bg-indigo-600 text-white text-xs font-mono px-4 py-2.5 rounded-lg shadow-xl shadow-indigo-600/30 border border-indigo-400 animate-slide-up flex items-center space-x-2">
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Scrollable View Container */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6 lg:p-8">
          {backendError && (
            <div className="mb-5 p-4 rounded-xl bg-rose-950/50 border border-rose-800/70 text-xs font-mono text-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 max-w-7xl mx-auto">
              <div>
                <div className="font-bold text-rose-300 uppercase mb-0.5">Backend Connection Error</div>
                <p className="text-rose-200/90">{backendError}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setActiveTab('settings')}
                  className="px-3 py-1.5 rounded-lg bg-rose-900/70 hover:bg-rose-800 text-white border border-rose-700"
                >
                  Open Settings
                </button>
                {isRemoteBackendConfigured() && (
                  <button
                    onClick={() => {
                      setStoredBackendUrl('');
                      loadAllData();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-700"
                  >
                    Use Standalone Mode
                  </button>
                )}
              </div>
            </div>
          )}

          {loading ? (
            <div className="py-20 text-center text-xs font-mono text-gray-400">
              Loading benchmark workspace...
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <Dashboard
                  benchmarkRun={activeRun}
                  pullRequests={pullRequests}
                  selectedPRId={selectedPRId}
                  onSelectPR={handleSelectPR}
                  onSelectFinding={(f) => setSelectedFinding(f)}
                  onNavigateTab={(tab) => setActiveTab(tab)}
                  onRunSelectedPR={handleQuickBenchmark}
                  isRunningBenchmark={isRunningBenchmark}
                />
              )}

              {activeTab === 'pr-analysis' && (
                <PRAnalysis
                  pullRequests={pullRequests}
                  currentPR={currentPR}
                  onSelectPR={handleSelectPR}
                  onFetchGitHubPR={handleFetchGitHubPR}
                  reviewers={reviewers}
                  onRunBenchmark={handleRunBenchmark}
                  isRunningBenchmark={isRunningBenchmark}
                  isFetchingPR={isFetchingPR}
                />
              )}

              {activeTab === 'comparison' && (
                <ReviewerComparison
                  benchmarkRun={activeRun}
                  onSelectFinding={(f) => setSelectedFinding(f)}
                />
              )}

              {activeTab === 'verification' && (
                <FindingVerification
                  benchmarkRun={activeRun}
                  currentPR={currentPR}
                  onUpdateFindingStatus={handleUpdateFindingStatus}
                  onSelectFinding={(f) => setSelectedFinding(f)}
                />
              )}

              {activeTab === 'proofline-review' && (
                <ProoflineReview
                  feedbackItems={prooflineFeedback}
                  onUpdateFeedback={handleUpdateProoflineFeedback}
                />
              )}

              {activeTab === 'reports' && (
                <Reports
                  benchmarkRuns={benchmarkRuns}
                  activeRunId={activeRun?.id}
                />
              )}

              {activeTab === 'settings' && (
                <Settings
                  reviewers={reviewers}
                  onSaveReviewer={handleSaveReviewer}
                  onBackendChanged={loadAllData}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Global Finding Detail Modal (works across Dashboard, Comparison, and Verification views) */}
      {selectedFinding && (
        <Modal
          isOpen={true}
          onClose={() => setSelectedFinding(null)}
          title={`Finding Detail: ${selectedFinding.title}`}
          maxWidth="max-w-3xl"
        >
          <div className="space-y-4 font-mono text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <Badge type="severity" value={selectedFinding.severity} />
              <Badge type="category" value={selectedFinding.category} />
              <Badge type="status" value={selectedFinding.verification_status} />
              <span className="text-gray-400">Reviewer: {selectedFinding.reviewer_name}</span>
            </div>

            <div className="bg-[#0e121a] p-3 rounded-lg border border-gray-800 text-gray-300">
              <div className="text-gray-500 uppercase text-[10px] mb-1">Issue Description</div>
              <p className="leading-relaxed">{selectedFinding.description}</p>
            </div>

            {selectedFinding.suggested_fix && (
              <div className="bg-indigo-950/20 p-3 rounded-lg border border-indigo-900/40 text-indigo-300">
                <div className="text-gray-500 uppercase text-[10px] mb-1">Suggested Fix</div>
                <p className="leading-relaxed">{selectedFinding.suggested_fix}</p>
              </div>
            )}

            {(selectedFinding.code_snippet || selectedFinding.evidence_snippet) && (
              <div>
                <div className="text-gray-400 uppercase text-[10px] mb-1">
                  Code Context ({selectedFinding.file_path}:{selectedFinding.line_number})
                </div>
                <CodeViewer
                  code={selectedFinding.code_snippet || selectedFinding.evidence_snippet || ''}
                  filename={selectedFinding.file_path}
                  highlightLine={selectedFinding.line_number}
                />
              </div>
            )}

            {selectedFinding.verification_evidence && (
              <div className="bg-[#0d121c] p-3 rounded-lg border border-emerald-900/40 text-emerald-300">
                <div className="text-gray-500 uppercase text-[10px] mb-1">Verification Evidence</div>
                <p className="leading-relaxed">{selectedFinding.verification_evidence}</p>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
};

export default App;
