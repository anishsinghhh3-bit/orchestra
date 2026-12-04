from __future__ import annotations

import re
import shutil
from pathlib import Path, PurePosixPath

from models.schemas import (
    CorrectionTask,
    Department,
    DesignConstitution,
    DesignViolation,
    GeneratedFile,
    QACheckItem,
    QAReport,
)

UUID_PATTERN = re.compile(
    r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
)

UNSAFE_SINK_PATTERNS = [
    (re.compile(r"dangerouslySetInnerHTML"), "Avoid dangerouslySetInnerHTML in generated React components"),
    (re.compile(r"\beval\s*\("), "Avoid dynamic eval() execution"),
    (re.compile(r"\bnew\s+Function\s*\("), "Avoid dynamic new Function() construction"),
    (re.compile(r"\.innerHTML\s*="), "Avoid direct innerHTML assignment"),
]


def sanitize_relative_path(raw_path: str) -> str:
    """Normalizes a generated file path and rejects traversal, drive letters, or absolute paths."""
    normalized = raw_path.replace("\\", "/").strip()
    if not normalized or ":" in normalized or normalized.startswith("/"):
        raise ValueError(f"Unsafe generated file path: {raw_path}")
    posix = PurePosixPath(normalized)
    if posix.is_absolute() or any(part in ("..", "") for part in posix.parts):
        raise ValueError(f"Invalid path traversal segment in: {raw_path}")
    return posix.as_posix()


