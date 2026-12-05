export type FindingSeverity = 'critical' | 'high' | 'medium' | 'low' | 'info';
export type FindingCategory = 'security' | 'bug' | 'quality' | 'performance' | 'style';
export type VerificationStatus = 'confirmed' | 'false_positive' | 'unverified' | 'duplicate';

export interface ChangedFile {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  patch: string;
  new_content?: string;
}

export interface GroundTruthFinding {
  id: string;
  file_path: string;
  line_number: number;
  title: string;
  description: string;
  category: FindingCategory;
  severity: FindingSeverity;
  cwe_id?: string;
}

export interface PullRequest {
  id: string;
  repo_url: string;
  url?: string;
  repo_owner: string;
  repo_name: string;
  pr_number: number;
  title: string;
  description: string;
  author: string;
  base_branch: string;
  head_branch: string;
  diff_content: string;
  changed_files: ChangedFile[];
  ground_truth_findings: GroundTruthFinding[];
  is_demonstration?: boolean;
  created_at: string;
}

export interface ReviewerConfig {
  id: string;
  name: string;
  role_description: string;
  description?: string;
  focus_areas: string[];
  system_prompt: string;
  model_name: string;
  temperature: number;
  max_tokens?: number;
  enabled: boolean;
  color: string;
}

export interface Finding {
  id: string;
  benchmark_run_id: string;
  reviewer_id: string;
  reviewer_name: string;
  file_path: string;
  line_number: number;
  end_line?: number;
  code_snippet?: string;
  evidence_snippet?: string;
  title: string;
  description: string;
  severity: FindingSeverity;
  category: FindingCategory;
  suggested_fix?: string;
  confidence: number;
  verification_status: VerificationStatus;
  verification_evidence?: string;
  verification_method?: string;
  duplicate_of_id?: string;
  manual_notes?: string;
}

export interface ReviewerMetrics {
  reviewer_id: string;
  reviewer_name: string;
  total_findings: number;
  confirmed_count: number;
  true_positive_count?: number;
  false_positive_count: number;
  false_negative_count?: number;
  duplicate_count: number;
  unverified_count: number;
  precision: number;
  recall?: number;
  f1_score?: number;
  execution_time_seconds: number;
  has_ground_truth: boolean;
  severity_breakdown: Record<string, number>;
  category_breakdown: Record<string, number>;
}

export interface BenchmarkOverallMetrics {
  total_reviewers: number;
  total_findings: number;
  total_confirmed: number;
  total_false_positives: number;
  total_duplicates: number;
  total_unverified: number;
  average_precision: number;
  average_recall?: number;
  average_f1_score?: number;
  average_execution_time_seconds: number;
  fastest_reviewer?: string;
  highest_precision_reviewer?: string;
}

export interface BenchmarkRun {
  id: string;
  pr_id: string;
  repo_url: string;
  repo_owner?: string;
  repo_name?: string;
  pr_number: number;
  pr_title: string;
  created_at: string;
  reviewers_executed?: string[];
  execution_times?: Record<string, number>;
  findings: Finding[];
  reviewer_metrics: Record<string, ReviewerMetrics>;
  overall_metrics: BenchmarkOverallMetrics;
  ground_truth_count: number;
  is_demonstration?: boolean;
}

export interface ProoflineFeedbackItem {
  id: string;
  pr_or_commit: string;
  file_path: string;
  line_number: number;
  category: string;
  severity: string;
  proofline_feedback: string;
  decision: 'accepted' | 'rejected';
  reasoning: string;
  code_changes_made: string;
  validation_results: string;
  created_at: string;
}
