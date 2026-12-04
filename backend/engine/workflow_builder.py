"""Compile a saved workflow blueprint into the app used by preview and export."""
from __future__ import annotations

import html
import json
import re
from pathlib import Path

from engine.storefront import requested_name
from models.schemas import (
    DatabaseTableSpec, Department, FeatureItem, GeneratedFile, PageRouteSpec, ProductSpecification,
    RolePermissionSpec, UserJourney,
)
from models.workflow import WorkflowBlueprint
from providers.router import safe_parse_json

ASSETS = Path(__file__).with_name("workflow_assets")

BLUEPRINT_INSTRUCTIONS = """
You are a senior product engineer designing a real browser app from the user's brief.
Return only a JSON workflow blueprint. The platform compiles your data into working forms, record editing,
lookups, filters, CSV downloads, count metrics and record actions. Do not output code or include passwords.
Use the product's vocabulary, 1-5 related collections and key workflows specific to the brief.
For time-slot scheduling use date and time fields, a resource relation or select, and unique_together
on resource/date/time. Include a status action to cancel and set ignore_conflict_value to that option.
For inventories use nonnegative quantities with a numeric delta action. For team processes use actionable statuses.
Limitations list requested capabilities outside this runtime (payments, login, shared server sync, live email).
Do not imply those capabilities work. Use only synthetic samples. Keep identifiers stable on revisions.
Color choices: indigo, forest, ember, slate, ocean. Use a sharp headline stating what the user can do.
Return JSON with name, headline, description, color, collections, limitations.
Every collection: key,label,singular,description,title_field,fields,actions,unique_together,ignore_conflict_value,status_field,sample_rows.
Optional collection properties may be omitted when unused. unique_together is a single flat array of field keys such as ["resource","date","time"]. Field keys are lowercase with underscores.
Every field: key,label,kind,required,options,target,minimum. Omit options unless select; omit target unless relation.
Kinds: text,long_text,email,number,money,date,time,select,checkbox,relation.
Actions are objects with label,field and either value (an existing select option) or delta (a numeric change).
Use optional when:["Open",...] containing valid statuses so actions apply only to appropriate states.
sample_rows are arrays of objects with field keys and synthetic data. Omit empty fields and relations in sample rows.
"""


def field(key, label, kind="text", **options):
    return {"key": key, "label": label, "kind": kind, **options}


def status(*options):
    return field("status", "Status", "select", options=list(options))