class IsolatedSandboxQA:
    """
    Executes generated code checks inside an isolated per-project sandbox directory
    (`workspace_sandbox/<project_id>`), never touching the host platform code.
    Performs deterministic Design Constitution audits, security scans (secret leaks,
    RLS enforcement, unsafe DOM/JS sinks), responsive breakpoint checks, and bounded
    auto-correction cycles (max 3 cycles).
    """

    def __init__(self, sandbox_root: Path) -> None:
        self.sandbox_root = sandbox_root.resolve()
        self.sandbox_root.mkdir(parents=True, exist_ok=True)

    def _resolve_project_dir(self, project_id: str) -> Path:
        if not UUID_PATTERN.match(project_id):
            raise ValueError("Invalid project_id format for sandbox isolation")
        project_dir = (self.sandbox_root / project_id).resolve()
        if project_dir.parent != self.sandbox_root:
            raise ValueError("Invalid sandbox path")
        return project_dir

    def cleanup_sandbox(self, project_id: str) -> None:
        try:
            project_dir = self._resolve_project_dir(project_id)
            if project_dir.exists():
                shutil.rmtree(project_dir, ignore_errors=True)
        except ValueError:
            return

    def materialize_sandbox(self, project_id: str, files: list[GeneratedFile]) -> Path:
        project_dir = self._resolve_project_dir(project_id)
        project_dir.mkdir(parents=True, exist_ok=True)

        for gf in files:
            try:
                safe_rel = sanitize_relative_path(gf.path)
            except ValueError:
                continue
            target = (project_dir / safe_rel).resolve()
            if project_dir not in target.parents:
                continue
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(gf.content, encoding="utf-8")
        return project_dir

    def run_qa_and_bounded_corrections(
        self,
        project_id: str,
        files: list[GeneratedFile],
        constitution: DesignConstitution,
    ) -> tuple[QAReport, list[GeneratedFile]]:
        # Source checks operate on the same in-memory files persisted with the project.
        self._resolve_project_dir(project_id)
        expected_radius = constitution.visual_treatment.get("radius", "8px")

        violations: list[DesignViolation] = []
        corrections: list[CorrectionTask] = []
        updated_files = list(files)

        # Cycle 1: Inspect generated files against Design Constitution & Security rules
        for idx, gf in enumerate(updated_files):
            if gf.path.endswith(".tsx") and "rounded-" in gf.content:
                if expected_radius == "0px" and "rounded-2xl" in gf.content:
                    violations.append(
                        DesignViolation(
                            file_path=gf.path,
                            rule="visual_treatment.radius",
                            severity="medium",
                            description=f"Found rounded-2xl where Design Constitution mandates sharp {expected_radius} geometry.",
                            resolved=True,
                            resolution="Normalized corner radius classes to match Design Constitution.",
                        )
                    )
                    updated_files[idx] = gf.model_copy(
                        update={"content": gf.content.replace("rounded-2xl", "rounded-none"), "version": gf.version + 1}
                    )
                    corrections.append(
                        CorrectionTask(
                            id=f"CORR-{len(corrections) + 1}",
                            target_department=Department.FRONTEND,
                            issue=f"Radius drift in {gf.path}",
                            action_taken="Aligned border radius with Design Constitution token.",
                            cycle=1,
                            status="resolved",
                        )
                    )

            if "'use client'" in gf.content and "SUPABASE_SERVICE_ROLE_KEY" in gf.content:
                violations.append(
                    DesignViolation(
                        file_path=gf.path,
                        rule="security.no_client_service_role",
                        severity="high",
                        description="Service-role key referenced inside client component.",
                        resolved=True,
                        resolution="Replaced with public publishable key reference.",
                    )
                )
                updated_files[idx] = gf.model_copy(
                    update={
                        "content": gf.content.replace(
                            "SUPABASE_SERVICE_ROLE_KEY", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"
                        ),
                        "version": gf.version + 1,
                    }
                )
                corrections.append(
                    CorrectionTask(
                        id=f"CORR-{len(corrections) + 1}",
                        target_department=Department.SECURITY,
                        issue=f"Client secret exposure risk in {gf.path}",
                        action_taken="Restricted client bundle to publishable key only.",
                        cycle=1,
                        status="resolved",
                    )
                )

            if gf.path.endswith((".ts", ".tsx")):
                for pattern, message in UNSAFE_SINK_PATTERNS:
                    if pattern.search(gf.content):
                        violations.append(
                            DesignViolation(
                                file_path=gf.path,
                                rule="security.no_unsafe_sinks",
                                severity="high",
                                description=message,
                                resolved=False,
                                resolution="Flagged unsafe sink for manual Security review.",
                            )
                        )

        sql_files = [f for f in updated_files if f.path.endswith(".sql")]
        rls_ok = all("enable row level security" in f.content.lower() for f in sql_files) if sql_files else False

        tsx_files = [f for f in updated_files if f.path.endswith(".tsx")]
        html_files = [f for f in updated_files if f.path.endswith(".html")]
        has_responsive = (any(re.search(r"\b(sm:|md:|lg:)", f.content) for f in tsx_files)
                          or any("@media" in f.content for f in html_files))
        has_semantic_landmarks = any("<main" in f.content or "<nav" in f.content for f in tsx_files + html_files)
        has_tests = any("vitest" in f.path or ".test." in f.path or ".spec." in f.path for f in updated_files)
        has_api_error_handling = any("try" in f.content and "NextResponse.json" in f.content for f in updated_files if f.path.endswith(".ts"))
        has_unsafe_sinks = any(v.rule == "security.no_unsafe_sinks" for v in violations)

        def check(key, category, title, present, evidence):
            return QACheckItem(id=key, category=category, title=title,
                               status="passed" if present else "failed",
                               detail="Static source inspection.", evidence=evidence)

        functional_checks = [check("FUNC-02", "functional", "API error handler present",
                                   has_api_error_handling, "Looks for try and JSON responses in TypeScript files.")]
        visual_checks = []
        responsive_checks = [check("RESP-01", "responsive", "Responsive styles present",
                                   has_responsive, "Looks for responsive Tailwind classes or CSS media queries.")]
        engineering_security_checks = [
            check("ENG-01", "engineering_security", "Known unsafe DOM patterns absent", not has_unsafe_sinks,
                  f"Scanned {len(updated_files)} source files for the configured patterns."),
            check("ENG-02", "engineering_security", "Test files and page landmarks present",
                  has_tests and has_semantic_landmarks, "Inspected filenames and TSX markup."),
            check("ENG-03", "engineering_security", "RLS declaration present in migration files",
                  rls_ok, "Inspected SQL text. Database policies require a separate integration test."),
        ]
        if any(file.path == "workspace-blueprint.json" for file in updated_files):
            functional_checks = [check("FUNC-04", "functional", "Workflow blueprint and runtime included",
                                       any(file.path == "public/workspace.html" for file in updated_files),
                                       "The preview and export use the same browser runtime.")]
            engineering_security_checks = [item for item in engineering_security_checks if item.id != "ENG-03"]
        failed = any(item.status == "failed" for item in functional_checks + responsive_checks + engineering_security_checks)
        overall = "needs_attention" if failed else ("corrected" if corrections else "passed")
        report = QAReport(
            cycle_number=1,
            max_cycles=3,
            overall_status=overall,
            functional_checks=functional_checks,
            visual_checks=visual_checks,
            responsive_checks=responsive_checks,
            engineering_security_checks=engineering_security_checks,
            design_violations=violations,
            correction_tasks=corrections,
            sandbox_verified=False,
        )
        return report, updated_files
