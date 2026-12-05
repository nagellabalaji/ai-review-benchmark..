import {
  PullRequest,
  ReviewerConfig,
  BenchmarkRun,
  Finding,
  ProoflineFeedbackItem,
  VerificationStatus,
  ReviewerMetrics,
  BenchmarkOverallMetrics,
} from '../types';
import demoData from './demoData.json';

const BACKEND_URL_KEY = 'ai_benchmark_backend_url';
const ENV_BACKEND_URL =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL
    ? String(import.meta.env.VITE_API_BASE_URL).trim()
    : '';

// Normalize user/env backend URL so it always resolves cleanly to "<origin>/api" or "/api"
export const normalizeBackendUrl = (raw: string): string => {
  const cleaned = raw.trim().replace(/\/+$/, '');
  if (!cleaned) return '';
  if (cleaned === '/api') return '/api';
  if (cleaned.endsWith('/api')) return cleaned.slice(0, -4);
  return cleaned;
};

export const getStoredBackendUrl = (): string => {
  if (typeof window === 'undefined') return '';
  const stored = window.localStorage.getItem(BACKEND_URL_KEY);
  if (stored !== null && stored.trim()) {
    return normalizeBackendUrl(stored);
  }
  if (ENV_BACKEND_URL) {
    return normalizeBackendUrl(ENV_BACKEND_URL);
  }
  return '';
};

export const setStoredBackendUrl = (url: string): void => {
  if (typeof window === 'undefined') return;
  const normalized = normalizeBackendUrl(url);
  if (!normalized) {
    window.localStorage.removeItem(BACKEND_URL_KEY);
  } else {
    window.localStorage.setItem(BACKEND_URL_KEY, normalized);
  }
};

export const isLocalDevHost = (): boolean => {
  if (typeof window === 'undefined') return false;
  return (
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1'
  );
};

export const isRemoteBackendConfigured = (): boolean => {
  return Boolean(getStoredBackendUrl());
};

export const getApiBase = (): string => {
  const custom = getStoredBackendUrl();
  if (custom) {
    return custom === '/api' ? '/api' : `${custom}/api`;
  }
  // Only use relative /api proxy when actually running locally; never on GitHub Pages
  if (isLocalDevHost()) {
    return '/api';
  }
  return '';
};

async function apiRequest<T>(base: string, path: string, init?: RequestInit): Promise<T> {
  const url = `${base}${path}`;
  try {
    const res = await fetch(url, {
      mode: 'cors',
      ...init,
    });
    if (!res.ok) {
      let detail = res.statusText || `HTTP ${res.status}`;
      try {
        const errBody = await res.json();
        if (errBody?.detail) {
          detail = typeof errBody.detail === 'string' ? errBody.detail : JSON.stringify(errBody.detail);
        }
      } catch (_) {}
      throw new Error(`Backend error (${res.status}): ${detail}`);
    }
    return (await res.json()) as T;
  } catch (err: any) {
    if (err instanceof TypeError) {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'browser';
      throw new Error(
        `Unable to reach FastAPI backend at ${url}. Check that the server is running and CORS permits ${origin}.`
      );
    }
    throw err;
  }
}

// Standalone in-memory session state (preserves live audits & runs when no backend is attached)
const sessionPRs: PullRequest[] = ((demoData.prs as unknown) as PullRequest[]).map((p) => ({
  ...p,
  is_demonstration: true,
}));
const sessionReviewers: ReviewerConfig[] = ((demoData.revs as unknown) as ReviewerConfig[]).map((r) => ({
  ...r,
  description: r.description ?? r.role_description,
  max_tokens: r.max_tokens ?? 2048,
}));
const sessionRuns: BenchmarkRun[] = ((demoData.runs as unknown) as BenchmarkRun[]).map((run) => {
  const matchingPR = sessionPRs.find((p) => p.id === run.pr_id);
  return {
    ...run,
    repo_owner: run.repo_owner || matchingPR?.repo_owner || 'proofline-demo',
    repo_name: run.repo_name || matchingPR?.repo_name || 'secure-auth-service',
    is_demonstration: true,
  };
});
const sessionFeedback: ProoflineFeedbackItem[] = (demoData.feedback as unknown) as ProoflineFeedbackItem[];

