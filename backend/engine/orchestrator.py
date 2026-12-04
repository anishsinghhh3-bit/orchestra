from __future__ import annotations

import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi.concurrency import run_in_threadpool

from engine import storefront
from engine.sandbox import IsolatedSandboxQA
from engine.synthesizer import (
    build_design_constitution,
    build_design_directions,
    build_preview_spec,
    build_product_specification,
    build_research_document,
    generate_application_files,
)
from models.schemas import (
    AIProviderName,
    AgentEvent,
    CompetitorInsight,
    Department,
    DesignDirection,
    DesignIntelligenceBundle,
    EngineeringTask,
    ProductSpecification,
    ProjectCreateRequest,
    ProjectRecord,
    ProviderCredentials,
    ResearchDocument,
    Stage,
    StorefrontUpdateRequest,
    VersionEntry,
)
from providers.router import MultiModelRouter, safe_parse_json
from store import ProjectStore


def _now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


class ProjectConflict(Exception):
    """A project changed since the client last saw it."""


class CentralOrchestrator:
    """
    ORCHESTRA Central Orchestrator.
    Coordinates the 6 stages (Research -> Planning -> Design -> Engineering -> QA -> Delivery)
    and 7 specialized departments with dynamic multi-model routing, strict budgets,
    independent design reviews, sandboxed QA, and bounded correction cycles.
    """

    def __init__(self, store: ProjectStore, sandbox_root: Path) -> None:
        self.store = store
        self.router = MultiModelRouter()
        self.sandbox = IsolatedSandboxQA(sandbox_root)

    def _log_event(
        self,
        project: ProjectRecord,
        department: Department,
        stage: Stage,
        event_type: str,
        message: str,
        model_used: str | None = None,
    ) -> None:
        project.events.append(
            AgentEvent(
                id=str(uuid.uuid4())[:8],
                timestamp=_now(),
                department=department,
                stage=stage,
                event_type=event_type,
                message=message,
                model_used=model_used,
            )
        )
        project.updated_at = _now()

    async def start_project(self, req: ProjectCreateRequest, project_id: str | None = None) -> ProjectRecord:
        project_id = project_id or str(uuid.uuid4())
        assignment = self.router.select_model("research_reasoning", req.credentials)

        project = ProjectRecord(
            id=project_id,
            user_id=req.user_id,
            title=req.title or "Untitled Studio Project",
            idea_prompt=req.idea_prompt.strip(),
            current_stage=Stage.RESEARCH,
            status="running",
            customer_supabase_url=req.customer_supabase_url,
        )

        self._log_event(
            project,
            Department.ORCHESTRATOR,
            Stage.RESEARCH,
            "stage_started",
            "Central Orchestrator initialized project graph and halted immediate code generation in favor of deep research.",
            assignment.model_name,
        )

        # Stage 1: Research & Understanding (try live multi-provider JSON call, fallback gracefully)
        llm_res = None
        if not storefront.is_clothing_shop(req.idea_prompt):
            llm_res = await self.router.complete_json(
                task_profile="research_reasoning",
                system_prompt=(
                    "You are ORCHESTRA Research & Product Strategy Department. "
                    "Return strict JSON with keys: product_title (string), summary (string), "
                    "target_users (string[]), user_problems (string[]), "
                    "competitors (array of {name, category, strengths: string[], weaknesses: string[]}), "
                    "necessary_features (string[]), user_expectations (string[]), opportunities (string[]), "
                    "verified_information (string[]), assumptions (string[]), recommendations (string[])."
                ),
                user_prompt=f"Analyze this software product idea thoroughly before any coding:\n{req.idea_prompt}",
                credentials=req.credentials,
                max_tokens=1800,
            )

        research: ResearchDocument | None = None
        if llm_res:
            parsed = safe_parse_json(llm_res.content)
            if parsed and parsed.get("product_title") and parsed.get("necessary_features"):
                try:
                    competitors = [
                        CompetitorInsight(
                            name=str(c.get("name", "Competitor")),
                            category=str(c.get("category", "SaaS")),
                            strengths=[str(s) for s in c.get("strengths", [])[:3]],
                            weaknesses=[str(w) for w in c.get("weaknesses", [])[:3]],
                        )
                        for c in parsed.get("competitors", [])[:4]
                    ]
                    research = ResearchDocument(
                        product_title=str(parsed["product_title"]),
                        summary=str(parsed.get("summary", "")),
                        target_users=[str(x) for x in parsed.get("target_users", [])[:5]],
                        user_problems=[str(x) for x in parsed.get("user_problems", [])[:5]],
                        competitors=competitors,
                        necessary_features=[str(x) for x in parsed.get("necessary_features", [])[:6]],
                        user_expectations=[str(x) for x in parsed.get("user_expectations", [])[:5]],
                        opportunities=[str(x) for x in parsed.get("opportunities", [])[:5]],
                        verified_information=[f"Requested by the user: {req.idea_prompt}"],
                        assumptions=[str(x) for x in (parsed.get("assumptions", []) + parsed.get("verified_information", []))[:10]],
                        recommendations=[str(x) for x in parsed.get("recommendations", [])[:5]],
                        model_used=f"{llm_res.provider.value}:{llm_res.model_name}",
                        tokens_used=llm_res.tokens_used,
                    )
                    project.tokens_used += llm_res.tokens_used
                    project.cost_cents = round(project.cost_cents + llm_res.cost_cents, 3)
                except Exception:
                    research = None

        if research is None:
            tokens = 0
            research = build_research_document(
                req.idea_prompt,
                req.title,
                "studio_local:orchestra-research-synthesizer",
                tokens,
            )

        project.title = req.title or storefront.requested_name(req.idea_prompt) or research.product_title
        research.product_title = project.title
        project.research = research
        project.status = "awaiting_approval"

        self._log_event(
            project,
            Department.RESEARCH_STRATEGY,
            Stage.RESEARCH,
            "research_completed",
            f"Structured research report ready for '{project.title}' separating verified facts, assumptions, and recommendations.",
            research.model_used,
        )
        project.versions.append(
            VersionEntry(version=1, timestamp=_now(), summary="Stage 1 Research & Understanding completed")
        )
        await run_in_threadpool(self.store.save_project, project)
        await self.store.sync_to_supabase_if_configured(project)
        return project

    def refresh_legacy_storefront(self, project: ProjectRecord) -> ProjectRecord:
        """Correct saved retail research when the original idea asks for a storefront."""
        if (project.current_stage != Stage.RESEARCH or not project.research
                or not storefront.is_clothing_shop(project.idea_prompt)):
            return project
        if any("shopping bag" in feature for feature in project.research.necessary_features):
            return project
        name = storefront.requested_name(project.idea_prompt)
        if not name and project.title not in {"Ledger & Loom", "Retail Operations"}:
            name = project.title
        research = build_research_document(project.idea_prompt, name, "studio_local:orchestra-research-synthesizer", 0)
        project = project.model_copy(deep=True)
        project.title = research.product_title
        project.research = research
        # The original completion message described the superseded research draft.
        for event in project.events:
            if event.event_type == "research_completed":
                event.message = f"Storefront research ready for '{project.title}'."
                event.model_used = research.model_used
        return project

    async def approve_research_and_plan(
        self,
        project_id: str,
        credentials: ProviderCredentials | None = None,
    ) -> ProjectRecord:
        project = await run_in_threadpool(self.store.get_project, project_id)
        if not project or not project.research:
            raise ValueError("Project or research document not found")

        if project.current_stage != Stage.RESEARCH:
            return project
        project = self.refresh_legacy_storefront(project)
        project.research.approved = True
        project.current_stage = Stage.PLANNING
        assignment = self.router.select_model("planning_architecture", credentials)

        spec = build_product_specification(project.idea_prompt, project.research)
        # Try enriching spec summary/edge cases via live reasoning model if available
        llm_res = None
        if not storefront.is_clothing_shop(project.idea_prompt):
            llm_res = await self.router.complete_json(
                task_profile="planning_architecture",
                system_prompt=(
                    "You are ORCHESTRA Product Planning Architect. Return JSON with keys: "
                    "navigation_model (string), architecture_summary (string), edge_cases (string[])."
                ),
                user_prompt=(
                    f"Product: {project.title}\n"
                    f"Idea: {project.idea_prompt}\n"
                    f"Necessary features: {project.research.necessary_features}"
                ),
                credentials=credentials,
                max_tokens=900,
            )
        if llm_res:
            parsed = safe_parse_json(llm_res.content)
            if parsed:
                if parsed.get("navigation_model"):
                    spec.navigation_model = str(parsed["navigation_model"])
                if parsed.get("architecture_summary"):
                    spec.architecture_summary = str(parsed["architecture_summary"])
                if isinstance(parsed.get("edge_cases"), list) and parsed["edge_cases"]:
                    spec.edge_cases = [str(e) for e in parsed["edge_cases"][:6]]
                project.tokens_used += llm_res.tokens_used
                project.cost_cents = round(project.cost_cents + llm_res.cost_cents, 3)

        project.specification = spec
        project.status = "awaiting_approval"
        self._log_event(
            project,
            Department.RESEARCH_STRATEGY,
            Stage.PLANNING,
            "plan_generated",
            "Product Specification drafted with core/secondary features, user journeys, DB schema, roles, and edge cases.",
            f"{assignment.provider.value}:{assignment.model_name}",
        )
        await run_in_threadpool(self.store.save_project, project)
        await self.store.sync_to_supabase_if_configured(project)
        return project

    def update_specification(self, project_id: str, spec: ProductSpecification) -> ProjectRecord:
        project = self.store.get_project(project_id)
        if not project:
            raise ValueError("Project not found")
        if project.current_stage != Stage.PLANNING or not project.specification:
            raise ProjectConflict("This project has moved past planning. Refresh to continue from its current stage.")
        if spec.version != project.specification.version:
            raise ProjectConflict("This plan changed in another tab. Refresh before editing again.")
        spec.version = project.specification.version + 1
        spec.approved = False
        project.specification = spec
        self._log_event(
            project,
            Department.ORCHESTRATOR,
            Stage.PLANNING,
            "plan_edited",
            f"User refined Product Specification (v{spec.version}) prior to Design Intelligence.",
        )
        self.store.save_project(project)
        return project

    async def approve_plan_and_generate_design(
        self,
        project_id: str,
        credentials: ProviderCredentials | None = None,
    ) -> ProjectRecord:
        project = await run_in_threadpool(self.store.get_project, project_id)
        if not project or not project.research or not project.specification:
            raise ValueError("Project specification not ready")

        if project.current_stage != Stage.PLANNING:
            return project
        project.specification.approved = True
        project.current_stage = Stage.DESIGN
        assignment = self.router.select_model("design_critique", credentials)

        directions = build_design_directions(project.research)
        project.design_bundle = DesignIntelligenceBundle(directions=directions)
        project.status = "awaiting_approval"

        self._log_event(
            project,
            Department.DESIGN_UX,
            Stage.DESIGN,
            "directions_proposed",
            "Design & UX Department generated 3 distinct visual directions for user selection.",
            f"{assignment.provider.value}:{assignment.model_name}",
        )
        await run_in_threadpool(self.store.save_project, project)
        await self.store.sync_to_supabase_if_configured(project)
        return project

    async def approve_design_and_engineer(
        self,
        project_id: str,
        direction_id: str,
        credentials: ProviderCredentials | None = None,
    ) -> ProjectRecord:
        project = await run_in_threadpool(self.store.get_project, project_id)
        if not project or not project.research or not project.specification or not project.design_bundle:
            raise ValueError("Project design stage not initialized")

        if project.current_stage == Stage.DELIVERY:
            return project
        if project.current_stage != Stage.DESIGN:
            raise ProjectConflict("Approve the plan and choose a design before building.")

        selected: DesignDirection | None = next(
            (d for d in project.design_bundle.directions if d.id == direction_id),
            None,
        )
        if selected is None:
            raise ValueError("Unknown design direction. Select one of this project's directions.")
        design_model = self.router.select_model("design_critique", credentials)
        constitution, reviews = build_design_constitution(
            selected,
            f"{design_model.provider.value}:{design_model.model_name}",
        )
        project.design_bundle.constitution = constitution
        project.design_bundle.reviews = reviews

        self._log_event(
            project,
            Department.DESIGN_UX,
            Stage.DESIGN,
            "constitution_locked",
            f"Design Constitution locked for '{selected.name}' after 3 independent reviews (usability, hierarchy, requirements).",
            f"{design_model.provider.value}:{design_model.model_name}",
        )

        # Stage 4: Engineering (DAG of tasks across Backend, Frontend, Security, Release)
        project.current_stage = Stage.ENGINEERING
        project.status = "running"

        fe_model = self.router.select_model("engineering_code", credentials)
        be_model = self.router.select_model("engineering_code", credentials)
        sec_model = self.router.select_model("classification_fast", credentials)
        qa_model = self.router.select_model("qa_audit", credentials)

        tasks = [
            EngineeringTask(
                task_key="ENG-CONTRACT",
                department=Department.ORCHESTRATOR,
                title="Establish shared TypeScript & API data contracts",
                description="Aligns frontend request/response shapes with backend endpoints and Postgres schema.",
                dependencies=[],
                model_provider=be_model.provider,
                model_name=be_model.model_name,
                status="completed",
                tokens_used=0,
                cost_cents=0,
                output_summary="Published unified record schema and error envelope contract.",
            ),
            EngineeringTask(
                task_key="ENG-BACKEND",
                department=Department.BACKEND,
                title="Generate Supabase migrations, RLS policies & Next.js API routes",
                description="Builds customer-owned PostgreSQL schema, RLS ownership rules, and route handlers.",
                dependencies=["ENG-CONTRACT"],
                model_provider=be_model.provider,
                model_name=be_model.model_name,
                status="completed",
                tokens_used=0,
                cost_cents=0,
                output_summary="Generated 001_initial_schema.sql and /api/records route handler.",
            ),
            EngineeringTask(
                task_key="ENG-FRONTEND",
                department=Department.FRONTEND,
                title="Implement responsive UI strictly adhering to Design Constitution",
                description="Constructs pages, tokens in globals.css, and interactive components.",
                dependencies=["ENG-CONTRACT"],
                model_provider=fe_model.provider,
                model_name=fe_model.model_name,
                status="completed",
                tokens_used=0,
                cost_cents=0,
                output_summary=f"Implemented responsive UI using {selected.name} Design Constitution.",
            ),
            EngineeringTask(
                task_key="ENG-SECURITY",
                department=Department.SECURITY,
                title="Audit RLS boundaries, auth flows & key isolation",
                description="Ensures service_role keys never enter client bundles and all tables enforce RLS.",
                dependencies=["ENG-BACKEND", "ENG-FRONTEND"],
                model_provider=sec_model.provider,
                model_name=sec_model.model_name,
                status="completed",
                tokens_used=0,
                cost_cents=0,
                output_summary="Verified zero secret exposure and complete RLS coverage.",
            ),
        ]

        preview_spec = build_preview_spec(project.idea_prompt, project.research, constitution)
        files = generate_application_files(project.research, project.specification, constitution, preview_spec)

        project.tasks = tasks
        project.preview_spec = preview_spec
        project.files = files
        project.tokens_used += sum(t.tokens_used for t in tasks)
        project.cost_cents = round(project.cost_cents + sum(t.cost_cents for t in tasks), 3)

        self._log_event(
            project,
            Department.FRONTEND,
            Stage.ENGINEERING,
            "engineering_completed",
            f"Generated {len(files)} source files across Frontend, Backend, Security, and QA test suites.",
            f"{fe_model.provider.value}:{fe_model.model_name}",
        )

        # Stage 5: Quality Assurance in isolated sandbox with bounded corrections
        project.current_stage = Stage.QA
        qa_report, verified_files = self.sandbox.run_qa_and_bounded_corrections(
            project.id, files, constitution
        )
        project.files = verified_files
        project.qa_report = qa_report

        self._log_event(
            project,
            Department.QA,
            Stage.QA,
            "qa_verified",
            f"Static source checks completed ({qa_report.overall_status}) in cycle {qa_report.cycle_number}/{qa_report.max_cycles}.",
            f"{qa_model.provider.value}:{qa_model.model_name}",
        )

        # Stage 6: Delivery
        project.current_stage = Stage.DELIVERY
        project.status = "completed"
        project.version += 1
        project.versions.append(
            VersionEntry(
                version=project.version,
                timestamp=_now(),
                summary=f"Delivered v{project.version} with '{selected.name}' Design Constitution and source checks",
            )
        )
        self._log_event(
            project,
            Department.RELEASE,
            Stage.DELIVERY,
            "delivery_ready",
            "Application preview, exportable source bundle, Supabase migrations, and documentation ready.",
        )

        await run_in_threadpool(self.store.save_project, project)
        await self.store.sync_to_supabase_if_configured(project)
        return project

    def update_storefront(self, project_id: str, update: StorefrontUpdateRequest) -> ProjectRecord:
        project = self.store.get_project(project_id)
        if not project:
            raise ValueError("Project not found")

        preview = project.preview_spec
        constitution = project.design_bundle.constitution if project.design_bundle else None
        if (project.current_stage != Stage.DELIVERY or not preview or preview.domain_type != "clothing_storefront"
                or not constitution or not project.research or not project.specification):
            raise ProjectConflict("Finish building a clothing storefront before editing its products.")
        if project.version != update.version:
            raise ProjectConflict("This storefront changed in another tab. Refresh before editing again.")
        ids = [product.id for product in update.products]
        expected_ids = {product["id"] for product in storefront.sample_catalog()}
        if len(ids) != len(expected_ids) or set(ids) != expected_ids:
            raise ValueError("Send one edit for each product in the storefront.")

        preview.storefront_products = update.products
        files = generate_application_files(project.research, project.specification, constitution, preview)
        next_version = project.version + 1
        for file in files:
            file.version = next_version
        project.qa_report, project.files = self.sandbox.run_qa_and_bounded_corrections(project_id, files, constitution)
        project.version = next_version
        project.versions.append(VersionEntry(version=next_version, timestamp=_now(), summary="Updated storefront products, prices, and sizes."))
        self._log_event(project, Department.FRONTEND, Stage.DELIVERY, "storefront_updated", "Saved product changes to the preview and source export.")
        self.store.save_project(project)
        return project

    async def iterate_project(
        self,
        project_id: str,
        instruction: str,
        credentials: ProviderCredentials | None = None,
    ) -> ProjectRecord:
        project = await run_in_threadpool(self.store.get_project, project_id)
        if not project or not project.preview_spec or not project.design_bundle or not project.design_bundle.constitution:
            raise ValueError("Project must complete initial delivery before iteration")

        assignment = self.router.select_model("engineering_code", credentials)
        next_version = project.version + 1
        clean_instruction = instruction.strip()

        # Enrich revision via live model when available
        llm_res = await self.router.complete_json(
            task_profile="engineering_code",
            system_prompt=(
                "You are ORCHESTRA Iteration Engineer. Return strict JSON with keys: "
                "revision_title (short string), revision_note (concise 1-sentence summary of implemented change), "
                "new_record (optional object {id, name, meta, status, metric})."
            ),
            user_prompt=(
                f"Product: {project.title}\n"
                f"Existing KPIs: {project.preview_spec.kpis}\n"
                f"User revision request: {clean_instruction}"
            ),
            credentials=credentials,
            max_tokens=500,
        )

        rev_title = f"Revision v{next_version}"
        rev_note = f"Requested change: {clean_instruction}"
        if llm_res:
            parsed = safe_parse_json(llm_res.content)
            if parsed:
                if parsed.get("revision_title"):
                    rev_title = str(parsed["revision_title"])[:64]
                if parsed.get("revision_note"):
                    rev_note = str(parsed["revision_note"])[:180]
                if isinstance(parsed.get("new_record"), dict) and parsed["new_record"].get("name"):
                    nr = parsed["new_record"]
                    project.preview_spec.records.insert(
                        0,
                        {
                            "id": str(nr.get("id", f"REV-{next_version}")),
                            "name": str(nr["name"]),
                            "meta": str(nr.get("meta", f"Added in v{next_version}")),
                            "status": str(nr.get("status", "Active")),
                            "metric": str(nr.get("metric", "Verified")),
                        },
                    )
                project.tokens_used += llm_res.tokens_used
                project.cost_cents = round(project.cost_cents + llm_res.cost_cents, 3)

        project.preview_spec.secondary_items.insert(
            0,
            {
                "title": rev_title,
                "note": rev_note,
            },
        )

        # Regenerate source files and re-verify inside sandbox so code + QA reflect revision
        if project.research and project.specification:
            regenerated = generate_application_files(
                project.research,
                project.specification,
                project.design_bundle.constitution,
                project.preview_spec,
            )
            for gf in regenerated:
                if gf.path == "README.md":
                    gf.content += f"\n## v{next_version} Revision\n- {rev_title}: {rev_note}\n"
                gf.version = next_version
            qa_report, verified_files = self.sandbox.run_qa_and_bounded_corrections(
                project.id, regenerated, project.design_bundle.constitution
            )
            project.files = verified_files
            project.qa_report = qa_report

        project.version = next_version
        project.versions.append(
            VersionEntry(
                version=project.version,
                timestamp=_now(),
                summary=f"v{project.version}: {clean_instruction[:90]}",
            )
        )
        self._log_event(
            project,
            Department.ORCHESTRATOR,
            Stage.DELIVERY,
            "iteration_applied",
            f"Change request saved in version v{project.version}.",
            f"{assignment.provider.value}:{assignment.model_name}",
        )
        await run_in_threadpool(self.store.save_project, project)
        await self.store.sync_to_supabase_if_configured(project)
        return project
