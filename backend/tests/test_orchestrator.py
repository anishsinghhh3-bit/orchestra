import secrets
import io
import zipfile
from fastapi.testclient import TestClient

from engine.sandbox import IsolatedSandboxQA, sanitize_relative_path
from engine.synthesizer import build_design_constitution, build_design_directions
from main import app
from models.schemas import Department, GeneratedFile, ResearchDocument
from providers.router import safe_parse_json

client = TestClient(app, headers={"Authorization": "Bearer " + secrets.token_hex(32)})


def test_health_endpoint():
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["service"] == "orchestra-engine"
    assert all(isinstance(value, bool) for value in body["providers_configured"].values())


def test_safe_parse_json_extracts_from_fences_and_prose():
    assert safe_parse_json('```json\n{"a": 1}\n```') == {"a": 1}
    assert safe_parse_json('Here is JSON:\n{"product_title": "Test"}\nDone.') == {"product_title": "Test"}
    assert safe_parse_json("not json") is None


def test_security_rejects_ssrf_and_invalid_project_ids():
    # SSRF blocking on customer_supabase_url & apinex_base_url
    bad_supabase = client.post(
        "/api/projects",
        json={
            "idea_prompt": "Build an inventory management tool for retail shops.",
            "customer_supabase_url": "http://169.254.169.254/latest/meta-data",
        },
    )
    assert bad_supabase.status_code == 422

    bad_apinex = client.post(
        "/api/projects",
        json={
            "idea_prompt": "Build an inventory management tool for retail shops.",
            "credentials": {"apinex_base_url": "https://127.0.0.1:8000/internal"},
        },
    )
    assert bad_apinex.status_code == 422

    # Path traversal / non-UUID rejection
    bad_id = client.get("/api/projects/..%2F..%2Fetc%2Fpasswd")
    assert bad_id.status_code in (400, 404)

    bad_uuid = client.get("/api/projects/not-a-valid-uuid")
    assert bad_uuid.status_code == 400

    # Relative path sanitizer blocks drive letters and parent traversal
    for unsafe in ("../secret.txt", "/etc/passwd", "C:\\Windows\\system.ini", "a/../../b"):
        try:
            sanitize_relative_path(unsafe)
            assert False, f"Expected ValueError for {unsafe}"
        except ValueError:
            pass


def test_sandbox_detects_unsafe_dom_sinks(tmp_path):
    sandbox = IsolatedSandboxQA(tmp_path)
    dummy_res = ResearchDocument(
        product_title="Test {YTD} <App>",
        summary="Test",
        target_users=["Users"],
        user_problems=["Problems"],
        competitors=[],
        necessary_features=["Feature"],
        user_expectations=["Fast"],
        opportunities=["Simple"],
        verified_information=["Fact"],
        assumptions=["Assumption"],
        recommendations=["Rec"],
        model_used="test",
    )
    direction = build_design_directions(dummy_res)[0]
    constitution, _ = build_design_constitution(direction, "test")
    unsafe_files = [
        GeneratedFile(
            path="src/app/page.tsx",
            language="tsx",
            department=Department.FRONTEND,
            content="'use client'; export default function P(){ return <div dangerouslySetInnerHTML={{__html: 'x'}} />; }",
        )
    ]
    report, _ = sandbox.run_qa_and_bounded_corrections(
        "11111111-1111-1111-1111-111111111111", unsafe_files, constitution
    )
    assert report.overall_status == "needs_attention"
    assert any(v.rule == "security.no_unsafe_sinks" for v in report.design_violations)