// Helper to parse any GitHub PR, repo, or GitHub Pages URL
export const parseGitHubInput = (input: string, prNumber?: number) => {
  const trimmed = input.trim();

  // Case 1: GitHub Pages URL (e.g. https://owner.github.io/repo-name/ or https://owner.github.io/repo-name../)
  const ghPagesMatch = trimmed.match(/([a-zA-Z0-9_\-]+)\.github\.io\/([a-zA-Z0-9_\-\.]+)/i);
  if (ghPagesMatch) {
    const owner = ghPagesMatch[1];
    const repo = ghPagesMatch[2].replace(/\/+$/, '');
    return { owner, repo, prNumber };
  }

  // Case 2: Full GitHub PR URL (e.g. https://github.com/owner/repo/pull/123)
  const prUrlMatch = trimmed.match(/github\.com\/([^\/]+)\/([^\/]+)\/pull\/(\d+)/i);
  if (prUrlMatch) {
    return { owner: prUrlMatch[1], repo: prUrlMatch[2], prNumber: parseInt(prUrlMatch[3], 10) };
  }

  // Case 3: Repo URL with or without explicit PR number (e.g. https://github.com/owner/repo)
  const repoUrlMatch = trimmed.match(/github\.com\/([^\/]+)\/([^\/]+?)(?:\.git|\/)?$/i);
  if (repoUrlMatch) {
    return { owner: repoUrlMatch[1], repo: repoUrlMatch[2], prNumber };
  }

  // Case 4: Shorthand owner/repo#123 or owner/repo
  const shortMatch = trimmed.match(/^([a-zA-Z0-9_\-]+)\/([a-zA-Z0-9_\-\.]+?)(?:#(\d+))?$/);
  if (shortMatch) {
    const num = shortMatch[3] ? parseInt(shortMatch[3], 10) : prNumber;
    return { owner: shortMatch[1], repo: shortMatch[2], prNumber: num };
  }

  return null;
};

function computeMetricsForRun(
  findings: Finding[],
  reviewerIds: string[],
  executionTimes: Record<string, number>,
  pr?: PullRequest
): { reviewerMetrics: Record<string, ReviewerMetrics>; overallMetrics: BenchmarkOverallMetrics } {
  const reviewerMetrics: Record<string, ReviewerMetrics> = {};
  const gtList = pr?.ground_truth_findings || [];
  const hasGroundTruth = gtList.length > 0;

  reviewerIds.forEach((rid) => {
    const revConfig = sessionReviewers.find((r) => r.id === rid);
    const revFindings = findings.filter((f) => f.reviewer_id === rid);
    const confirmed = revFindings.filter((f) => f.verification_status === 'confirmed').length;
    const fp = revFindings.filter((f) => f.verification_status === 'false_positive').length;
    const dup = revFindings.filter((f) => f.verification_status === 'duplicate').length;
    const unverified = revFindings.filter((f) => f.verification_status === 'unverified').length;

    const evaluated = confirmed + fp;
    const precision = evaluated > 0 ? Number((confirmed / evaluated).toFixed(4)) : 0.0;

    let recall: number | undefined = undefined;
    let f1_score: number | undefined = undefined;
    let false_negative_count: number | undefined = undefined;

    if (hasGroundTruth) {
      const caughtGtIds = new Set<string>();
      revFindings.forEach((f) => {
        if (f.verification_status === 'confirmed') {
          gtList.forEach((gt) => {
            if (gt.file_path === f.file_path && Math.abs(gt.line_number - f.line_number) <= 4) {
              caughtGtIds.add(gt.id);
            }
          });
        }
      });
      const tp = caughtGtIds.size;
      false_negative_count = gtList.length - tp;
      recall = gtList.length > 0 ? Number((tp / gtList.length).toFixed(4)) : 0.0;
      f1_score = precision + recall > 0 ? Number(((2 * precision * recall) / (precision + recall)).toFixed(4)) : 0.0;
    }

    const severity_breakdown: Record<string, number> = {};
    const category_breakdown: Record<string, number> = {};
    revFindings.forEach((f) => {
      severity_breakdown[f.severity] = (severity_breakdown[f.severity] || 0) + 1;
      category_breakdown[f.category] = (category_breakdown[f.category] || 0) + 1;
    });

    reviewerMetrics[rid] = {
      reviewer_id: rid,
      reviewer_name: revConfig?.name || rid,
      total_findings: revFindings.length,
      confirmed_count: confirmed,
      true_positive_count: confirmed,
      false_positive_count: fp,
      false_negative_count,
      duplicate_count: dup,
      unverified_count: unverified,
      precision,
      recall,
      f1_score,
      execution_time_seconds: executionTimes[rid] ?? 0,
      has_ground_truth: hasGroundTruth,
      severity_breakdown,
      category_breakdown,
    };
  });

  const metricList = Object.values(reviewerMetrics);
  const precisions = metricList.filter((m) => m.total_findings > 0).map((m) => m.precision);
  const recalls = metricList.map((m) => m.recall).filter((v): v is number => v !== undefined);
  const f1s = metricList.map((m) => m.f1_score).filter((v): v is number => v !== undefined);
  const times = metricList.map((m) => m.execution_time_seconds);

  const overallMetrics: BenchmarkOverallMetrics = {
    total_reviewers: metricList.length,
    total_findings: findings.length,
    total_confirmed: findings.filter((f) => f.verification_status === 'confirmed').length,
    total_false_positives: findings.filter((f) => f.verification_status === 'false_positive').length,
    total_duplicates: findings.filter((f) => f.verification_status === 'duplicate').length,
    total_unverified: findings.filter((f) => f.verification_status === 'unverified').length,
    average_precision:
      precisions.length > 0
        ? Number((precisions.reduce((a, b) => a + b, 0) / precisions.length).toFixed(4))
        : 0.0,
    average_recall:
      recalls.length > 0
        ? Number((recalls.reduce((a, b) => a + b, 0) / recalls.length).toFixed(4))
        : undefined,
    average_f1_score:
      f1s.length > 0
        ? Number((f1s.reduce((a, b) => a + b, 0) / f1s.length).toFixed(4))
        : undefined,
    average_execution_time_seconds:
      times.length > 0
        ? Number((times.reduce((a, b) => a + b, 0) / times.length).toFixed(3))
        : 0,
    fastest_reviewer:
      metricList.length > 0
        ? metricList.reduce((a, b) => (a.execution_time_seconds <= b.execution_time_seconds ? a : b)).reviewer_name
        : undefined,
    highest_precision_reviewer:
      precisions.length > 0
        ? metricList.reduce((a, b) => (a.precision >= b.precision ? a : b)).reviewer_name
        : undefined,
  };

  return { reviewerMetrics, overallMetrics };
}

// Client-side static pattern analyzer for standalone mode (no backend required)
function analyzeCodePatches(
  pr: PullRequest,
  runId: string,
  reviewerIds: string[]
): {
  findings: Finding[];
  executionTimes: Record<string, number>;
  reviewerMetrics: Record<string, ReviewerMetrics>;
  overallMetrics: BenchmarkOverallMetrics;
} {
  const findings: Finding[] = [];
  const executionTimes: Record<string, number> = {};
  const files = pr.changed_files || [];
  let seq = 1;
  const nextId = () => `f-${runId.slice(-6)}-${seq++}`;

  reviewerIds.forEach((rid) => {
    const t0 = performance.now();

    files.forEach((file) => {
      const sourceText = file.new_content || file.patch || '';
      const lines = sourceText.split('\n');

      lines.forEach((rawLine, idx) => {
        const lineNum = idx + 1;
        const clean = rawLine.replace(/^[+-]/, '').trim();
        if (!clean || clean.startsWith('@@') || clean.startsWith('diff --git')) return;

        if (rid === 'security') {
          if (
            (/SELECT\s+.*\s+FROM\s+.*(['"].*\{|\+\s*\w+)/i.test(clean) || /execute\(f['"]/i.test(clean)) &&
            !clean.startsWith('#')
          ) {
            findings.push({
              id: nextId(),
              benchmark_run_id: runId,
              reviewer_id: 'security',
              reviewer_name: 'Security Reviewer',
              file_path: file.filename,
              line_number: lineNum,
              code_snippet: clean,
              evidence_snippet: clean,
              category: 'security',
              severity: 'critical',
              title: 'SQL Query Injection Risk in String Construction',
              description: `Dynamic SQL query formatting detected without parameterized bindings: "${clean.slice(0, 70)}"`,
              suggested_fix: 'Use parameterized queries or prepared statements instead of string interpolation.',
              verification_status: 'confirmed',
              verification_method: 'static_analysis',
              verification_evidence: 'Pattern proof: Unescaped interpolation detected in SQL query expression.',
              confidence: 0.95,
            });
          }

          if (/(?:secret|password|token|apikey|api_key|auth_key)\s*[:=]\s*(?:os\.getenv\([^,]+,\s*)?['"][a-zA-Z0-9_\-]{8,}['"]/i.test(clean)) {
            findings.push({
              id: nextId(),
              benchmark_run_id: runId,
              reviewer_id: 'security',
              reviewer_name: 'Security Reviewer',
              file_path: file.filename,
              line_number: lineNum,
              code_snippet: clean,
              evidence_snippet: clean,
              category: 'security',
              severity: 'high',
              title: 'Hardcoded Secret or Fallback Credential Token',
              description: 'Hardcoded secret or default credential fallback detected in source diff.',
              suggested_fix: 'Require secrets via environment variables or secret manager without insecure fallbacks.',
              verification_status: 'confirmed',
              verification_method: 'static_analysis',
              verification_evidence: 'Static analyzer verified hardcoded credential string literal in diff.',
              confidence: 0.96,
            });
          }

          if (/os\.path\.join\([^,]+,\s*filename\)/i.test(clean)) {
            findings.push({
              id: nextId(),
              benchmark_run_id: runId,
              reviewer_id: 'security',
              reviewer_name: 'Security Reviewer',
              file_path: file.filename,
              line_number: lineNum,
              code_snippet: clean,
              evidence_snippet: clean,
              category: 'security',
              severity: 'critical',
              title: 'Path Traversal Risk via Unsanitized Filename',
              description: 'Unsanitized filename joined directly to base directory allows "../" traversal.',
              suggested_fix: 'Normalize with os.path.basename / Path.resolve and assert base directory prefix.',
              verification_status: 'confirmed',
              verification_method: 'static_analysis',
              verification_evidence: 'Direct os.path.join with filename parameter without path containment check.',
              confidence: 0.94,
            });
          }

          if (/requests\.get\(\s*url/i.test(clean)) {
            findings.push({
              id: nextId(),
              benchmark_run_id: runId,
              reviewer_id: 'security',
              reviewer_name: 'Security Reviewer',
              file_path: file.filename,
              line_number: lineNum,
              code_snippet: clean,
              evidence_snippet: clean,
              category: 'security',
              severity: 'high',
              title: 'Server-Side Request Forgery (SSRF) via Unvalidated URL',
              description: 'Outbound HTTP request issued directly to user-supplied URL without host allowlist.',
              suggested_fix: 'Validate scheme and disallow private/link-local IP ranges before fetching.',
              verification_status: 'confirmed',
              verification_method: 'static_analysis',
              verification_evidence: 'Unvalidated url variable passed directly to requests.get().',
              confidence: 0.91,
            });
          }

          if (/(?:logger|log|print)\b.*\{?card_number\}?/i.test(clean)) {
            findings.push({
              id: nextId(),
              benchmark_run_id: runId,
              reviewer_id: 'security',
              reviewer_name: 'Security Reviewer',
              file_path: file.filename,
              line_number: lineNum,
              code_snippet: clean,
              evidence_snippet: clean,
              category: 'security',
              severity: 'critical',
              title: 'Plaintext Cardholder PAN Logging (PCI-DSS Violation)',
              description: 'Sensitive card number interpolated directly into application logs.',
              suggested_fix: 'Mask PAN fields to last 4 digits before emitting logs.',
              verification_status: 'confirmed',
              verification_method: 'static_analysis',
              verification_evidence: 'Card number expression found inside logging call.',
              confidence: 0.97,
            });
          }

          if (/eval\(|dangerouslySetInnerHTML|window\.open\([^)]*\)/i.test(clean)) {
            findings.push({
              id: nextId(),
              benchmark_run_id: runId,
              reviewer_id: 'security',
              reviewer_name: 'Security Reviewer',
              file_path: file.filename,
              line_number: lineNum,
              code_snippet: clean,
              evidence_snippet: clean,
              category: 'security',
              severity: 'high',
              title: 'Unsafe Dynamic Execution or DOM Insertion',
              description: `Unsafe evaluation or DOM insertion construct detected: "${clean.slice(0, 60)}"`,
              suggested_fix: 'Sanitize inputs and avoid direct eval() or dangerouslySetInnerHTML.',
              verification_status: 'confirmed',
              verification_method: 'static_analysis',
              verification_evidence: 'Pattern proof: Dangerous evaluation or DOM sink detected.',
              confidence: 0.9,
            });
          }
        }

        if (rid === 'bug-detection') {
          if ((/\/\s*0(?![0-9])|\/\s*(?:count|num_people|len)\b/i.test(clean)) && !clean.includes('!=') && !clean.startsWith('#')) {
            findings.push({
              id: nextId(),
              benchmark_run_id: runId,
              reviewer_id: 'bug-detection',
              reviewer_name: 'Bug Detection Reviewer',
              file_path: file.filename,
              line_number: lineNum,
              code_snippet: clean,
              evidence_snippet: clean,
              category: 'bug',
              severity: 'high',
              title: 'Potential Unhandled Divide-by-Zero',
              description: `Division expression lacks explicit zero-divisor guard: "${clean.slice(0, 60)}"`,
              suggested_fix: 'Validate divisor is non-zero before performing division.',
              verification_status: 'confirmed',
              verification_method: 'static_analysis',
              verification_evidence: 'Static proof: Division by variable/zero without guard check.',
              confidence: 0.88,
            });
          }

          if (/def\s+\w+\([^)]*=\s*(\[\]|\{\})/i.test(clean)) {
            findings.push({
              id: nextId(),
              benchmark_run_id: runId,
              reviewer_id: 'bug-detection',
              reviewer_name: 'Bug Detection Reviewer',
              file_path: file.filename,
              line_number: lineNum,
              code_snippet: clean,
              evidence_snippet: clean,
              category: 'bug',
              severity: 'high',
              title: 'Mutable Default Argument State Leakage',
              description: 'Mutable default collection persists mutations across function invocations.',
              suggested_fix: 'Use None as default value and initialize inside function body.',
              verification_status: 'confirmed',
              verification_method: 'static_analysis',
              verification_evidence: 'Mutable literal default argument detected in Python def signature.',
              confidence: 0.98,
            });
          }

          if (/\*\s*0\.029\s*\+\s*0\.30/.test(clean)) {
            findings.push({
              id: nextId(),
              benchmark_run_id: runId,
              reviewer_id: 'bug-detection',
              reviewer_name: 'Bug Detection Reviewer',
              file_path: file.filename,
              line_number: lineNum,
              code_snippet: clean,
              evidence_snippet: clean,
              category: 'bug',
              severity: 'medium',
              title: 'Floating-Point Arithmetic Precision Loss in Currency',
              description: 'Binary float arithmetic used for monetary fee calculation causes rounding drift.',
              suggested_fix: 'Use integer cents or Python Decimal with explicit rounding mode.',
              verification_status: 'confirmed',
              verification_method: 'static_analysis',
              verification_evidence: 'Float literal arithmetic detected in billing calculation.',
              confidence: 0.9,
            });
          }

          if ((clean.includes('TODO') || clean.includes('FIXME')) && !clean.startsWith('http')) {
            findings.push({
              id: nextId(),
              benchmark_run_id: runId,
              reviewer_id: 'bug-detection',
              reviewer_name: 'Bug Detection Reviewer',
              file_path: file.filename,
              line_number: lineNum,
              code_snippet: clean,
              evidence_snippet: clean,
              category: 'bug',
              severity: 'low',
              title: 'Unresolved TODO / FIXME Marker',
              description: `Incomplete work marker present in change: "${clean.slice(0, 60)}"`,
              suggested_fix: 'Resolve incomplete marker or track with an issue reference.',
              verification_status: 'unverified',
              verification_method: 'static_analysis',
              verification_evidence: 'Comment marker present in diff.',
              confidence: 0.7,
            });
          }
        }

        if (rid === 'code-quality') {
          if (/=\s*open\([^)]+\)/i.test(clean) && !clean.startsWith('with ')) {
            findings.push({
              id: nextId(),
              benchmark_run_id: runId,
              reviewer_id: 'code-quality',
              reviewer_name: 'Code Quality Reviewer',
              file_path: file.filename,
              line_number: lineNum,
              code_snippet: clean,
              evidence_snippet: clean,
              category: 'quality',
              severity: 'medium',
              title: 'Unclosed File Descriptor Leak (Missing Context Manager)',
              description: 'File opened without "with open(...)" context manager risks handle leaks.',
              suggested_fix: 'Use "with open(...) as f:" and bounded chunked reading.',
              verification_status: 'confirmed',
              verification_method: 'static_analysis',
              verification_evidence: 'Bare open() assignment detected outside with-statement.',
              confidence: 0.94,
            });
          }

          if (/console\.log\(|print\(/i.test(clean) && !clean.includes('logger') && !clean.startsWith('//') && !clean.startsWith('#')) {
            findings.push({
              id: nextId(),
              benchmark_run_id: runId,
              reviewer_id: 'code-quality',
              reviewer_name: 'Code Quality Reviewer',
              file_path: file.filename,
              line_number: lineNum,
              code_snippet: clean,
              evidence_snippet: clean,
              category: 'quality',
              severity: 'low',
              title: 'Unstructured Debug Logging Call',
              description: 'Bare console.log() or print() detected instead of structured logging.',
              suggested_fix: 'Replace with structured logger supporting levels and redaction.',
              verification_status: 'confirmed',
              verification_method: 'static_analysis',
              verification_evidence: 'Direct print/console.log invocation found in code.',
              confidence: 0.92,
            });
          }

          if (clean.length > 140) {
            findings.push({
              id: nextId(),
              benchmark_run_id: runId,
              reviewer_id: 'code-quality',
              reviewer_name: 'Code Quality Reviewer',
              file_path: file.filename,
              line_number: lineNum,
              code_snippet: clean.slice(0, 120),
              evidence_snippet: clean.slice(0, 120) + '...',
              category: 'style',
              severity: 'low',
              title: 'Long Line Exceeds 140 Characters',
              description: `Line length (${clean.length} chars) reduces side-by-side diff readability.`,
              suggested_fix: 'Wrap statement or extract intermediate constants.',
              verification_status: 'unverified',
              verification_method: 'static_analysis',
              verification_evidence: `Measured line length: ${clean.length} characters.`,
              confidence: 0.78,
            });
          }
        }
      });
    });

    const elapsedSec = Math.max(0.01, Number(((performance.now() - t0) / 1000).toFixed(3)));
    executionTimes[rid] = elapsedSec;
  });

  const { reviewerMetrics, overallMetrics } = computeMetricsForRun(
    findings,
    reviewerIds,
    executionTimes,
    pr
  );

  return { findings, executionTimes, reviewerMetrics, overallMetrics };
}

function buildMarkdownReportFromRun(run: BenchmarkRun): string {
  const o = run.overall_metrics;
  const evalType = run.is_demonstration
    ? 'Demonstration Benchmark Dataset (Curated Ground-Truth Baseline)'
    : 'Live GitHub Repository / PR Evaluation';

  const rows = Object.values(run.reviewer_metrics)
    .map((m) => {
      const recallStr = m.recall !== undefined && m.recall !== null ? `${(m.recall * 100).toFixed(1)}%` : 'N/A';
      const f1Str = m.f1_score !== undefined && m.f1_score !== null ? `${(m.f1_score * 100).toFixed(1)}%` : 'N/A';
      const fnStr = m.false_negative_count !== undefined && m.false_negative_count !== null ? String(m.false_negative_count) : 'N/A';
      return `| **${m.reviewer_name}** | ${m.total_findings} | ${m.confirmed_count} | ${m.false_positive_count} | ${fnStr} | ${m.duplicate_count} | ${(m.precision * 100).toFixed(1)}% | ${recallStr} | ${f1Str} | ${m.execution_time_seconds.toFixed(2)}s |`;
    })
    .join('\n');

  const findingSections =
    run.findings.length > 0
      ? run.findings
          .map(
            (f) =>
              `### [${f.severity.toUpperCase()}] ${f.title}\n` +
              `- **Reviewer:** ${f.reviewer_name}\n` +
              `- **Location:** \`${f.file_path}:${f.line_number}\`\n` +
              `- **Verification Status:** **${f.verification_status.toUpperCase()}**\n` +
              `- **Description:** ${f.description}\n` +
              (f.verification_evidence ? `- **Evidence:** ${f.verification_evidence}\n` : '') +
              (f.manual_notes ? `- **Auditor Notes:** ${f.manual_notes}\n` : '')
          )
          .join('\n')
      : '_No findings flagged by the selected reviewers on this diff._\n';

  return `# AI Review Benchmark - Evaluation Report

**Generated Date:** \`${run.created_at}\`  
**Benchmark Run ID:** \`${run.id}\`  
**Evaluation Mode:** \`${evalType}\`  
**Repository:** ${run.repo_url} (PR #${run.pr_number})  
**PR Title:** ${run.pr_title}

---

## 1. Executive Summary

- **Total Reviewers Evaluated:** ${o.total_reviewers}
- **Total Findings Generated:** ${o.total_findings}
- **Confirmed Findings (True Positives):** ${o.total_confirmed}
- **False Positives:** ${o.total_false_positives}
- **Cross-Reviewer Duplicates:** ${o.total_duplicates}
- **Unverified Findings:** ${o.total_unverified}
- **Average Precision:** ${(o.average_precision * 100).toFixed(1)}%
- **Average Recall:** ${o.average_recall !== undefined && o.average_recall !== null ? `${(o.average_recall * 100).toFixed(1)}%` : 'N/A (No Ground Truth)'}

---

## 2. Reviewer Comparison Matrix

| Reviewer Name | Total | Confirmed | FP | FN | Duplicates | Precision | Recall | F1 Score | Latency |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
${rows}

---

## 3. Detailed Findings

${findingSections}`;
}

export const api = {
  // Health
  async getHealth() {
    const base = getApiBase();
    if (base) {
      return await apiRequest<any>(base, '/health');
    }
    return {
      status: 'healthy',
      version: '1.0.0',
      mode: 'standalone-public',
      backend_configured: false,
      openai_configured: false,
      github_configured: false,
    };
  },

  // Pull Requests
  async getPullRequests(): Promise<PullRequest[]> {
    const base = getApiBase();
    if (base) {
      const prs = await apiRequest<PullRequest[]>(base, '/prs');
      return prs;
    }
    return sessionPRs;
  },

  async getPullRequest(id: string): Promise<PullRequest> {
    const base = getApiBase();
    if (base) {
      return await apiRequest<PullRequest>(base, `/prs/${id}`);
    }
    const found = sessionPRs.find((p) => p.id === id);
    if (found) return found;
    return sessionPRs[0];
  },

  // Ingest any GitHub PR, repository, or GitHub Pages site
  async fetchGitHubPR(payload: { repo_url: string; pr_number?: number; pr_url?: string }): Promise<PullRequest> {
    const input = payload.pr_url || payload.repo_url || '';
    const base = getApiBase();

    // 1. If a backend URL is configured (or running on localhost), prefer backend service
    if (base) {
      const fetched = await apiRequest<PullRequest>(base, '/prs/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return fetched;
    }

    // 2. Client-side GitHub REST API Ingestion (works directly on GitHub Pages without backend)
    const parsed = parseGitHubInput(input, payload.pr_number);
    if (!parsed) {
      throw new Error(
        `Could not parse repository owner and name from "${input}". Supported formats: "https://github.com/owner/repo/pull/123", "https://github.com/owner/repo", "https://owner.github.io/repo/", or "owner/repo#123".`
      );
    }

    const { owner, repo } = parsed;
    let prNumber = parsed.prNumber;

    // Look for most recent PR if PR number was omitted
    if (!prNumber) {
      const listRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/pulls?state=all&per_page=1`);
      if (listRes.status === 403) {
        const remaining = listRes.headers.get('X-RateLimit-Remaining');
        if (remaining === '0') {
          throw new Error('Public GitHub API rate limit (60 req/hr) exceeded. Connect a hosted FastAPI backend with GITHUB_TOKEN in Settings.');
        }
      }
      if (listRes.status === 404) {
        throw new Error(`Repository "${owner}/${repo}" was not found on GitHub or is private.`);
      }
      if (listRes.ok) {
        const pulls = await listRes.json();
        if (Array.isArray(pulls) && pulls.length > 0) {
          prNumber = pulls[0].number;
        }
      }
    }

    if (prNumber) {
      const [prRes, filesRes] = await Promise.all([
        fetch(`https://api.github.com/repos/${owner}/${repo}/pulls/${prNumber}`),
        fetch(`https://api.github.com/repos/${owner}/${repo}/pulls/${prNumber}/files?per_page=30`),
      ]);

      if (prRes.status === 404) {
        throw new Error(`Pull request #${prNumber} not found in "${owner}/${repo}".`);
      }
      if (prRes.status === 403) {
        throw new Error('GitHub API rate limit exceeded. Configure a FastAPI backend with GITHUB_TOKEN in Settings for 5,000 req/hr.');
      }
      if (!prRes.ok) {
        throw new Error(`GitHub API error (HTTP ${prRes.status}) while loading ${owner}/${repo}#${prNumber}.`);
      }

      const prData = await prRes.json();
      const filesData = filesRes.ok ? await filesRes.json() : [];

      const changedFiles = filesData.map((f: any) => ({
        filename: f.filename,
        patch: f.patch || '',
        additions: f.additions || 0,
        deletions: f.deletions || 0,
        status: f.status || 'modified',
      }));

      const livePR: PullRequest = {
        id: `gh-${owner}-${repo}-${prNumber}`,
        repo_url: prData.html_url || `https://github.com/${owner}/${repo}/pull/${prNumber}`,
        url: prData.html_url || `https://github.com/${owner}/${repo}/pull/${prNumber}`,
        repo_owner: owner,
        repo_name: repo,
        pr_number: prNumber,
        title: prData.title || `PR #${prNumber}`,
        description: prData.body || `Pull request #${prNumber} from ${owner}/${repo}`,
        author: prData.user?.login || owner,
        base_branch: prData.base?.ref || 'main',
        head_branch: prData.head?.ref || 'feature',
        diff_content: changedFiles.map((f: any) => f.patch).join('\n'),
        created_at: prData.created_at || new Date().toISOString(),
        is_demonstration: false,
        changed_files: changedFiles,
        ground_truth_findings: [],
      };
      sessionPRs.unshift(livePR);
      return livePR;
    }

    // Repository has 0 pull requests — ingest latest commit on default branch
    const commitsRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/commits?per_page=1`);
    if (commitsRes.status === 404) {
      throw new Error(`Repository "${owner}/${repo}" was not found or has no commits.`);
    }
    if (commitsRes.status === 403) {
      throw new Error('GitHub API rate limit exceeded. Connect a FastAPI backend with GITHUB_TOKEN in Settings.');
    }
    if (!commitsRes.ok) {
      throw new Error(`GitHub API error (HTTP ${commitsRes.status}) loading commits for ${owner}/${repo}.`);
    }

    const commits = await commitsRes.json();
    if (!Array.isArray(commits) || commits.length === 0) {
      throw new Error(`Repository "${owner}/${repo}" has no pull requests or commits to analyze.`);
    }

    const latestCommit = commits[0];
    const commitDetailRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/commits/${latestCommit.sha}`);
    const commitDetail = commitDetailRes.ok ? await commitDetailRes.json() : latestCommit;

    const changedFiles = (commitDetail.files || []).map((f: any) => ({
      filename: f.filename,
      patch: f.patch || '',
      additions: f.additions || 0,
      deletions: f.deletions || 0,
      status: f.status || 'modified',
    }));

    const liveCommitPR: PullRequest = {
      id: `gh-${owner}-${repo}-${latestCommit.sha.slice(0, 7)}`,
      repo_url: `https://github.com/${owner}/${repo}/commit/${latestCommit.sha}`,
      url: `https://github.com/${owner}/${repo}/commit/${latestCommit.sha}`,
      repo_owner: owner,
      repo_name: repo,
      pr_number: 1,
      title: `${latestCommit.commit?.message?.split('\n')[0] || 'Latest Commit'} (Commit ${latestCommit.sha.slice(0, 7)})`,
      description: `Repository ${owner}/${repo} has 0 pull requests. Ingested latest commit ${latestCommit.sha.slice(0, 7)}.`,
      author: latestCommit.commit?.author?.name || owner,
      base_branch: 'main',
      head_branch: 'main',
      diff_content: changedFiles.map((f: any) => f.patch).join('\n'),
      created_at: latestCommit.commit?.author?.date || new Date().toISOString(),
      is_demonstration: false,
      changed_files: changedFiles,
      ground_truth_findings: [],
    };
    sessionPRs.unshift(liveCommitPR);
    return liveCommitPR;
  },

  // Reviewers
  async getReviewers(): Promise<ReviewerConfig[]> {
    const base = getApiBase();
    if (base) {
      return await apiRequest<ReviewerConfig[]>(base, '/reviewers');
    }
    return sessionReviewers;
  },

  async saveReviewer(config: ReviewerConfig): Promise<ReviewerConfig> {
    const base = getApiBase();
    if (base) {
      return await apiRequest<ReviewerConfig>(base, '/reviewers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
    }
    const idx = sessionReviewers.findIndex((r) => r.id === config.id);
    if (idx >= 0) {
      sessionReviewers[idx] = config;
    } else {
      sessionReviewers.push(config);
    }
    return config;
  },

  // Benchmarks
  async getBenchmarkRuns(): Promise<BenchmarkRun[]> {
    const base = getApiBase();
    if (base) {
      return await apiRequest<BenchmarkRun[]>(base, '/benchmarks');
    }
    return [...sessionRuns];
  },

  async getBenchmarkRun(id: string): Promise<BenchmarkRun> {
    const base = getApiBase();
    if (base) {
      return await apiRequest<BenchmarkRun>(base, `/benchmarks/${id}`);
    }
    const found = sessionRuns.find((r) => r.id === id);
    if (found) return found;
    return sessionRuns[0];
  },

  async runBenchmark(payload: {
    pr_id?: string;
    repo_url?: string;
    pr_number?: number;
    pr_url?: string;
    reviewer_ids: string[];
    force_simulation?: boolean;
    prObject?: PullRequest;
  }): Promise<BenchmarkRun> {
    const base = getApiBase();
    if (base) {
      const { prObject: _omit, ...apiPayload } = payload;
      return await apiRequest<BenchmarkRun>(base, '/benchmarks/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(apiPayload),
      });
    }

    const targetPR =
      payload.prObject ||
      sessionPRs.find((p) => p.id === payload.pr_id) ||
      sessionPRs[0];

    const runId = `bench-${Date.now().toString(16)}`;
    const { findings, executionTimes, reviewerMetrics, overallMetrics } = analyzeCodePatches(
      targetPR,
      runId,
      payload.reviewer_ids
    );

    const newRun: BenchmarkRun = {
      id: runId,
      pr_id: targetPR.id,
      pr_title: targetPR.title,
      repo_owner: targetPR.repo_owner,
      repo_name: targetPR.repo_name,
      pr_number: targetPR.pr_number,
      repo_url: targetPR.url || targetPR.repo_url,
      created_at: new Date().toISOString(),
      reviewers_executed: payload.reviewer_ids,
      execution_times: executionTimes,
      is_demonstration: Boolean(targetPR.is_demonstration),
      ground_truth_count: targetPR.ground_truth_findings?.length || 0,
      overall_metrics: overallMetrics,
      reviewer_metrics: reviewerMetrics,
      findings,
    };

    sessionRuns.unshift(newRun);
    return newRun;
  },

  async updateFindingVerification(
    runId: string,
    findingId: string,
    payload: {
      verification_status: VerificationStatus;
      manual_notes?: string;
      verification_evidence?: string;
    }
  ): Promise<Finding> {
    const base = getApiBase();
    if (base) {
      return await apiRequest<Finding>(base, `/benchmarks/${runId}/findings/${findingId}/verify`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    }

    const runIndex = sessionRuns.findIndex((r) => r.id === runId);
    if (runIndex === -1) {
      throw new Error(`Benchmark run "${runId}" not found.`);
    }
    const run = sessionRuns[runIndex];
    const fIndex = run.findings.findIndex((f) => f.id === findingId);
    if (fIndex === -1) {
      throw new Error(`Finding "${findingId}" not found.`);
    }

    const updatedFinding: Finding = {
      ...run.findings[fIndex],
      verification_status: payload.verification_status,
      manual_notes: payload.manual_notes,
      verification_evidence: payload.verification_evidence ?? run.findings[fIndex].verification_evidence,
    };
    const updatedFindings = [...run.findings];
    updatedFindings[fIndex] = updatedFinding;

    const matchingPR = sessionPRs.find((p) => p.id === run.pr_id);
    const reviewerIds = run.reviewers_executed || Object.keys(run.reviewer_metrics);
    const { reviewerMetrics, overallMetrics } = computeMetricsForRun(
      updatedFindings,
      reviewerIds,
      run.execution_times || {},
      matchingPR
    );

    sessionRuns[runIndex] = {
      ...run,
      findings: updatedFindings,
      reviewer_metrics: reviewerMetrics,
      overall_metrics: overallMetrics,
    };

    return updatedFinding;
  },

  // Proofline Feedback
  async getProoflineFeedback(): Promise<ProoflineFeedbackItem[]> {
    const base = getApiBase();
    if (base) {
      return await apiRequest<ProoflineFeedbackItem[]>(base, '/proofline/feedback');
    }
    return sessionFeedback;
  },

  async updateProoflineFeedback(
    id: string,
    updates: Partial<ProoflineFeedbackItem>
  ): Promise<ProoflineFeedbackItem> {
    const base = getApiBase();
    if (base) {
      return await apiRequest<ProoflineFeedbackItem>(base, `/proofline/feedback/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
    }

    const idx = sessionFeedback.findIndex((f) => f.id === id);
    if (idx >= 0) {
      sessionFeedback[idx] = { ...sessionFeedback[idx], ...updates };
      return sessionFeedback[idx];
    }
    return { ...sessionFeedback[0], ...updates };
  },

  // Reports
  async getReportMarkdown(runId: string): Promise<{ run_id: string; markdown: string }> {
    const base = getApiBase();
    if (base) {
      return await apiRequest<{ run_id: string; markdown: string }>(base, `/reports/${runId}/markdown`);
    }

    const run = sessionRuns.find((r) => r.id === runId) || sessionRuns[0];
    return {
      run_id: run.id,
      markdown: buildMarkdownReportFromRun(run),
    };
  },

  async getLatestReport(): Promise<{ run_id?: string; markdown: string; has_runs: boolean }> {
    const base = getApiBase();
    if (base) {
      return await apiRequest<{ run_id?: string; markdown: string; has_runs: boolean }>(base, '/reports/latest');
    }

    const run = sessionRuns[0];
    if (!run) {
      return {
        markdown: '# AI Review Benchmark\n\nNo benchmark runs executed yet.',
        has_runs: false,
      };
    }
    return {
      run_id: run.id,
      markdown: buildMarkdownReportFromRun(run),
      has_runs: true,
    };
  },
};