def baseline_workflow(idea: str, title: str) -> WorkflowBlueprint:
    lower = idea.lower()
    limits = ["Records are saved in the browser that runs the export."]
    if re.search(r"\b(?:appointment|booking|clinic|schedule|reservation)\b", lower):
        regular = "appointment" if re.search(r"\b(?:clinic|doctor|patient|appointment)\b", lower) else "booking"
        plural = regular.capitalize() + "s"
        return WorkflowBlueprint.model_validate({
            "name": title, "headline": f"Manage {regular}s without double-booking",
            "description": f"Reserve a time, see upcoming {regular}s, and release a slot when plans change.",
            "color": "ocean", "limitations": limits + ["Public booking and email reminders require a server integration."],
            "collections": [{
                "key": "appointments", "label": plural, "singular": regular, "title_field": "customer",
                "description": "A resource can only be booked once per date and time.",
                "fields": [field("customer", "Name"), field("resource", "Resource", "select",
                    options=["Room A", "Room B"] if regular == "booking" else ["Dr. Patel", "Dr. Morgan"]),
                    field("date", "Date", "date"), field("time", "Time", "time"),
                    status("Confirmed", "Completed", "Canceled"), field("note", "Notes", "long_text", required=False)],
                "status_field": "status", "unique_together": ["resource", "date", "time"],
                "ignore_conflict_value": "Canceled",
                "actions": [{"label": "Complete", "field": "status", "value": "Completed", "when": ["Confirmed"]},
                            {"label": "Cancel booking", "field": "status", "value": "Canceled", "when": ["Confirmed"]}],
            }],
        })
    if re.search(r"\b(?:inventory|stock|warehouse|supplier|sku)\b", lower):
        return WorkflowBlueprint.model_validate({
            "name": title, "headline": "Know what’s in stock before it runs out",
            "description": "Track products and orders, adjust quantities, and export your records.",
            "color": "forest", "limitations": limits + ["Online orders and supplier integrations require separate setup."],
            "collections": [
                {"key": "products", "label": "Products", "singular": "product", "title_field": "name",
                 "description": "Update stock from each row. Stock stays at zero or above.", "unique_together": ["sku"],
                 "fields": [field("name", "Product name"), field("sku", "SKU"),
                            field("quantity", "Stock", "number", minimum=0), field("price", "Unit price", "money", minimum=0),
                            status("Active", "Archived")], "status_field": "status",
                 "actions": [{"label": "Restock +1", "field": "quantity", "delta": 1},
                             {"label": "Use one unit", "field": "quantity", "delta": -1}],
                 "sample_rows": [{"name": "Canvas tote", "sku": "DEMO-101", "quantity": 12, "price": 24, "status": "Active"}]},
                {"key": "orders", "label": "Orders", "singular": "order", "title_field": "customer",
                 "fields": [field("customer", "Customer"), field("product", "Product", "relation", target="products"),
                            field("units", "Units", "number", minimum=1), status("Open", "Fulfilled", "Canceled")],
                 "status_field": "status", "actions": [{"label": "Mark fulfilled", "field": "status", "value": "Fulfilled", "when": ["Open"]}]},
            ],
        })
    if re.search(r"\b(?:agency|milestone|portal|client|freelance|deliverable)\b", lower):
        return WorkflowBlueprint.model_validate({
            "name": title, "headline": "Keep milestones and decisions in one place",
            "description": "Organize client projects, track due dates, and follow up on feedback.",
            "color": "indigo", "limitations": limits + ["Client sign-in, payments and file uploads require integrations."],
            "collections": [
                {"key": "projects", "label": "Projects", "singular": "project", "title_field": "name",
                 "fields": [field("name", "Project name"), field("client", "Client"),
                            field("due", "Due date", "date", required=False), status("Active", "Complete")],
                 "status_field": "status", "actions": [{"label": "Complete", "field": "status", "value": "Complete"}]},
                {"key": "milestones", "label": "Milestones", "singular": "milestone", "title_field": "name",
                 "fields": [field("name", "Milestone"), field("project", "Project", "relation", target="projects"),
                            field("date", "Due date", "date"), status("Planned", "In review", "Done")], "status_field": "status",
                 "actions": [{"label": "Send to review", "field": "status", "value": "In review"},
                             {"label": "Mark done", "field": "status", "value": "Done"}]},
                {"key": "feedback", "label": "Feedback", "singular": "feedback", "title_field": "subject",
                 "fields": [field("subject", "Subject"), field("project", "Project", "relation", target="projects"),
                            field("note", "Feedback", "long_text"), status("Open", "Resolved")], "status_field": "status",
                 "actions": [{"label": "Resolve", "field": "status", "value": "Resolved"}]},
            ],
        })
    match = re.search(r"\b(?:track|manage|log|organize)\s+(?:my\s+|our\s+|a list of\s+)?([a-z][a-z-]+)\b", lower)
    records = match.group(1).capitalize() if match else "Items"
    return WorkflowBlueprint.model_validate({
        "name": title, "headline": f"Organize {records.lower()} in one place",
        "description": idea[:280].strip(), "limitations": limits + ["This brief uses a general tracking workflow without a connected model."],
        "color": "slate",
        "collections": [{
            "key": "entries", "label": records, "singular": "entry", "title_field": "name",
            "fields": [field("name", "Name"), field("due", "Due date", "date", required=False),
                       field("note", "Notes", "long_text", required=False), status("New", "In progress", "Done")],
            "status_field": "status", "actions": [{"label": "Mark done", "field": "status", "value": "Done"}],
        }],
    })


