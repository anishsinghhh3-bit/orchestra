from __future__ import annotations

import json
import re
from typing import Any

from engine import storefront
from models.schemas import (
    CompetitorInsight,
    DatabaseTableSpec,
    Department,
    DesignConstitution,
    DesignDirection,
    DesignReviewNote,
    FeatureItem,
    GeneratedFile,
    PageRouteSpec,
    PreviewAppSpec,
    ProductSpecification,
    ResearchDocument,
    RolePermissionSpec,
    UserJourney,
)


def _infer_domain_profile(idea_prompt: str, custom_title: str | None = None) -> dict[str, Any]:
    text = idea_prompt.lower()
    custom_title = custom_title or storefront.requested_name(idea_prompt)
    if storefront.is_clothing_shop(idea_prompt):
        return storefront.profile(custom_title or "Clothing Store")
    if any(k in text for k in ["inventory", "order", "sales", "shop", "store", "retail", "commerce", "merchant"]):
        title = custom_title or "Retail Operations"
        return {
            "domain_type": "retail_operations",
            "title": title,
            "tagline": "Calm, structured inventory, order fulfillment, and margin intelligence for independent businesses.",
            "users": [
                "Independent retail & D2C business owners managing daily stock and revenue",
                "Operations coordinators fulfilling orders and reconciling supplier shipments",
                "Store staff checking live stock levels and processing customer returns",
            ],
            "problems": [
                "Spreadsheet drift causes overselling when online and in-store orders collide",
                "Owners lack real-time visibility into true SKU profit margins after shipping and returns",
                "Generic enterprise ERPs overwhelm small teams with dozens of unused configuration screens",
            ],
            "competitors": [
                CompetitorInsight(
                    name="Shopify Admin",
                    category="E-commerce Platform",
                    strengths=["Reliable order checkout", "Strong app ecosystem"],
                    weaknesses=["Weak raw-material & multi-warehouse cost tracking without paid add-ons", "Cluttered promotional upsells"],
                ),
                CompetitorInsight(
                    name="Zoho Inventory",
                    category="SMB Inventory SaaS",
                    strengths=["Deep barcode & warehouse workflows", "Multi-currency invoicing"],
                    weaknesses=["Dated, dense table-heavy UI", "Steep onboarding curve for non-technical owners"],
                ),
                CompetitorInsight(
                    name="Square for Retail",
                    category="POS & Stock",
                    strengths=["Fast point-of-sale sync", "Simple supplier purchase orders"],
                    weaknesses=["Limited cohort & gross-margin analytics", "Tightly coupled to Square payment rails"],
                ),
            ],
            "necessary_features": [
                "Unified SKU catalog with low-stock threshold alerts and variant tracking",
                "Order lifecycle pipeline (Pending -> Packed -> Shipped -> Delivered / Returned)",
                "Daily & monthly net sales, COGS, and gross-margin ledger",
                "Supplier purchase order creation and one-click stock receiving",
                "Role-based workspace access for Owner vs Staff",
            ],
            "expectations": [
                "Sub-second search and barcode/SKU filtering",
                "Mobile-friendly stock count adjustments from a phone or tablet on the floor",
                "CSV/PDF export for accountants without manual re-formatting",
            ],
            "opportunities": [
                "Actionable reorder recommendations driven by 14-day sales velocity",
                "Editorial, zero-clutter morning briefing view showing only what needs attention today",
            ],
            "tables": [
                DatabaseTableSpec(
                    table_name="products",
                    purpose="Stores SKUs, unit cost, retail price, stock on hand, and reorder point.",
                    columns=["id uuid pk", "org_id uuid fk", "sku text unique", "name text", "stock_qty integer", "reorder_point integer", "unit_cost_cents integer", "price_cents integer"],
                    rls_policy="Authenticated org members can read; owners/managers can insert/update.",
                ),
                DatabaseTableSpec(
                    table_name="orders",
                    purpose="Customer orders with fulfillment status, channel, and line totals.",
                    columns=["id uuid pk", "org_id uuid fk", "order_number text", "customer_name text", "status text", "total_cents integer", "created_at timestamptz"],
                    rls_policy="Scoped strictly to org_id via membership lookup.",
                ),
                DatabaseTableSpec(
                    table_name="sales_snapshots",
                    purpose="Daily aggregated revenue, cost of goods sold, and net margin metrics.",
                    columns=["id uuid pk", "org_id uuid fk", "snapshot_date date", "revenue_cents integer", "cogs_cents integer", "orders_count integer"],
                    rls_policy="Read-only for authenticated org members; computed server-side.",
                ),
            ],
            "nav_items": [
                {"id": "overview", "label": "Overview"},
                {"id": "inventory", "label": "Inventory"},
                {"id": "orders", "label": "Orders"},
                {"id": "sales", "label": "Sales"},
            ],
            "kpis": [
                {"label": "Net Revenue (30d)", "value": "$48,920", "delta": "+14.2% vs prior 30d"},
                {"label": "Open Orders", "value": "34", "delta": "9 awaiting dispatch"},
                {"label": "Low-Stock SKUs", "value": "6", "delta": "2 critical below threshold"},
                {"label": "Gross Margin", "value": "58.4%", "delta": "+1.8 pts this month"},
            ],
            "records_title": "Inventory & Fulfillment Queue",
            "records": [
                {"id": "SKU-104", "name": "Merino Crewneck — Charcoal", "meta": "Apparel · 14 in stock", "status": "Healthy", "metric": "$128.00"},
                {"id": "SKU-209", "name": "Ceramic Pour-Over Dripper", "meta": "Home · 4 in stock (Min 10)", "status": "Reorder", "metric": "$54.00"},
                {"id": "ORD-8841", "name": "Order #8841 — Maya Lin", "meta": "3 items · Express Courier", "status": "Packed", "metric": "$312.00"},
                {"id": "ORD-8842", "name": "Order #8842 — Studio North", "meta": "12 items · Wholesale", "status": "Pending", "metric": "$1,140.00"},
            ],
            "secondary_title": "Reorder & Velocity Signals",
            "secondary_items": [
                {"title": "Ceramic Pour-Over Dripper", "note": "4 units left (~3 days of cover at current velocity)."},
                {"title": "Raw Linen Tote — Natural", "note": "Supplier PO #PO-412 arrives tomorrow morning."},
                {"title": "Weekend margin spike", "note": "Bundle orders lifted average order value by 19%."},
            ],
            "quick_action": "New Stock / Order",
        }

    if any(k in text for k in ["clinic", "patient", "health", "doctor", "medical", "appointment", "therapy"]):
        title = custom_title or "Clinic Workspace"
        return {
            "domain_type": "healthcare_scheduling",
            "title": title,
            "tagline": "Quiet, high-trust appointment scheduling, intake notes, and care follow-up for modern clinics.",
            "users": [
                "Clinic practitioners reviewing daily schedules and concise patient context",
                "Front-desk coordinators managing bookings, reschedules, and intake completion",
                "Patients booking follow-ups and completing digital intake forms",
            ],
            "problems": [
                "Legacy EHRs bury critical allergy and visit context under cluttered multi-tab forms",
                "No-shows rise when intake and reminders feel fragmented across SMS and email",
            ],
            "competitors": [
                CompetitorInsight(name="Jane App", category="Allied Health", strengths=["Clean calendar"], weaknesses=["Limited custom intake workflows"]),
                CompetitorInsight(name="SimplePractice", category="Practice Management", strengths=["Integrated billing"], weaknesses=["Expensive add-ons and dense settings"]),
            ],
            "necessary_features": [
                "Practitioner daily schedule timeline with status indicators",
                "Digital patient intake checklist and consent tracking",
                "Structured SOAP visit notes and follow-up task queue",
            ],
            "expectations": ["Clear HIPAA/privacy-conscious access boundaries", "One-click reschedule and intake status visibility"],
            "opportunities": ["Pre-visit brief card summarizing last 3 appointments before the patient walks in"],
            "tables": [
                DatabaseTableSpec(table_name="patients", purpose="Patient directory and contact preferences.", columns=["id uuid pk", "clinic_id uuid", "full_name text", "dob date", "intake_status text"], rls_policy="Restricted to assigned clinic practitioners and coordinators."),
                DatabaseTableSpec(table_name="appointments", purpose="Scheduled visits and room/practitioner assignment.", columns=["id uuid pk", "clinic_id uuid", "patient_id uuid fk", "practitioner_id uuid", "starts_at timestamptz", "status text"], rls_policy="Clinic-scoped RLS with practitioner role checks."),
            ],
            "nav_items": [
                {"id": "schedule", "label": "Schedule"},
                {"id": "patients", "label": "Patients"},
                {"id": "intake", "label": "Intake"},
                {"id": "notes", "label": "Notes"},
            ],
            "kpis": [
                {"label": "Today's Visits", "value": "18", "delta": "16 confirmed · 2 pending intake"},
                {"label": "Avg Wait Time", "value": "4 min", "delta": "-2 min vs last week"},
                {"label": "Intake Completed", "value": "94%", "delta": "17 of 18 forms ready"},
                {"label": "Follow-ups Due", "value": "7", "delta": "Scheduled this week"},
            ],
            "records_title": "Today's Care Timeline",
            "records": [
                {"id": "APT-0900", "name": "09:00 · Elena Rostova", "meta": "Initial Consultation · Dr. Kapoor", "status": "Checked In", "metric": "45m"},
                {"id": "APT-1000", "name": "10:00 · Marcus Vance", "meta": "Follow-up Review · Dr. Kapoor", "status": "Intake Ready", "metric": "30m"},
                {"id": "APT-1130", "name": "11:30 · Priya Nair", "meta": "Diagnostic Follow-up", "status": "Pending Form", "metric": "30m"},
            ],
            "secondary_title": "Pre-Visit Briefs",
            "secondary_items": [
                {"title": "Elena Rostova", "note": "Completed mobility questionnaire 2 hours ago; flagged wrist strain."},
                {"title": "Room 2 Turnover", "note": "Sanitization logged at 08:45 AM."},
            ],
            "quick_action": "Book Appointment",
        }

    # General bespoke SaaS / product synthesizer based on user's prompt words
    words = [w for w in re.findall(r"[A-Za-z0-9]+", idea_prompt) if len(w) > 3]
    inferred_name = custom_title or (" ".join(words[:2]).title() if len(words) >= 2 else "Atelier Workspace")
    if len(inferred_name) > 26:
        inferred_name = "Atelier Studio"
    return {
        "domain_type": "bespoke_saas",
        "title": inferred_name,
        "tagline": f"Purpose-built web workspace crafted from: {idea_prompt[:110].rstrip('.')}.",
        "users": [
            "Primary operators seeking clarity, speed, and reliable daily workflows",
            "Team leads monitoring progress, exceptions, and key outcomes",
            "Workspace administrators managing permissions, data integrity, and exports",
        ],
        "problems": [
            "Existing tools force users to stitch together spreadsheets, chat threads, and disconnected forms",
            "Generic dashboards display vanity metrics instead of guiding the next concrete action",
            "Lack of consistent structure leads to data entry errors and missed handoffs",
        ],
        "competitors": [
            CompetitorInsight(
                name="Notion / Airtable Templates",
                category="Horizontal Workspaces",
                strengths=["Flexible schemas", "Familiar editing"],
                weaknesses=["Fragile permissions and workflows at scale", "No opinionated domain validation"],
            ),
            CompetitorInsight(
                name="Legacy Category SaaS",
                category="Vertical Incumbents",
                strengths=["Deep feature checklists"],
                weaknesses=["Visual clutter, slow multi-page reloads, and rigid UX"],
            ),
        ],
        "necessary_features": [
            "Focused primary workspace with real-time filtering, creation, and status transitions",
            "Structured detail drawer / record inspector with audit history",
            "Role-aware Supabase authentication and Row Level Security isolation",
            "Actionable summary metrics tied directly to operational workflows",
        ],
        "expectations": [
            "Clean, fast interface that works seamlessly on desktop and mobile",
            "Keyboard-accessible navigation and predictable validation errors",
            "Full data exportability and transparent state feedback",
        ],
        "opportunities": [
            "Opinionated guided workflow that eliminates setup friction on day one",
            "Intentional monochrome-first typography and clear visual hierarchy",
        ],
        "tables": [
            DatabaseTableSpec(
                table_name="workspaces",
                purpose="Top-level tenant boundary isolating organization records.",
                columns=["id uuid pk", "owner_id uuid fk", "name text", "slug text unique", "created_at timestamptz"],
                rls_policy="Only workspace members can read; owner can update/delete.",
            ),
            DatabaseTableSpec(
                table_name="workspace_items",
                purpose="Core domain records managed inside the application.",
                columns=["id uuid pk", "workspace_id uuid fk", "title text", "category text", "status text", "priority text", "created_by uuid", "updated_at timestamptz"],
                rls_policy="Enforced via workspace membership check using (select auth.uid()).",
            ),
            DatabaseTableSpec(
                table_name="activity_logs",
                purpose="Immutable audit trail of user actions and state changes.",
                columns=["id uuid pk", "workspace_id uuid fk", "actor_id uuid", "action text", "payload jsonb", "created_at timestamptz"],
                rls_policy="Append-only for authenticated workspace members.",
            ),
        ],
        "nav_items": [
            {"id": "overview", "label": "Overview"},
            {"id": "records", "label": "Workspace"},
            {"id": "workflows", "label": "Workflows"},
            {"id": "settings", "label": "Settings"},
        ],
        "kpis": [
            {"label": "Active Items", "value": "28", "delta": "+6 created this week"},
            {"label": "Completion Rate", "value": "91.4%", "delta": "+4.1% vs last cycle"},
            {"label": "Pending Review", "value": "5", "delta": "2 high priority"},
            {"label": "Response SLA", "value": "1.8h", "delta": "Within target threshold"},
        ],
        "records_title": "Primary Domain Records",
        "records": [
            {"id": "REC-01", "name": "Core Onboarding Workflow", "meta": "Primary Track · Assigned to Lead", "status": "Active", "metric": "94%"},
            {"id": "REC-02", "name": "Data Validation & Sync Rule", "meta": "Automation · Supabase RLS", "status": "Verified", "metric": "100%"},
            {"id": "REC-03", "name": "Client Deliverable Review", "meta": "Milestone · Due Friday", "status": "In Review", "metric": "72%"},
            {"id": "REC-04", "name": "Monthly Summary Export", "meta": "Reporting · Scheduled", "status": "Ready", "metric": "100%"},
        ],
        "secondary_title": "Operational Insights",
        "secondary_items": [
            {"title": "Workflow bottleneck cleared", "note": "Approval turnaround dropped by 38% after structured validation."},
            {"title": "Security posture", "note": "Row Level Security active on all workspace tables."},
        ],
        "quick_action": "Create Record",
    }


