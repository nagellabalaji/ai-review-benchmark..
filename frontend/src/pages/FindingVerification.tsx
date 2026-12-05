import React, { useState } from 'react';
import {
  CheckCircle2,
  ShieldAlert,
  HelpCircle,
  Copy,
  Edit3,
  FileCode,
  Shield,
  Search,
  ExternalLink,
} from 'lucide-react';
import { BenchmarkRun, Finding, PullRequest, VerificationStatus } from '../types';
import { Badge } from '../components/Common/Badge';
import { Modal } from '../components/Common/Modal';

interface FindingVerificationProps {
  benchmarkRun?: BenchmarkRun;
  currentPR?: PullRequest;
  onUpdateFindingStatus: (
    findingId: string,
    status: VerificationStatus,
    notes?: string,
    evidence?: string
  ) => Promise<void>;
  onSelectFinding: (finding: Finding) => void;
}

export const FindingVerification: React.FC<FindingVerificationProps> = ({
  benchmarkRun,
  currentPR,
  onUpdateFindingStatus,
  onSelectFinding,
}) => {
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [editingFinding, setEditingFinding] = useState<Finding | null>(null);
  const [newStatus, setNewStatus] = useState<VerificationStatus>('confirmed');
  const [auditNotes, setAuditNotes] = useState<string>('');
  const [overrideEvidence, setOverrideEvidence] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);

  if (!benchmarkRun) {
    return (
      <div className="p-12 text-center glass-card rounded-xl border border-gray-800">
        <ShieldAlert className="w-12 h-12 text-gray-500 mx-auto mb-3" />
        <h3 className="text-base font-bold text-white mb-1">No Verification Run Available</h3>
        <p className="text-xs text-gray-400">
          Run an evaluation benchmark to generate and verify reviewer findings.
        </p>
      </div>
    );
  }

  const { findings, ground_truth_count } = benchmarkRun;

  const filteredFindings = findings.filter((f) => {
    if (filterStatus !== 'all' && f.verification_status !== filterStatus) return false;
    return true;
  });

  const handleOpenEdit = (f: Finding, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingFinding(f);
    setNewStatus(f.verification_status);
    setAuditNotes(f.manual_notes || '');
    setOverrideEvidence(f.verification_evidence || '');
  };

  const handleSaveAudit = async () => {
    if (!editingFinding) return;
    setIsSaving(true);
    try {
      await onUpdateFindingStatus(
        editingFinding.id,
        newStatus,
        auditNotes.trim() || undefined,
        overrideEvidence.trim() || undefined
      );
      setEditingFinding(null);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight font-mono uppercase">
            Ground Truth Finding Verification Engine
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Every finding is independently audited via AST syntax tree checks, ground-truth matching, and human audit notes.
          </p>
        </div>

        {/* Filter bar */}
        <div className="flex items-center space-x-2">
          <span className="text-xs font-mono text-gray-400">Status:</span>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-[#121622] border border-gray-700 rounded-lg px-3 py-1.5 text-xs font-mono text-gray-200 focus:outline-none"
          >
            <option value="all">All ({findings.length})</option>
            <option value="confirmed">Confirmed</option>
            <option value="false_positive">False Positives</option>
            <option value="duplicate">Duplicates</option>
            <option value="unverified">Unverified</option>
          </select>
        </div>
      </div>

      {/* Ground Truth Defect Baseline (if PR has ground truth) */}
      {currentPR && currentPR.ground_truth_findings.length > 0 && (
        <div className="glass-card rounded-xl p-5 border border-indigo-900/50 bg-[#0e1424]">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center space-x-2">
              <Shield className="w-4 h-4 text-indigo-400" />
              <h3 className="text-xs font-mono uppercase font-bold text-indigo-300">
                Established Defect Ground Truth for this Pull Request ({currentPR.ground_truth_findings.length})
              </h3>
            </div>
            <span className="text-[11px] font-mono text-gray-400">
              Used for mathematical Recall & F1 score calculation
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {currentPR.ground_truth_findings.map((gt) => (
              <div
                key={gt.id}
                className="p-3 rounded-lg bg-[#141b2e] border border-indigo-800/40 text-xs font-mono space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white truncate">{gt.title}</span>
                  <Badge type="severity" value={gt.severity} />
                </div>
                <div className="text-[11px] text-indigo-300">
                  {gt.file_path}:{gt.line_number} {gt.cwe_id && `• ${gt.cwe_id}`}
                </div>
                <p className="text-[11px] text-gray-400 line-clamp-2">{gt.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Verification Ledger Table */}
      <div className="glass-card rounded-xl border border-gray-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-800 bg-[#121622] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-white font-mono uppercase tracking-wider">
            Verification Ledger ({filteredFindings.length} Items)
          </h3>
          <span className="text-[11px] font-mono text-gray-500">
            Click &apos;Audit&apos; to override status with human verification notes
          </span>
        </div>

        <div className="divide-y divide-gray-800/60">
          {filteredFindings.map((f) => (
            <div
              key={f.id}
              onClick={() => onSelectFinding(f)}
              className="p-5 hover:bg-gray-800/40 cursor-pointer transition-colors space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <Badge type="severity" value={f.severity} />
                  <Badge type="category" value={f.category} />
                  <span className="text-xs font-bold text-white font-mono break-words">{f.title}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
                  <span className="text-xs font-mono text-gray-400">{f.reviewer_name}</span>
                  <Badge type="status" value={f.verification_status} />
                  <button
                    onClick={(e) => handleOpenEdit(f, e)}
                    className="p-1.5 rounded-lg bg-gray-800 hover:bg-indigo-600 text-gray-300 hover:text-white text-xs font-mono flex items-center space-x-1 border border-gray-700 transition-colors"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>Audit</span>
                  </button>
                </div>
              </div>

              <div className="text-xs font-mono text-gray-300 flex items-center space-x-2">
                <span className="text-gray-500">Location:</span>
                <span className="text-indigo-400 font-semibold">
                  {f.file_path}:{f.line_number}
                </span>
                {f.verification_method && (
                  <span className="text-[11px] text-gray-500">
                    • Method: <strong className="text-gray-400">{f.verification_method}</strong>
                  </span>
                )}
              </div>

              <p className="text-xs text-gray-300">{f.description}</p>

              {f.suggested_fix && (
                <div className="text-xs font-mono text-indigo-300 bg-indigo-950/20 p-2.5 rounded border border-indigo-900/40">
                  <span className="text-gray-500 font-bold">Suggested Fix: </span>
                  {f.suggested_fix}
                </div>
              )}

              {/* Concrete Evidence Box */}
              {f.verification_evidence && (
                <div className="p-3 rounded-lg bg-[#0c1017] border border-gray-800 text-xs font-mono">
                  <span className="text-emerald-400 font-bold">Verification Evidence: </span>
                  <span className="text-gray-300">{f.verification_evidence}</span>
                </div>
              )}

              {/* Auditor notes */}
              {f.manual_notes && (
                <div className="p-2.5 rounded bg-amber-950/20 border border-amber-900/40 text-xs font-mono text-amber-300">
                  <span className="font-bold">Human Auditor Note: </span>
                  {f.manual_notes}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Manual Audit Modal */}
      {editingFinding && (
        <Modal
          isOpen={true}
          onClose={() => setEditingFinding(null)}
          title={`Manual Audit: ${editingFinding.title}`}
        >
          <div className="space-y-4 font-mono text-xs">
            <div>
              <label className="block text-gray-400 uppercase text-[11px] mb-1">
                Verification Status
              </label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as VerificationStatus)}
                className="w-full bg-[#161b28] border border-gray-700 rounded-lg p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="confirmed">CONFIRMED (True Positive with proof)</option>
                <option value="false_positive">FALSE POSITIVE (Disproven / Hallucination)</option>
                <option value="duplicate">DUPLICATE (Overlaps another finding)</option>
                <option value="unverified">UNVERIFIED (Inconclusive / Subjective)</option>
              </select>
            </div>

            <div>
              <label className="block text-gray-400 uppercase text-[11px] mb-1">
                Supporting Verification Evidence
              </label>
              <textarea
                rows={3}
                value={overrideEvidence}
                onChange={(e) => setOverrideEvidence(e.target.value)}
                placeholder="Paste code evidence, AST node reference, or test reproduction proof..."
                className="w-full bg-[#161b28] border border-gray-700 rounded-lg p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
              />
            </div>

            <div>
              <label className="block text-gray-400 uppercase text-[11px] mb-1">
                Auditor Rationale & Notes
              </label>
              <textarea
                rows={3}
                value={auditNotes}
                onChange={(e) => setAuditNotes(e.target.value)}
                placeholder="Explain why this finding is confirmed or marked false positive..."
                className="w-full bg-[#161b28] border border-gray-700 rounded-lg p-2.5 text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
              />
            </div>

            <div className="flex justify-end space-x-3 pt-3 border-t border-gray-800">
              <button
                type="button"
                onClick={() => setEditingFinding(null)}
                className="px-4 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveAudit}
                disabled={isSaving}
                className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold disabled:opacity-50"
              >
                {isSaving ? 'Saving...' : 'Save Audit Decision'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