def baseline_specification(blueprint: WorkflowBlueprint) -> ProductSpecification:
    core = []
    for collection in blueprint.collections:
        capabilities = ["Create and edit records", "Search and export CSV"] + [action.label for action in collection.actions]
        if collection.unique_together:
            capabilities.append("Prevent duplicates for " + ", ".join(collection.unique_together))
        core.append(FeatureItem(id=f"workflow-{collection.key}", name=collection.label,
                                description=collection.description or f"Manage {collection.label.lower()}.",
                                priority="core", acceptance_criteria=capabilities))
    return ProductSpecification(
        core_features=core, secondary_features=[],
        user_journeys=[UserJourney(name=f"Manage {entry.label.lower()}", actor="Workspace user",
                                   steps=[f"Open {entry.label}", f"Create a {entry.singular}", "Edit or apply an action", "Filter or download records"])
                      for entry in blueprint.collections],
        page_structure=[PageRouteSpec(route=f"/#{entry.key}", title=entry.label,
                                      purpose=entry.description or f"Work with {entry.label.lower()}.",
                                      key_components=["Record editor", "Search", "CSV download"])
                        for entry in blueprint.collections],
        navigation_model="Tabs open each collection in the same app.",
        architecture_summary="The exported Next.js app runs a data-driven workspace with typed forms, record validation, and browser storage.",
        database_requirements=[DatabaseTableSpec(table_name=entry.key, purpose=f"Stores {entry.label.lower()}.",
                                                 columns=[f"{item.key} {item.kind.value}" for item in entry.fields],
                                                 rls_policy="Browser-local data; no shared database")
                               for entry in blueprint.collections],
        roles_permissions=[RolePermissionSpec(role="Workspace user", capabilities=["Create, edit, download and delete local records"],
                                              restrictions=["No shared accounts or server permissions are configured."])],
        edge_cases=blueprint.limitations,
    )


def workflow_title(idea: str, supplied: str | None, fallback: str) -> str:
    name = supplied or requested_name(idea) or fallback
    return name.strip()[:75] or "Product workspace"


def parse_model_blueprint(response: str, title: str) -> WorkflowBlueprint:
    payload = safe_parse_json(response)
    if not payload:
        raise ValueError("Model did not return a workflow")
    for collection in payload.get("collections", []) if isinstance(payload.get("collections"), list) else []:
        if isinstance(collection, dict):
            unique = collection.get("unique_together")
            if isinstance(unique, list) and len(unique) == 1 and isinstance(unique[0], list):
                collection["unique_together"] = unique[0]
    blueprint = WorkflowBlueprint.model_validate({**payload, "name": title})
    if not any("browser" in item.lower() for item in blueprint.limitations):
        blueprint.limitations = ["Records are saved in the browser that runs the export.", *blueprint.limitations[:7]]
    return blueprint


def export_workflow(files: list[GeneratedFile], blueprint: WorkflowBlueprint, storage_id: str, direction: str) -> list[GeneratedFile]:
    keep = {"package.json", "tsconfig.json", "src/app/layout.tsx", "src/app/globals.css",
            "postcss.config.mjs", "playwright.config.ts"}
    output = [file for file in files if file.path in keep]

    def add(path, content, language, department):
        output.append(GeneratedFile(path=path, content=content, language=language, department=department))

    config = json.dumps({"blueprint": blueprint.model_dump(mode="json"), "storage": storage_id}, ensure_ascii=True).replace("<", r"\u003c")
    template = (ASSETS / "workspace.html").read_text(encoding="utf8")
    runtime = (ASSETS / "runtime.js").read_text(encoding="utf8")
    document = re.sub(r"@@(TITLE|DESIGN|LAYOUT|CONFIG|RUNTIME)@@", lambda match: {
        "TITLE": html.escape(blueprint.name), "DESIGN": blueprint.color,
        "LAYOUT": {"minimal-editorial":"editorial", "modern-sophisticated":"balanced", "dense-functional":"compact"}.get(direction, "balanced"),
        "CONFIG": config, "RUNTIME": runtime,
    }[match[1]], template)
    add("public/workspace.html", document, "html", Department.FRONTEND)
    add("src/app/page.tsx", 'import { redirect } from "next/navigation";\nexport default function Home() { redirect("/workspace.html"); }\n', "tsx", Department.FRONTEND)
    add("workspace-blueprint.json", json.dumps(blueprint.model_dump(mode="json"), indent=2), "json", Department.FRONTEND)
    for template_path, export_path in [("app.test.ts", "tests/app.test.ts"), ("e2e.spec.ts", "tests/e2e.spec.ts")]:
        add(export_path, (ASSETS / template_path).read_text(encoding="utf8"), "typescript", Department.QA)
    add("README.md", (
        f"# {blueprint.name}\n\nRun `npm install`, then `npm run dev`. The export runs the same app as the studio preview.\n\n"
        "The application stores new records in your browser. CSV export is available in each collection.\n\n"
        "## Scope\n" + "\n".join(f"- {item}" for item in blueprint.limitations)
        + "\n\nRun `npm test`, `npm run build`, `npx playwright install chromium`, then `npm run test:e2e`.\n"
    ), "markdown", Department.RELEASE)
    return output