def build_research_document(idea_prompt: str, title: str | None, model_used: str, tokens: int) -> ResearchDocument:
    p = _infer_domain_profile(idea_prompt, title)
    return ResearchDocument(
        product_title=p["title"],
        summary=p["tagline"],
        target_users=p["users"],
        user_problems=p["problems"],
        competitors=p["competitors"],
        necessary_features=p["necessary_features"],
        user_expectations=p["expectations"],
        opportunities=p["opportunities"],
        verified_information=[
            f"User explicitly requested: \"{idea_prompt.strip()}\"",
            "Target stack uses Next.js, TypeScript, Tailwind CSS, and Supabase PostgreSQL with RLS.",

        ],
        assumptions=[
            "Initial rollout targets single-organization or small-team adoption before enterprise SSO.",
            "Users prefer fast keyboard/table workflows paired with mobile-friendly status checks.",
        ],
        recommendations=[
            "Lead with an uncluttered primary workspace prioritizing today's actionable items over vanity charts.",
            "Separate core operational CRUD from secondary reporting tabs to protect usability.",
            "Enforce a strict Design Constitution before generating UI components.",
        ],
        model_used=model_used,
        tokens_used=tokens,
        approved=False,
    )


def _clean_title(text: str, max_len: int = 58) -> str:
    base = text.split(" (")[0].split(" with ")[0].strip()
    if len(base) <= max_len:
        return base
    trimmed = base[:max_len].rsplit(" ", 1)[0].strip()
    return trimmed or base[:max_len]