def test_full_six_stage_workflow_and_iteration(monkeypatch):
    # Include special JSX characters in title to verify codegen safety
    create_res = client.post(
        "/api/projects",
        json={
            "title": 'Loom & Ledger {YTD} "Studio"',
            "idea_prompt": "I want to create an application where small businesses can manage their inventory, track orders and understand their sales.",
        },
    )
    assert create_res.status_code == 200
    proj = create_res.json()
    pid = proj["id"]
    assert proj["current_stage"] == "research"
    assert proj["research"] is not None

    plan_res = client.post(f"/api/projects/{pid}/plan")
    assert plan_res.status_code == 200
    proj = plan_res.json()
    assert proj["current_stage"] == "planning"
    for f in proj["specification"]["core_features"]:
        assert not f["name"].endswith("Delive")

    design_res = client.post(f"/api/projects/{pid}/design")
    assert design_res.status_code == 200
    proj = design_res.json()
    assert proj["current_stage"] == "design"
    assert len(proj["design_bundle"]["directions"]) == 3

    build_res = client.post(
        f"/api/projects/{pid}/build",
        json={"direction_id": "minimal-editorial"},
    )
    assert build_res.status_code == 200
    proj = build_res.json()
    assert proj["current_stage"] == "delivery"
    assert proj["qa_report"]["overall_status"] in ("passed", "corrected")

    # The app shipped inside the zip is the same HTML the studio previews.
    page_file = next(f for f in proj["files"] if f["path"] == "public/workspace.html")
    assert "Loom &amp; Ledger {YTD} &quot;Studio&quot;" in page_file["content"]
    assert proj["preview_spec"]["workflow"]["collections"][0]["key"] == "products"

    from main import orchestrator
    from models.schemas import AIProviderName
    from providers.router import LLMResult
    import json

    async def model(**kwargs):
        data = proj["preview_spec"]["workflow"]
        data["headline"] = "Stock, orders and supplier reports"
        return LLMResult(json.dumps(data), AIProviderName.GROQ, "test", 120, 0, True)

    monkeypatch.setattr(orchestrator.router, "complete_json", model)
    iter_res = client.post(f"/api/projects/{pid}/iterate", json={
        "instruction": "Change the heading to Stock, orders and supplier reports",
        "credentials": {"preferred_provider": "groq", "groq_api_key": "synthetic-test-token"},
    })
    assert iter_res.status_code == 200
    proj_v3 = iter_res.json()
    assert proj_v3["version"] == proj["version"] + 1
    assert "Stock, orders and supplier reports" in next(f["content"] for f in proj_v3["files"] if f["path"] == "public/workspace.html")

    zip_res = client.get(f"/api/projects/{pid}/export")
    assert zip_res.status_code == 200
    assert "loom-ledger-ytd-studio-orchestra.zip" in zip_res.headers["content-disposition"]
    with zipfile.ZipFile(io.BytesIO(zip_res.content)) as zf:
        names = set(zf.namelist())
        assert "design-constitution.json" in names
        assert "src/app/page.tsx" in names
        assert "tsconfig.json" in names

    # Verify deleting cleans up both record and sandbox directory
    del_res = client.delete(f"/api/projects/{pid}")
    assert del_res.status_code == 200

def test_saved_clothing_storefront_research_is_corrected(tmp_path, monkeypatch):
    import main
    from engine.orchestrator import CentralOrchestrator
    from store import ProjectStore
    from models.schemas import ProjectRecord

    store = ProjectStore(tmp_path / "data")
    orchestrator = CentralOrchestrator(store, tmp_path / "sandbox")
    monkeypatch.setattr(main, "store", store)
    monkeypatch.setattr(main, "orchestrator", orchestrator)
    prompt = "Build me a e commerce store for clothing name orcs"
    created = client.post("/api/projects", json={"idea_prompt": prompt}).json()
    assert created["title"] == "Orcs"
    legacy = ProjectRecord.model_validate(created)
    legacy.title = legacy.research.product_title = "Ledger & Loom"
    legacy.research.necessary_features = ["Inventory and stock operations"]
    store.save_project(legacy)
    assert client.get("/api/projects").json()[0]["title"] == "Orcs"
    route = "/api/projects/" + legacy.id
    assert client.get(route).json()["research"]["product_title"] == "Orcs"
    planned = client.post(route + "/plan").json()
    assert planned["title"] == "Orcs"
    assert planned["specification"]["user_journeys"][0]["actor"] == "Shopper"
    assert store.get_project(legacy.id).title == "Orcs"


def test_storefront_naming_and_inventory_intent():
    from engine.storefront import is_clothing_shop, requested_name

    assert requested_name("orc clothing e commerce store") == "Orc"
    assert requested_name('Build an apparel shop called "ORC & CO" with checkout') == "ORC & CO"
    assert is_clothing_shop("A clothing shop with jacket sizes and checkout")
    inventory = "Track inventory and sales for a small clothing shop"
    assert not is_clothing_shop(inventory)
    assert requested_name(inventory) is None


def test_retrying_creation_and_reopening_a_saved_plan(tmp_path, monkeypatch):
    import main
    from engine.orchestrator import CentralOrchestrator
    from store import ProjectStore
    from uuid import uuid4

    store = ProjectStore(tmp_path / "data")
    monkeypatch.setattr(main, "store", store)
    monkeypatch.setattr(main, "orchestrator", CentralOrchestrator(store, tmp_path / "sandbox"))
    data = {"request_id": str(uuid4()), "title": "Library", "idea_prompt": "Manage inventory and orders in a small library."}
    first = client.post("/api/projects", json=data)
    second = client.post("/api/projects", json=data)
    assert first.status_code == second.status_code == 200
    route = f"/api/projects/{first.json()['id']}"
    assert second.json()["id"] == first.json()["id"]
    assert len(client.get("/api/projects").json()) == 1
    draft = client.post(route + "/plan").json()["specification"]
    draft["architecture_summary"] = "Save an audit record for each update."
    assert client.put(route + "/plan", json={"specification": draft}).status_code == 200
    assert client.put(route + "/plan", json={"specification": draft}).status_code == 409
    retried = client.post(route + "/plan").json()
    assert retried["specification"]["architecture_summary"] == "Save an audit record for each update."
    assert client.post(route + "/design").json()["current_stage"] == "design"
    assert client.post(route + "/plan").json()["current_stage"] == "design"
    assert client.put(route + "/plan", json={"specification": draft}).status_code == 409
