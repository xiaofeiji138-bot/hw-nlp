"""Windows CI only: real retrieval models, tiny generated chat fixture, actual HTTP server."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT), str(ROOT / "tests")]
from ortho.settings import INDEX

if os.name != "nt" or os.environ.get("GITHUB_ACTIONS") != "true" or INDEX.exists():
    raise SystemExit("Run only on a fresh Windows Actions checkout.")

from playwright.sync_api import expect, sync_playwright
from test_torch_backend import tiny_models
from ortho.data import evidence
from ortho.retrieval import Index, build
from ortho.reranker import Reranker


def prepare():
    # Avoid building the unrelated CMB exam corpus on shared runners.
    INDEX.parent.mkdir(exist_ok=True)
    build(list(evidence()), INDEX)
    index = Index()
    docs = index.candidates("网球肘叫什么", "evidence", limit=5)
    print("Retrieved", [doc["id"] for doc in docs])
    assert docs[0]["id"] == "TEN-1"
    ranked = Reranker().rank("网球肘叫什么", docs[::-1])
    print("Reranked", [doc["id"] for doc in ranked])
    assert ranked[0]["id"] == "TEN-1"


def check_page(url):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        page = browser.new_page()
        page.goto((ROOT / "index.html").as_uri(), wait_until="commit")
        expect(page).to_have_url(url, timeout=15000)
        box = page.get_by_role("textbox", name="输入骨科问题")
        for question, urgent in [("腰腿痛，突然不能排尿", True), ("崴脚后有哪些表现？", False)]:
            box.fill(question)
            with page.expect_response("**/api/chat/stream", timeout=120000) as reply:
                box.press("Enter")
            # Chrome can discard a consumed streaming body. Check the rendered result
            # here and inspect the raw NDJSON independently via the HTTP client.
            assert reply.value.ok and "ndjson" in reply.value.headers["content-type"]
            if urgent:
                expect(page.locator(".entry.urgent .confidence")).to_contain_text("请及时就医", timeout=30000)
                page.get_by_role("button", name="新建对话").click()
            else:
                meta = page.locator(".entry .token-count").last
                expect(meta).to_contain_text("模型输入", timeout=150000)
                expect(meta).to_contain_text("二次重排开")
                print("Chrome finished", meta.inner_text())
        response = page.request.post(url + "api/chat/stream", data={"question": "腰腿痛，突然不能排尿"})
        events = [json.loads(line) for line in response.text().splitlines()]
        assert [event["type"] for event in events] == ["progress", "outline", "delta", "done"]
        assert events[-1]["status"] == "urgent"
        print("Stream completed", events[-1]["status"])
        browser.close()


if __name__ == "__main__":
    prepare()
    url = "http://127.0.0.1:7860/"
    with tempfile.TemporaryDirectory() as tmp:
        tiny_models(Path(tmp))
        env = dict(os.environ, ORTHO_MODEL=str(Path(tmp) / "chat"), HF_HUB_OFFLINE="1")
        process = subprocess.Popen([str(ROOT / "启动骨科问答.bat")], cwd=ROOT, env=env)
        try:
            for _ in range(120):
                if process.poll() is not None:
                    raise RuntimeError("Windows launcher stopped before readiness")
                try:
                    with urlopen(url + "api/health", timeout=2) as response:
                        assert json.load(response)["model"] == "local override"
                    break
                except OSError:
                    time.sleep(1)
            else:
                raise TimeoutError("Windows server did not start")
            check_page(url)
        finally:
            if process.poll() is None:
                subprocess.run(["taskkill", "/PID", str(process.pid), "/T", "/F"], check=True)
                process.wait(timeout=15)