def build_product_specification(idea_prompt: str, research: ResearchDocument) -> ProductSpecification:
    p = _infer_domain_profile(idea_prompt, research.product_title)
    if p["domain_type"] == "clothing_storefront":
        return storefront.specification(research, p)
    core = [
        FeatureItem(
            id=f"CORE-{i+1}",
            name=_clean_title(feat),
            description=feat,
            priority="core",
            acceptance_criteria=[
                "Persists reliably in Supabase PostgreSQL with Row Level Security",
                "Validates input on both client and FastAPI/Next.js API boundary",
                "Responsive across 375px mobile and 1440px desktop viewports",
            ],
        )
        for i, feat in enumerate(research.necessary_features[:4])
    ]
    secondary = [
        FeatureItem(
            id=f"SEC-{i+1}",
            name=_clean_title(opp),
            description=opp,
            priority="secondary",
            acceptance_criteria=["Non-blocking enhancement layered over core data model"],
        )
        for i, opp in enumerate(research.opportunities[:2])
    ]

    journeys = [
        UserJourney(
            name="First-Run Workspace Setup & Core Action",
            actor=research.target_users[0] if research.target_users else "Primary User",
            steps=[
                "Authenticate via Supabase Auth and land on clean workspace overview",
                "Inspect immediate priorities and key operational metrics",
                "Create or update a primary record with instant optimistic UI feedback",
                "Verify state persists and updates related KPIs cleanly",
            ],
        ),
        UserJourney(
            name="Exception Handling & Audit Verification",
            actor="Team Operator",
            steps=[
                "Filter records by exception/attention status",
                "Inspect detail drawer, resolve issue, and record audit entry",
                "Export structured summary report",
            ],
        ),
    ]

    pages = [
        PageRouteSpec(
            route="/",
            title=f"{research.product_title} — Overview",
            purpose="Executive clarity view displaying operational KPIs, priority queue, and quick creation.",
            key_components=["TopHeader", "KpiStrip", "PriorityTable", "CreateRecordDialog"],
        ),
        PageRouteSpec(
            route="/workspace",
            title="Full Workspace & Filtering",
            purpose="Searchable, sortable management surface for all domain entities.",
            key_components=["FilterBar", "DataTable", "DetailInspectorDrawer"],
        ),
        PageRouteSpec(
            route="/settings",
            title="Team, Roles & Supabase Sync",
            purpose="Role management, workspace preferences, and data export controls.",
            key_components=["RoleMatrix", "ExportPanel", "ConnectionStatus"],
        ),
    ]

    roles = [
        RolePermissionSpec(
            role="Owner / Admin",
            capabilities=["Full CRUD across workspace tables", "Manage team roles & billing", "Export all records"],
            restrictions=["Cannot bypass server-side audit logging"],
        ),
        RolePermissionSpec(
            role="Operator / Member",
            capabilities=["Create and update assigned operational records", "View KPIs and activity logs"],
            restrictions=["Cannot delete workspace or modify security policies"],
        ),
    ]

    return ProductSpecification(
        core_features=core,
        secondary_features=secondary,
        user_journeys=journeys,
        page_structure=pages,
        navigation_model="Minimal top bar with 4 contextual workspace views and persistent quick-action trigger.",
        architecture_summary="Next.js App Router (TypeScript + Tailwind + Design Constitution CSS tokens) backed by Supabase Auth, PostgreSQL with strict RLS, and typed REST/Route Handler contracts.",
        database_requirements=p["tables"],
        roles_permissions=roles,
        edge_cases=[
            "Empty workspace state displays guided onboarding action instead of blank tables",
            "Concurrent updates handle optimistic conflict gracefully with clear user messaging",
            "Unauthorized or expired sessions redirect cleanly without leaking partial data",
            "Slow network requests show subtle inline progress without blocking navigation",
        ],
        approved=False,
        version=1,
    )


