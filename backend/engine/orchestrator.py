from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi.concurrency import run_in_threadpool
from pydantic import ValidationError

from engine import storefront
from engine.workflow_builder import (
    BLUEPRINT_INSTRUCTIONS, baseline_workflow, export_workflow, parse_model_blueprint, workflow_title,
)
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

    async def compile_workflow(self, project, preview, constitution, credentials, instruction=None):
        name = workflow_title(project.idea_prompt, project.title, preview.app_name)
        explicit_key = bool(credentials and (credentials.groq_api_key or credentials.gemini_api_key))
        if instruction and not explicit_key:
            raise ProjectConflict("Connect a Groq or Gemini key in Studio settings to change the workflow from a prompt.")
        result = None
        if explicit_key:
            brief = {
                "brief": project.idea_prompt,
                "plan": project.specification.model_dump(mode="json"),
                "design": constitution.selected_direction_name,
                "current_blueprint": preview.workflow.model_dump(mode="json") if preview.workflow else None,
                "change_request": instruction,
            }
            result = await self.router.complete_json(
                task_profile="workflow_blueprint", system_prompt=BLUEPRINT_INSTRUCTIONS,
                user_prompt=json.dumps(brief), credentials=credentials, max_tokens=6400, provider_only=True,
            )
            if not result:
                raise ProjectConflict("The model could not complete the build. Check your key or try a different provider.")
        if result:
            tokens = result.tokens_used
            cost = result.cost_cents
            try:
                blueprint = parse_model_blueprint(result.content, name)
            except (ValueError, ValidationError) as error:
                problems = error.errors(include_input=False, include_context=False, include_url=False)[:8] if isinstance(error, ValidationError) else [str(error)]
                result = await self.router.complete_json(
                    task_profile="workflow_blueprint",
                    system_prompt=BLUEPRINT_INSTRUCTIONS + "\nRepair the invalid blueprint. Return the complete JSON object.",
                    user_prompt=json.dumps({"request": brief, "previous_output": result.content, "validation_errors": problems}),
                    credentials=credentials, max_tokens=5800, provider_only=True,
                )
                if not result:
                    raise ProjectConflict("The model could not repair its workflow. Try a more specific brief.") from error
                tokens += result.tokens_used
                cost += result.cost_cents
                try:
                    blueprint = parse_model_blueprint(result.content, name)
                except (ValueError, ValidationError) as repair_error:
                    raise ProjectConflict("The model returned a workflow Orchestra could not validate. Try a more specific brief or change request.") from repair_error
            if instruction and preview.workflow:
                current = {collection.key: {field.key: field.kind for field in collection.fields}
                           for collection in preview.workflow.collections}
                updated = {collection.key: {field.key: field.kind for field in collection.fields}
                           for collection in blueprint.collections}
                if not all(updated.get(key, {}).items() >= fields.items() for key, fields in current.items()):
                    raise ProjectConflict("That change would remove or change an existing field. Try adding a field or changing its label instead.")
            if instruction and preview.workflow == blueprint:
                raise ProjectConflict("The model returned the existing workflow. Describe the field, screen, or action you want changed.")
            preview.workflow_source = f"{result.provider.value}:{result.model_name}"
            project.tokens_used += tokens
            project.cost_cents = round(project.cost_cents + cost, 3)
        else:
            blueprint = baseline_workflow(project.idea_prompt, name)
            preview.workflow_source = "Orchestra workflow compiler"
        preview.workflow = blueprint
        base_files = generate_application_files(project.research, project.specification, constitution, preview)
        return export_workflow(base_files, blueprint, project.id, constitution.selected_direction_id)

    async def approve_design_and_engineer(
        self,
        project_id: str,
        direction_id: str,
        credentials: ProviderCredentials | None = None,
        *, rebuild: bool = False, expected_version: int | None = None,
    ) -> ProjectRecord:
        project = await run_in_threadpool(self.store.get_project, project_id)
        if not project or not project.research or not project.specification or not project.design_bundle:
            raise ValueError("Project design stage not initialized")

        previous_preview = project.preview_spec
        rebuilding = (project.current_stage == Stage.DELIVERY and rebuild
                      and previous_preview is not None and previous_preview.workflow is None)
        if rebuilding and expected_version != project.version:
            raise ProjectConflict("This project changed. Reopen it before rebuilding.")
        if project.current_stage == Stage.DELIVERY and not rebuilding:
            return project
        if project.current_stage != Stage.DESIGN and not rebuilding:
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
            f"Design Constitution locked for '{selected.name}'.",
            f"{design_model.provider.value}:{design_model.model_name}",
        )

        # Stage 4: Engineering (DAG of tasks across Backend, Frontend, Security, Release)
        project.current_stage = Stage.ENGINEERING
        project.status = "running"

        preview_spec = build_preview_spec(project.idea_prompt, project.research, constitution)
        if preview_spec.domain_type == "clothing_storefront":
            if rebuilding and previous_preview:
                preview_spec.storefront_products = previous_preview.storefront_products
            files = generate_application_files(project.research, project.specification, constitution, preview_spec)
        else:
            files = await self.compile_workflow(project, preview_spec, constitution, credentials)
        tasks = [
            EngineeringTask(
                task_key="BUILD",
                department=Department.FRONTEND,
                title="Compile the preview and source export",
                description="The preview and downloaded application use the same source.",
                dependencies=[],
                model_provider=AIProviderName.STUDIO_LOCAL,
                model_name="orchestra-compiler",
                status="completed",
                output_summary=f"Built {len(files)} files using {preview_spec.workflow_source or 'the storefront compiler'}.",
            )
        ]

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
            preview_spec.workflow_source or "orchestra-storefront-compiler",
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
            "orchestra-source-checks",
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

        if project.preview_spec.workflow:
            files = await self.compile_workflow(project, project.preview_spec, project.design_bundle.constitution,
                                                credentials, instruction.strip())
            project.version += 1
            for file in files:
                file.version = project.version
            project.qa_report, project.files = self.sandbox.run_qa_and_bounded_corrections(
                project.id, files, project.design_bundle.constitution,
            )
            project.versions.append(VersionEntry(version=project.version, timestamp=_now(), summary=instruction.strip()[:120]))
            self._log_event(project, Department.FRONTEND, Stage.DELIVERY, "workflow_updated",
                            "Updated the running workflow and export.", project.preview_spec.workflow_source)
            await run_in_threadpool(self.store.save_project, project)
            return project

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
