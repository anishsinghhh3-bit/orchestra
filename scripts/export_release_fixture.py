"""Create a synthetic export for the isolated release test."""
import io
import os
from pathlib import Path
import sys
import zipfile

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from main import app

client = TestClient(app, headers={"Authorization": "Bearer " + "a" * 64})

def payload(response):
    response.raise_for_status()
    return response.json()

prompts = {
    "operations": "Manage inventory, track orders and understand weekly sales for a small clothing shop.",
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
payload(client.post(route + "/build", json={"direction_id": direction}))
archive = client.get(route + "/export")
archive.raise_for_status()
with zipfile.ZipFile(io.BytesIO(archive.content)) as bundle:
    if variant == "storefront":
        assert "<strong>Orcs</strong>" in bundle.read("public/shop.html").decode()
    bundle.extractall(Path(os.environ["RUNNER_TEMP"]) / "orchestra-example")