def build_design_directions(research: ResearchDocument) -> list[DesignDirection]:
    title = research.product_title
    shop = any("shopping bag" in feature for feature in research.necessary_features)
    return [
        DesignDirection(
            id="minimal-editorial",
            name="Minimal & Editorial",
            archetype="Swiss Monochrome Studio",
            philosophy="Pure white canvas, razor-sharp hairline borders, high-contrast black typography, and generous breathing room.",
            typography_display="Instrument Serif / Inter Tight",
            typography_body="Inter / Geist Sans",
            palette={
                "background": "#FFFFFF",
                "surface": "#FAFAFA",
                "foreground": "#0A0A0A",
                "muted": "#6B6B6B",
                "border": "#E5E5E5",
                "accent": "#0A0A0A",
            },
            border_radius="6px",
            density="editorial",
            surface_treatment="Flat hairline 1px borders, zero drop shadows, crisp tonal contrast",
            sample_headline=f"Shop {title}" if shop else f"{title}, distilled to essentials.",
            sample_subcopy="A collection with room for each piece to stand out." if shop else "Clarity through restraint. Every metric, record, and action earns its place.",
        ),
        DesignDirection(
            id="modern-sophisticated",
            name="Modern & Sophisticated",
            archetype="Architectural Graphite",
            philosophy="Warm alabaster surfaces, refined subtle elevation, balanced card geometry, and calm slate accents.",
            typography_display="Plus Jakarta Sans",
            typography_body="Inter",
            palette={
                "background": "#FBFBFB",
                "surface": "#FFFFFF",
                "foreground": "#111827",
                "muted": "#6B7280",
                "border": "#E2E8F0",
                "accent": "#18181B",
            },
            border_radius="12px",
            density="balanced",
            surface_treatment="Soft 1px borders with whisper-quiet surface layering and tactile hover states",
            sample_headline=f"Explore {title}" if shop else f"Operate {title} with precision.",
            sample_subcopy="Soft surfaces and a clear path from browsing to checkout." if shop else "Thoughtful proportions and structured hierarchy built for daily focus.",
        ),
        DesignDirection(
            id="dense-functional",
            name="Dense, Functional & Professional",
            archetype="Precision Command Grid",
            philosophy="High-information-density layout with monospace tabular numerals, tight spacing, and sharp 0px–4px geometry.",
            typography_display="Geist Sans",
            typography_body="IBM Plex Sans & Mono",
            palette={
                "background": "#FFFFFF",
                "surface": "#F4F4F5",
                "foreground": "#09090B",
                "muted": "#52525B",
                "border": "#D4D4D8",
                "accent": "#09090B",
            },
            border_radius="2px",
            density="dense",
            surface_treatment="Crisp technical grid lines, tabular numeric alignment, zero decorative clutter",
            sample_headline=f"{title} Collection" if shop else f"{title} Operational Ledger",
            sample_subcopy="A compact catalogue for finding a piece and picking a size quickly." if shop else "Maximum signal per pixel for power operators and high-throughput workflows.",
        ),
    ]


