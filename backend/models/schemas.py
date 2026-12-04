from __future__ import annotations

import ipaddress
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Literal
from uuid import UUID
from urllib.parse import urlparse
from pydantic import BaseModel, Field, field_validator

from models.workflow import WorkflowBlueprint


def _validate_public_https_url(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    parsed = urlparse(cleaned)
    if parsed.scheme != "https" or not parsed.hostname:
        raise ValueError("URL must use https:// and include a valid hostname")
    host = parsed.hostname.lower()
    if host in ("localhost", "127.0.0.1", "::1", "0.0.0.0") or host.endswith(".local"):
        raise ValueError("Private or loopback hosts are not permitted")
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        ip = None
    if ip is not None and (ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast):
        raise ValueError("Private IP ranges are not permitted")
    return cleaned


class Stage(str, Enum):
    RESEARCH = "research"
    PLANNING = "planning"
    DESIGN = "design"
    ENGINEERING = "engineering"
    QA = "qa"
    DELIVERY = "delivery"


class Department(str, Enum):
    ORCHESTRATOR = "Central Orchestrator"
    RESEARCH_STRATEGY = "Research & Product Strategy"
    DESIGN_UX = "Design & UX"
    FRONTEND = "Frontend Engineering"
    BACKEND = "Backend Engineering"
    SECURITY = "Security"
    QA = "Quality Assurance"
    RELEASE = "Release Management"


class AIProviderName(str, Enum):
    OPENROUTER = "openrouter"
    GEMINI = "gemini"
    GROQ = "groq"
    APINEX = "apinex"
    STUDIO_LOCAL = "studio_local"


class ProviderCredentials(BaseModel):
    openrouter_api_key: str | None = Field(default=None, max_length=256)
    gemini_api_key: str | None = Field(default=None, max_length=256)
    groq_api_key: str | None = Field(default=None, max_length=256)
    apinex_api_key: str | None = Field(default=None, max_length=256)
    apinex_base_url: str | None = Field(default=None, max_length=256)
    preferred_provider: AIProviderName | None = None

    @field_validator("apinex_base_url")
    @classmethod
    def check_apinex_url(cls, v: str | None) -> str | None:
        return _validate_public_https_url(v)


class ProjectCreateRequest(BaseModel):
    request_id: UUID | None = None
    idea_prompt: str = Field(..., min_length=8, max_length=4000)
    title: str | None = Field(default=None, max_length=120)
    customer_supabase_url: str | None = Field(default=None, max_length=256)
    user_id: str = Field(default="studio-user", max_length=128)
    credentials: ProviderCredentials | None = None

    @field_validator("customer_supabase_url")
    @classmethod
    def check_supabase_url(cls, v: str | None) -> str | None:
        return _validate_public_https_url(v)


class CompetitorInsight(BaseModel):
    name: str
    category: str
    strengths: list[str]
    weaknesses: list[str]


class ResearchDocument(BaseModel):
    product_title: str
    summary: str
    target_users: list[str]
    user_problems: list[str]
    competitors: list[CompetitorInsight]
    necessary_features: list[str]
    user_expectations: list[str]
    opportunities: list[str]
    verified_information: list[str]
    assumptions: list[str]
    recommendations: list[str]
    model_used: str
    tokens_used: int = 0
    approved: bool = False


class FeatureItem(BaseModel):
    id: str
    name: str
    description: str
    priority: Literal["core", "secondary"]
    acceptance_criteria: list[str]


class UserJourney(BaseModel):
    name: str
    actor: str
    steps: list[str]


class PageRouteSpec(BaseModel):
    route: str
    title: str
    purpose: str
    key_components: list[str]


class DatabaseTableSpec(BaseModel):
    table_name: str
    purpose: str
    columns: list[str]
    rls_policy: str


class RolePermissionSpec(BaseModel):
    role: str
    capabilities: list[str]
    restrictions: list[str]


class ProductSpecification(BaseModel):
    core_features: list[FeatureItem]
    secondary_features: list[FeatureItem]
    user_journeys: list[UserJourney]
    page_structure: list[PageRouteSpec]
    navigation_model: str
    architecture_summary: str
    database_requirements: list[DatabaseTableSpec]
    roles_permissions: list[RolePermissionSpec]
    edge_cases: list[str]
    approved: bool = False
    version: int = 1


class DesignDirection(BaseModel):
    id: str
    name: str
    archetype: str
    philosophy: str
    typography_display: str
    typography_body: str
    palette: dict[str, str]
    border_radius: str
    density: Literal["editorial", "balanced", "dense"]
    surface_treatment: str
    sample_headline: str
    sample_subcopy: str


class DesignConstitution(BaseModel):
    selected_direction_id: str
    selected_direction_name: str
    typography: dict[str, Any]
    colour: dict[str, str]
    layout: dict[str, Any]
    spacing: dict[str, Any]
    components: dict[str, Any]
    icons: dict[str, str]
    visual_treatment: dict[str, str]
    animation: dict[str, str]
    responsive_behaviour: dict[str, str]
    accessibility: dict[str, str]
    independent_reviews: list[dict[str, str]]
    approved: bool = False


class DesignReviewNote(BaseModel):
    reviewer_role: str
    model_used: str
    focus_area: str
    finding: str
    verdict: Literal["approved", "adjusted"]


class DesignIntelligenceBundle(BaseModel):
    directions: list[DesignDirection]
    constitution: DesignConstitution | None = None
    reviews: list[DesignReviewNote] = []


class EngineeringTask(BaseModel):
    task_key: str
    department: Department
    title: str
    description: str
    dependencies: list[str] = []
    model_provider: AIProviderName
    model_name: str
    status: Literal["pending", "running", "completed", "failed"] = "pending"
    tokens_used: int = 0
    cost_cents: float = 0.0
    output_summary: str | None = None


class GeneratedFile(BaseModel):
    path: str
    language: str
    department: Department
    content: str
    version: int = 1


class QACheckItem(BaseModel):
    id: str
    category: Literal["functional", "visual", "responsive", "engineering_security"]
    title: str
    status: Literal["passed", "fixed", "failed"]
    detail: str
    evidence: str


class DesignViolation(BaseModel):
    file_path: str
    rule: str
    severity: Literal["high", "medium", "low"]
    description: str
    resolved: bool = True
    resolution: str | None = None


class CorrectionTask(BaseModel):
    id: str
    target_department: Department
    issue: str
    action_taken: str
    cycle: int
    status: Literal["resolved", "deferred"] = "resolved"


class QAReport(BaseModel):
    cycle_number: int = 1
    max_cycles: int = 3
    overall_status: Literal["passed", "corrected", "needs_attention"]
    functional_checks: list[QACheckItem]
    visual_checks: list[QACheckItem]
    responsive_checks: list[QACheckItem]
    engineering_security_checks: list[QACheckItem]
    design_violations: list[DesignViolation]
    correction_tasks: list[CorrectionTask]
    sandbox_verified: bool = True


class StorefrontProductEdit(BaseModel):
    id: str = Field(min_length=1, max_length=60)
    name: str = Field(min_length=1, max_length=80)
    price: int = Field(gt=0, le=10_000_000)
    sizes: list[str] = Field(min_length=1, max_length=12)

    @field_validator("name")
    @classmethod
    def clean_product_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Enter a product name")
        return value

    @field_validator("sizes")
    @classmethod
    def clean_sizes(cls, sizes: list[str]) -> list[str]:
        labels = [size.strip() for size in sizes]
        if any(not label or len(label) > 12 for label in labels):
            raise ValueError("Each size must contain 1–12 characters")
        if len(set(label.casefold() for label in labels)) != len(labels):
            raise ValueError("Use each size only once")
        return labels


class StorefrontUpdateRequest(BaseModel):
    version: int = Field(ge=1)
    products: list[StorefrontProductEdit] = Field(min_length=1, max_length=12)


class PreviewAppSpec(BaseModel):
    app_name: str
    tagline: str
    domain_type: str
    nav_items: list[dict[str, str]]
    kpis: list[dict[str, str]]
    primary_records_title: str
    records: list[dict[str, Any]]
    secondary_panel_title: str
    secondary_items: list[dict[str, str]]
    quick_action_label: str
    design_tokens: dict[str, str]
    storefront_products: list[StorefrontProductEdit] | None = None
    workflow: WorkflowBlueprint | None = None
    workflow_source: str | None = None


class AgentEvent(BaseModel):
    id: str
    timestamp: str
    department: Department
    stage: Stage
    event_type: str
    message: str
    model_used: str | None = None


class VersionEntry(BaseModel):
    version: int
    timestamp: str
    summary: str


class ProjectSummary(BaseModel):
    id: str
    title: str
    current_stage: Stage
    version: int
    tokens_used: int
    updated_at: str


class ProjectRecord(BaseModel):
    id: str
    user_id: str
    title: str
    idea_prompt: str
    current_stage: Stage = Stage.RESEARCH
    status: Literal["active", "running", "awaiting_approval", "completed", "error"] = "awaiting_approval"
    customer_supabase_url: str | None = None
    tokens_used: int = 0
    cost_cents: float = 0.0
    version: int = 1
    research: ResearchDocument | None = None
    specification: ProductSpecification | None = None
    design_bundle: DesignIntelligenceBundle | None = None
    tasks: list[EngineeringTask] = []
    files: list[GeneratedFile] = []
    qa_report: QAReport | None = None
    preview_spec: PreviewAppSpec | None = None
    events: list[AgentEvent] = []
    versions: list[VersionEntry] = []
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"))
    updated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"))


class PlanUpdateRequest(BaseModel):
    specification: ProductSpecification


class SelectDesignRequest(BaseModel):
    direction_id: str
    rebuild: bool = False
    version: int | None = Field(default=None, ge=1)
    credentials: ProviderCredentials | None = None


class IterateProjectRequest(BaseModel):
    instruction: str = Field(..., min_length=4, max_length=2000)
    credentials: ProviderCredentials | None = None
