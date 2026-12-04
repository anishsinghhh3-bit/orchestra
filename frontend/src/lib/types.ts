export type Stage =
  | "research"
  | "planning"
  | "design"
  | "engineering"
  | "qa"
  | "delivery";

export interface CompetitorInsight {
  name: string;
  category: string;
  strengths: string[];
  weaknesses: string[];
}

export interface ResearchDocument {
  product_title: string;
  summary: string;
  target_users: string[];
  user_problems: string[];
  competitors: CompetitorInsight[];
  necessary_features: string[];
  user_expectations: string[];
  opportunities: string[];
  verified_information: string[];
  assumptions: string[];
  recommendations: string[];
  model_used: string;
  tokens_used: number;
  approved: boolean;
}

export interface FeatureItem {
  id: string;
  name: string;
  description: string;
  priority: "core" | "secondary";
  acceptance_criteria: string[];
}

export interface UserJourney {
  name: string;
  actor: string;
  steps: string[];
}

export interface PageRouteSpec {
  route: string;
  title: string;
  purpose: string;
  key_components: string[];
}

export interface DatabaseTableSpec {
  table_name: string;
  purpose: string;
  columns: string[];
  rls_policy: string;
}

export interface RolePermissionSpec {
  role: string;
  capabilities: string[];
  restrictions: string[];
}

export interface ProductSpecification {
  core_features: FeatureItem[];
  secondary_features: FeatureItem[];
  user_journeys: UserJourney[];
  page_structure: PageRouteSpec[];
  navigation_model: string;
  architecture_summary: string;
  database_requirements: DatabaseTableSpec[];
  roles_permissions: RolePermissionSpec[];
  edge_cases: string[];
  approved: boolean;
  version: number;
}

export interface DesignDirection {
  id: string;
  name: string;
  archetype: string;
  philosophy: string;
  typography_display: string;
  typography_body: string;
  palette: Record<string, string>;
  border_radius: string;
  density: "editorial" | "balanced" | "dense";
  surface_treatment: string;
  sample_headline: string;
  sample_subcopy: string;
}

export interface DesignConstitution {
  selected_direction_id: string;
  selected_direction_name: string;
  typography: Record<string, unknown>;
  colour: Record<string, string>;
  layout: Record<string, unknown>;
  spacing: Record<string, unknown>;
  components: Record<string, unknown>;
  icons: Record<string, string>;
  visual_treatment: Record<string, string>;
  animation: Record<string, string>;
  responsive_behaviour: Record<string, string>;
  accessibility: Record<string, string>;
  independent_reviews: Array<Record<string, string>>;
  approved: boolean;
}

export interface DesignReviewNote {
  reviewer_role: string;
  model_used: string;
  focus_area: string;
  finding: string;
  verdict: "approved" | "adjusted";
}

export interface DesignIntelligenceBundle {
  directions: DesignDirection[];
  constitution: DesignConstitution | null;
  reviews: DesignReviewNote[];
}

export interface EngineeringTask {
  task_key: string;
  department: string;
  title: string;
  description: string;
  dependencies: string[];
  model_provider: string;
  model_name: string;
  status: "pending" | "running" | "completed" | "failed";
  tokens_used: number;
  cost_cents: number;
  output_summary: string | null;
}

export interface GeneratedFile {
  path: string;
  language: string;
  department: string;
  content: string;
  version: number;
}

export interface QACheckItem {
  id: string;
  category: "functional" | "visual" | "responsive" | "engineering_security";
  title: string;
  status: "passed" | "fixed" | "failed";
  detail: string;
  evidence: string;
}

export interface DesignViolation {
  file_path: string;
  rule: string;
  severity: "high" | "medium" | "low";
  description: string;
  resolved: boolean;
  resolution: string | null;
}

export interface CorrectionTask {
  id: string;
  target_department: string;
  issue: string;
  action_taken: string;
  cycle: number;
  status: "resolved" | "deferred";
}

export interface QAReport {
  cycle_number: number;
  max_cycles: number;
  overall_status: "passed" | "corrected" | "needs_attention";
  functional_checks: QACheckItem[];
  visual_checks: QACheckItem[];
  responsive_checks: QACheckItem[];
  engineering_security_checks: QACheckItem[];
  design_violations: DesignViolation[];
  correction_tasks: CorrectionTask[];
  sandbox_verified: boolean;
}

export interface StorefrontProductEdit {
  id: string;
  name: string;
  price: number;
  sizes: string[];
}

export interface PreviewAppSpec {
  app_name: string;
  tagline: string;
  domain_type: string;
  workflow?: { limitations: string[]; collections: {label: string}[] } | null;
  workflow_source?: string | null;
  nav_items: Array<{ id: string; label: string }>;
  kpis: Array<{ label: string; value: string; delta: string }>;
  primary_records_title: string;
  records: Array<{
    id: string;
    name: string;
    meta: string;
    status: string;
    metric: string;
  }>;
  secondary_panel_title: string;
  secondary_items: Array<{ title: string; note: string }>;
  quick_action_label: string;
  design_tokens: Record<string, string>;
}

export interface AgentEvent {
  id: string;
  timestamp: string;
  department: string;
  stage: Stage;
  event_type: string;
  message: string;
  model_used?: string | null;
}

export interface VersionEntry {
  version: number;
  timestamp: string;
  summary: string;
}

export type ProjectSummary = Pick<ProjectRecord, "id" | "title" | "current_stage" | "version" | "tokens_used" | "updated_at">;

export interface ProjectRecord {
  id: string;
  user_id: string;
  title: string;
  idea_prompt: string;
  current_stage: Stage;
  status: "active" | "running" | "awaiting_approval" | "completed" | "error";
  customer_supabase_url?: string | null;
  tokens_used: number;
  cost_cents: number;
  version: number;
  research: ResearchDocument | null;
  specification: ProductSpecification | null;
  design_bundle: DesignIntelligenceBundle | null;
  tasks: EngineeringTask[];
  files: GeneratedFile[];
  qa_report: QAReport | null;
  preview_spec: PreviewAppSpec | null;
  events: AgentEvent[];
  versions: VersionEntry[];
  created_at: string;
  updated_at: string;
}

export interface ProviderHealth {
  status: string;
  service: string;
  providers_configured: {
    openrouter: boolean;
    gemini: boolean;
    groq: boolean;
    apinex: boolean;
    supabase: boolean;
  };
}