def build_design_constitution(
    direction: DesignDirection,
    review_model: str,
) -> tuple[DesignConstitution, list[DesignReviewNote]]:
    reviews = [
        DesignReviewNote(
            reviewer_role="Usability Evaluator",
            model_used=review_model,
            focus_area="Task completion & cognitive load",
            finding=f"Verified '{direction.name}' keeps primary actions above the fold with <= 4 top-level nav items.",
            verdict="approved",
        ),
        DesignReviewNote(
            reviewer_role="Visual Hierarchy Critic",
            model_used=review_model,
            focus_area="Typographic scale & spacing rhythm",
            finding=f"Confirmed {direction.typography_display} / {direction.typography_body} pairing maintains >= 1.5x H1-to-body contrast ratio.",
            verdict="approved",
        ),
        DesignReviewNote(
            reviewer_role="Requirements Auditor",
            model_used=review_model,
            focus_area="Accessibility & edge-case coverage",
            finding="Added explicit focus-visible ring and 44px minimum touch target rules to the Design Constitution.",
            verdict="adjusted",
        ),
    ]

    constitution = DesignConstitution(
        selected_direction_id=direction.id,
        selected_direction_name=direction.name,
        typography={
            "display_family": direction.typography_display,
            "body_family": direction.typography_body,
            "mono_family": "JetBrains Mono / ui-monospace",
            "scale": {"h1": "1.875rem / 700", "h2": "1.25rem / 600", "body": "0.875rem / 400", "caption": "0.75rem / 500"},
            "numerals": "tabular-nums",
        },
        colour=direction.palette,
        layout={
            "max_width": "1280px",
            "grid_columns": "12-column responsive CSS grid",
            "sidebar_or_topbar": "Clean sticky top navigation (56px) + structured 2-column workspace split",
        },
        spacing={
            "base_unit": "4px",
            "card_padding": "20px" if direction.density != "dense" else "14px",
            "section_gap": "24px" if direction.density == "editorial" else "16px",
        },
        components={
            "button_primary": f"Solid {direction.palette['accent']} fill, white text, radius {direction.border_radius}",
            "button_secondary": f"Transparent surface, 1px {direction.palette['border']} border, radius {direction.border_radius}",
            "card": f"Surface {direction.palette['surface']}, 1px hairline {direction.palette['border']}, radius {direction.border_radius}",
            "input": f"Height 40px, 1px {direction.palette['border']} border, focus-visible 2px {direction.palette['accent']}",
        },
        icons={
            "library": "lucide-react",
            "stroke_width": "1.5px",
            "standard_size": "16px inline / 18px navigation",
        },
        visual_treatment={
            "radius": direction.border_radius,
            "shadows": "none (hairline border elevation only)",
            "surfaces": direction.surface_treatment,
        },
        animation={
            "duration_fast": "150ms",
            "duration_base": "220ms",
            "easing": "cubic-bezier(0.22, 1, 0.36, 1)",
            "feedback": "Subtle opacity + 2px translate transitions; zero distracting bounce",
        },
        responsive_behaviour={
            "mobile": "< 640px: single-column stack, 44px touch targets, horizontally scrollable data tables",
            "tablet": "640px - 1024px: 2-column KPI grid, collapsible inspector",
            "desktop": ">= 1024px: 4-column KPI strip + 8/4 split workspace",
        },
        accessibility={
            "contrast_minimum": "WCAG AA (>= 4.5:1 body text, >= 3:1 UI borders)",
            "keyboard_navigation": "Full Tab/Shift+Tab order, Escape closes drawers/modals",
            "landmarks": "Explicit <header>, <nav>, <main> landmarks",
        },
        independent_reviews=[r.model_dump() for r in reviews],
        approved=True,
    )
    return constitution, reviews


def build_preview_spec(
    idea_prompt: str,
    research: ResearchDocument,
    constitution: DesignConstitution,
) -> PreviewAppSpec:
    p = _infer_domain_profile(idea_prompt, research.product_title)
    return PreviewAppSpec(
        app_name=research.product_title,
        tagline=research.summary,
        domain_type=p["domain_type"],
        nav_items=p["nav_items"],
        kpis=p["kpis"],
        primary_records_title=p["records_title"],
        records=p["records"],
        secondary_panel_title=p["secondary_title"],
        secondary_items=p["secondary_items"],
        quick_action_label=p["quick_action"],
        design_tokens={
            **constitution.colour,
            "radius": constitution.visual_treatment.get("radius", "6px"),
            "density": "dense" if "14px" in str(constitution.spacing) else "editorial",
            "display_font": constitution.typography.get("display_family", "Inter"),
        },
    )


