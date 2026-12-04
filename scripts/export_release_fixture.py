"""Create a synthetic export for the isolated release test."""
import io
import json
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import zipfile

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
import main
from engine.orchestrator import CentralOrchestrator
from store import ProjectStore

fixture_dir = TemporaryDirectory()
root = Path(fixture_dir.name)
main.store = ProjectStore(root / "data")
main.orchestrator = CentralOrchestrator(main.store, root / "qa")

client = TestClient(main.app, headers={"Authorization": "Bearer " + "a" * 64})

def payload(response):
    response.raise_for_status()
    return response.json()

prompts = {
    "operations": "Manage inventory, track orders and understand weekly sales for a small clothing shop.",
    "booking": "Build a clinic appointment workspace named Willow Clinic. Avoid double-booking doctors.",
    "storefront": "Build me a e commerce store for clothing name orcs",
}
variant = sys.argv[1] if len(sys.argv) > 1 else "operations"
project = payload(client.post("/api/projects", json={"idea_prompt": prompts[variant]}))
if variant == "storefront":
    assert project["title"] == "Orcs"
    assert any("shopping bag" in feature for feature in project["research"]["necessary_features"])
route = "/api/projects/" + project["id"]
payload(client.post(route + "/plan"))
design = payload(client.post(route + "/design"))
direction = design["design_bundle"]["directions"][0]["id"]
built = payload(client.post(route + "/build", json={"direction_id": direction}))
if variant == "storefront":
    catalog_file = next(file for file in built["files"] if file["path"] == "src/catalog.json")
    catalog = json.loads(catalog_file["content"])
    catalog[0].update(name="Storm jacket", price=7250, sizes=["M", "L", "XXL"])
    edited = payload(client.put(route + "/storefront", json={"version": built["version"], "products": catalog}))
    assert edited["version"] == built["version"] + 1
    assert client.put(route + "/storefront", json={"version": built["version"], "products": catalog}).status_code == 409
archive = client.get(route + "/export")
archive.raise_for_status()
with zipfile.ZipFile(io.BytesIO(archive.content)) as bundle:
    if variant == "storefront":
        html = bundle.read("public/shop.html").decode()
        assert "<strong>Orcs</strong>" in html
        assert "Storm jacket" in html
        assert json.loads(bundle.read("src/catalog.json"))[0]["price"] == 7250
    bundle.extractall(Path(os.environ["RUNNER_TEMP"]) / "orchestra-example")