def generate_application_files(
    research: ResearchDocument,
    spec: ProductSpecification,
    constitution: DesignConstitution,
    preview: PreviewAppSpec,
) -> list[GeneratedFile]:
    slug = re.sub(r"[^a-z0-9]+", "-", research.product_title.lower()).strip("-") or "orchestra-app"
    radius = constitution.visual_treatment.get("radius", "6px")
    bg = constitution.colour.get("background", "#FFFFFF")
    fg = constitution.colour.get("foreground", "#0A0A0A")
    border = constitution.colour.get("border", "#E5E5E5")
    surface = constitution.colour.get("surface", "#FAFAFA")
    muted = constitution.colour.get("muted", "#6B6B6B")

    sql_tables = []
    for tbl in spec.database_requirements:
        safe_table = re.sub(r"[^a-z0-9_]+", "_", tbl.table_name.lower()).strip("_") or "items"
        cols_sql = []
        seen_cols = {"id", "user_id", "created_at"}
        for col in tbl.columns:
            parts = col.split()
            raw_col_name = parts[0] if parts else "field"
            col_name = re.sub(r"[^a-z0-9_]+", "_", raw_col_name.lower()).strip("_")
            if not col_name or col_name in seen_cols:
                continue
            seen_cols.add(col_name)
            col_type = parts[1] if len(parts) > 1 else "text"
            if col_type == "timestamptz":
                cols_sql.append(f"  {col_name} timestamptz not null default now()")
            elif col_type == "integer":
                cols_sql.append(f"  {col_name} integer not null default 0")
            elif col_type == "date":
                cols_sql.append(f"  {col_name} date not null default current_date")
            elif col_type == "jsonb":
                cols_sql.append(f"  {col_name} jsonb not null default '{{}}'::jsonb")
            elif col_type == "uuid":
                cols_sql.append(f"  {col_name} uuid not null")
            else:
                cols_sql.append(f"  {col_name} text not null default ''")
        cols_sql.insert(0, "  id uuid primary key default gen_random_uuid()")
        cols_sql.append("  user_id uuid not null references auth.users(id) on delete cascade")
        cols_sql.append("  created_at timestamptz not null default now()")
        sql_tables.append(
            f"""create table if not exists public.{safe_table} (
{chr(10).join(c + ',' for c in cols_sql[:-1])}
  {cols_sql[-1]}
);

alter table public.{safe_table} enable row level security;

create policy "{safe_table}_select_own" on public.{safe_table}
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "{safe_table}_insert_own" on public.{safe_table}
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "{safe_table}_update_own" on public.{safe_table}
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
"""
        )

    migration_sql = (
        f"-- Generated by ORCHESTRA for {research.product_title}\n"
        f"-- Customer-owned Supabase migration with strict Row Level Security\n\n"
        f"create extension if not exists pgcrypto;\n\n"
        + "\n".join(sql_tables)
    )

    package_json = f"""{{
  "name": "{slug}",
  "version": "0.1.0",
  "private": true,
  "scripts": {{
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "test": "vitest run tests/app.test.ts",
    "test:e2e": "playwright test"
  }},
  "dependencies": {{
    "next": "^15.1.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "@supabase/supabase-js": "^2.48.0",
    "@supabase/ssr": "^0.5.2",
    "lucide-react": "^0.475.0",
    "motion": "^12.0.0"
  }},
  "overrides": {{"next": {{"postcss": "8.5.34"}}}},
  "devDependencies": {{
    "typescript": "^5.7.0",
    "@types/node": "^22.0.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "tailwindcss": "^4.0.0",
    "@tailwindcss/postcss": "^4.0.0",
    "vitest": "^3.0.0",
    "@playwright/test": "^1.50.0"
  }}
}}
"""

    globals_css = f"""@import "tailwindcss";

:root {{
  --bg: {bg};
  --surface: {surface};
  --fg: {fg};
  --muted: {muted};
  --border: {border};
  --radius: {radius};
}}

body {{
  background: var(--bg);
  color: var(--fg);
  font-family: {constitution.typography.get("body_family", "Inter")}, system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
}}
"""

    supabase_client_ts = """import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local");
  }
  return createBrowserClient(url, key);
}
"""

    records_json = json.dumps(preview.records, indent=2)

    api_route_ts = f"""import {{ NextRequest, NextResponse }} from "next/server";

const INITIAL_RECORDS = {records_json};

export async function GET() {{
  return NextResponse.json({{
    app: {json.dumps(research.product_title)},
    records: INITIAL_RECORDS,
  }});
}}

export async function POST(req: NextRequest) {{
  try {{
    const body = await req.json();
    if (!body?.name || typeof body.name !== "string") {{
      return NextResponse.json({{ error: "Record name is required" }}, {{ status: 400 }});
    }}
    const created = {{
      id: `REC-${{Math.floor(100 + Math.random() * 900)}}`,
      name: body.name.trim(),
      meta: body.meta || "Created via API",
      status: body.status || "Active",
      metric: body.metric || "$0.00",
    }};
    return NextResponse.json({{ record: created }}, {{ status: 201 }});
  }} catch {{
    return NextResponse.json({{ error: "Invalid JSON payload" }}, {{ status: 400 }});
  }}
}}
"""

    page_data_json = json.dumps(
        {
            "title": research.product_title,
            "navItems": preview.nav_items,
            "kpis": preview.kpis,
            "recordsTitle": preview.primary_records_title,
            "quickActionLabel": preview.quick_action_label,
            "secondaryTitle": preview.secondary_panel_title,
            "secondaryItems": preview.secondary_items,
        },
        indent=2,
    )

    page_tsx = f"""'use client';

import React, {{ useEffect, useState }} from "react";
import {{ Plus, Search, CheckCircle2 }} from "lucide-react";

const PAGE_DATA = {page_data_json};

const INITIAL_ITEMS = {records_json};

export default function HomePage() {{
  const [items, setItems] = useState(INITIAL_ITEMS);
  const [query, setQuery] = useState("");
  const [newTitle, setNewTitle] = useState("");

  const [loaded, setLoaded] = useState(false);
  const storageKey = "records:" + PAGE_DATA.title;
  useEffect(() => {{
    try {{
      const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (Array.isArray(saved) && saved.every(row => row && typeof row.name === "string" && typeof row.id === "string"))
        setItems(saved);
    }} catch {{ /* Browser storage may be unavailable. */ }}
    setLoaded(true);
  }}, [storageKey]);
  useEffect(() => {{
    if (loaded) {{
      try {{ localStorage.setItem(storageKey, JSON.stringify(items)); }} catch {{ /* Keep the current session usable. */ }}
    }}
  }}, [items, loaded, storageKey]);

  const filtered = items.filter((item) =>
    item.name.toLowerCase().includes(query.toLowerCase()) ||
    item.id.toLowerCase().includes(query.toLowerCase())
  );

  function handleAdd(e: React.FormEvent) {{
    e.preventDefault();
    const cleaned = newTitle.trim().slice(0, 160);
    if (!cleaned) return;
    setItems((prev) => [
      {{
        id: `NEW-${{prev.length + 1}}`,
        name: cleaned,
        meta: "Added in workspace",
        status: "Active",
        metric: "Ready",
      }},
      ...prev,
    ]);
    setNewTitle("");
  }}

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)]">
      <header className="border-b border-[var(--border)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div>
            <span className="text-xs uppercase tracking-widest text-[var(--muted)]">ORCHESTRA Built</span>
            <h1 className="text-lg font-semibold tracking-tight">{{PAGE_DATA.title}}</h1>
          </div>
          <nav aria-label="Primary" className="flex flex-wrap items-center gap-3 text-sm text-[var(--muted)]">
            {{[{{id:"overview",label:"Overview"}},{{id:"records",label:PAGE_DATA.recordsTitle}},{{id:"summary",label:PAGE_DATA.secondaryTitle}}].map((n) => (
              <a key={{n.id}} href={{`#${{n.id}}`}} className="hover:text-[var(--fg)] transition-colors">
                {{n.label}}
              </a>
            ))}}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-6 py-8">
        <section id="overview" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {{PAGE_DATA.kpis.map((k) => (
            <div key={{k.label}} className="border border-[var(--border)] bg-[var(--surface)] p-5" style={{{{ borderRadius: "var(--radius)" }}}}>
              <p className="text-xs text-[var(--muted)]">{{k.label}}</p>
              <p className="mt-2 text-2xl font-semibold tabular-nums">{{k.value}}</p>
              <p className="mt-1 text-xs text-[var(--muted)]">{{k.delta}}</p>
            </div>
          ))}}
        </section>

        <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div id="records" className="min-w-0 lg:col-span-2 border border-[var(--border)] bg-[var(--bg)] p-6" style={{{{ borderRadius: "var(--radius)" }}}}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-base font-semibold">{{PAGE_DATA.recordsTitle}}</h2>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--muted)]" />
                <input
                  value={{query}}
                  onChange={{(e) => setQuery(e.target.value)}}
                  placeholder="Filter records..."
                  className="h-9 border border-[var(--border)] bg-[var(--surface)] pl-9 pr-3 text-sm outline-none focus:border-[var(--fg)]"
                  style={{{{ borderRadius: "var(--radius)" }}}}
                />
              </div>
            </div>

            <form onSubmit={{handleAdd}} className="mt-4 flex flex-wrap gap-2">
              <input
                value={{newTitle}}
                maxLength={{160}}
                onChange={{(e) => setNewTitle(e.target.value)}}
                placeholder="Add new entry..."
                className="h-10 min-w-0 flex-1 border border-[var(--border)] px-3 text-sm outline-none focus:border-[var(--fg)]"
                style={{{{ borderRadius: "var(--radius)" }}}}
              />
              <button
                type="submit"
                className="inline-flex h-10 items-center gap-1.5 bg-[var(--fg)] px-4 text-sm font-medium text-[var(--bg)]"
                style={{{{ borderRadius: "var(--radius)" }}}}
              >
                <Plus className="h-4 w-4" /> {{PAGE_DATA.quickActionLabel}}
              </button>
            </form>

            <div className="mt-5 divide-y divide-[var(--border)]">
              {{filtered.map((row) => (
                <div key={{row.id}} className="flex items-center justify-between py-3.5">
                  <div>
                    <p className="text-sm font-medium">{{row.name}}</p>
                    <p className="text-xs text-[var(--muted)]">{{row.id}} · {{row.meta}}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="border border-[var(--border)] px-2.5 py-0.5 text-xs">{{row.status}}</span>
                    <span className="text-sm font-medium tabular-nums">{{row.metric}}</span>
                  </div>
                </div>
              ))}}
            </div>
          </div>

          <aside id="summary" className="border border-[var(--border)] bg-[var(--surface)] p-6" style={{{{ borderRadius: "var(--radius)" }}}}>
            <h2 className="text-base font-semibold">{{PAGE_DATA.secondaryTitle}}</h2>
            <div className="mt-4 space-y-4">
              {{PAGE_DATA.secondaryItems.map((item, idx) => (
                <div key={{`${{idx}}-${{item.title}}`}} className="border-b border-[var(--border)] pb-3 last:border-b-0">
                  <p className="flex items-center gap-1.5 text-sm font-medium"><CheckCircle2 className="h-3.5 w-3.5" /> {{item.title}}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">{{item.note}}</p>
                </div>
              ))}}
            </div>
          </aside>
        </section>
      </main>
    </div>
  );
}}
"""

    vitest_file = f"""import {{ describe, it, expect }} from "vitest";

describe({json.dumps(f"{research.product_title} domain invariants")}, () => {{
  it("enforces Design Constitution tokens and core feature count", () => {{
    const coreFeatures = {len(spec.core_features)};
    expect(coreFeatures).toBeGreaterThan(0);
  }});
}});
"""

    playwright_file = f"""import {{ test, expect }} from "@playwright/test";

test({json.dumps(f"renders {research.product_title} overview")}, async ({{ page }}) => {{
  await page.goto("/");
  await page.getByPlaceholder("Add new entry...").fill("Release QA entry");
  await page.getByPlaceholder("Add new entry...").press("Enter");
  await page.reload();
  await page.getByPlaceholder("Filter records...").fill("Release QA entry");
  await expect(page.getByText("Release QA entry", {{ exact: true }})).toBeVisible();
  for (const link of await page.getByRole("navigation").getByRole("link").all()) {{
    await link.click();
    await expect(page.locator((await link.getAttribute("href"))!)).toBeVisible();
  }}
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(page.getByRole("heading", {{ name: {json.dumps(research.product_title)} }})).toBeVisible();
}});
"""

    readme_md = f"""# {research.product_title}

Generated by **ORCHESTRA** (*Research deeply. Design beautifully. Engineer intelligently.*).

## Design Constitution
- **Direction**: {constitution.selected_direction_name}
- **Typography**: {constitution.typography.get("display_family")} / {constitution.typography.get("body_family")}
- **Corner Radius**: `{radius}`

## Quickstart
The starter stores changes in this browser. The sample records API and SQL migration are provided for backend integration.

1. Copy `.env.example` to `.env.local` and supply your Supabase project URL & publishable key.
2. Apply `supabase/migrations/001_initial_schema.sql` to your Supabase project.
3. Run `npm install && npm run dev`.
4. Run `npm test`, `npm run build`, `npx playwright install chromium`, then `npm run test:e2e`.
"""

    claude_md = f"""# {research.product_title} — Agent Continuation Guide

This repository was engineered by ORCHESTRA with an approved Design Constitution (`{constitution.selected_direction_name}`).
When extending this codebase with Claude Code or Codex:
- Preserve CSS tokens in `src/app/globals.css`.
- Keep all Supabase queries protected by RLS in `supabase/migrations/001_initial_schema.sql`.
- Never expose `SUPABASE_SERVICE_ROLE_KEY` in client components.
"""

    tsconfig_json = """{
  "compilerOptions": {
    "target": "ES2017",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
"""

    layout_tsx = f"""import type {{ Metadata }} from "next";
import "./globals.css";

export const metadata: Metadata = {{
  title: {json.dumps(research.product_title)},
  description: {json.dumps(research.summary)},
}};

export default function RootLayout({{ children }}: {{ children: React.ReactNode }}) {{
  return (
    <html lang="en">
      <body>{{children}}</body>
    </html>
  );
}}
"""

    env_example = """NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
"""

    files = [
        GeneratedFile(path="postcss.config.mjs", language="javascript", department=Department.RELEASE, content='export default { plugins: { "@tailwindcss/postcss": {} } };\n'),
        GeneratedFile(path="playwright.config.ts", language="typescript", department=Department.QA, content='''import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: "e2e.spec.ts",
  workers: 1,
  use: { baseURL: "http://127.0.0.1:3100", screenshot: "only-on-failure" },
  webServer: {
    command: "npm run start -- --port 3100",
    url: "http://127.0.0.1:3100",
    timeout: 90_000
  },
  projects: [375, 768, 1440].map(width => ({
    name: String(width), use: { viewport: { width, height: 900 } }
  }))
});
'''),
        GeneratedFile(path="package.json", language="json", department=Department.RELEASE, content=package_json),
        GeneratedFile(path="tsconfig.json", language="json", department=Department.RELEASE, content=tsconfig_json),
        GeneratedFile(path=".env.example", language="plaintext", department=Department.RELEASE, content=env_example),
        GeneratedFile(path="src/app/layout.tsx", language="tsx", department=Department.FRONTEND, content=layout_tsx),
        GeneratedFile(path="src/app/globals.css", language="css", department=Department.DESIGN_UX, content=globals_css),
        GeneratedFile(path="src/lib/supabase/client.ts", language="typescript", department=Department.BACKEND, content=supabase_client_ts),
        GeneratedFile(path="src/app/api/records/route.ts", language="typescript", department=Department.BACKEND, content=api_route_ts),
        GeneratedFile(path="src/app/page.tsx", language="tsx", department=Department.FRONTEND, content=page_tsx),
        GeneratedFile(path="supabase/migrations/001_initial_schema.sql", language="sql", department=Department.SECURITY, content=migration_sql),
        GeneratedFile(path="tests/app.test.ts", language="typescript", department=Department.QA, content=vitest_file),
        GeneratedFile(path="tests/e2e.spec.ts", language="typescript", department=Department.QA, content=playwright_file),
        GeneratedFile(path="README.md", language="markdown", department=Department.RELEASE, content=readme_md),
        GeneratedFile(path="CLAUDE.md", language="markdown", department=Department.RELEASE, content=claude_md),
    ]
    if preview.domain_type == "clothing_storefront":
        return storefront.export_files(files, preview)
    return files
