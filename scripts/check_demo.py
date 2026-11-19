"""Exercise the real browser and capture the two-turn demo."""
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


root = Path(__file__).resolve().parents[1]
url = os.getenv("DEMO_URL", "http://127.0.0.1:7860")
with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    page = browser.new_page(viewport={"width": 1320, "height": 1040})
    health = page.request.get(url + "/api/health").json()
    assert health["model"] == "mlx-community/Qwen3.5-9B-4bit", health
    assert health["embedding"] == "mlx-community/Qwen3-Embedding-0.6B-8bit", health
    if url.rstrip("/") == "http://127.0.0.1:7860":
        page.goto((root / "ortho" / "web" / "index.html").as_uri(), wait_until="commit")
        expect(page).to_have_url("http://127.0.0.1:7860/")
    else:
        page.goto(url)
    expect(page.locator("#hero-title")).to_be_visible()
    expect(page.locator(".hero-art")).to_have_js_property("complete", True)
    assert page.locator(".hero-art").evaluate("(image) => image.naturalWidth > 0")
    page.locator(".example").first.click()
    streaming = page.locator(".entry.streaming")
    expect(streaming.locator("p")).not_to_be_empty(timeout=30000)
    expect(streaming.locator(".source")).to_have_count(0)
    expect(page.locator(".entry.answered")).to_contain_text("游泳", timeout=30000)
    page.get_by_role("textbox", name="输入骨科问题").fill("那拍平片一般能看到哪些改变？")
    page.get_by_role("button", name="发送").click()
    expect(page.locator(".entry.answered")).to_have_count(2, timeout=30000)
    expect(page.locator(".entry.answered").last).to_contain_text("关节间隙")
    source = page.get_by_text("KOA-3 · 膝骨关节炎的 X 光评估", exact=True)
    source.click()
    expect(page.get_by_role("link", name="查看原文 · AAOS OrthoInfo")).to_have_attribute(
        "href", "https://www.orthoinfo.org/bodypart/kneelower-leg/arthritis-of-the-knee/"
    )
    page.screenshot(path=str(root / "docs" / "demo.png"), full_page=True)
    page.get_by_role("button", name="新建对话").click()
    expect(page.locator("#hero-title")).to_be_visible()
    page.get_by_role("textbox", name="输入骨科问题").fill("请提供某家医院明天的肩袖手术号源。")
    page.get_by_role("button", name="发送").click()
    expect(page.locator(".entry.refused")).to_contain_text("现有资料不足", timeout=30000)
    response = page.request.post(url + "/api/chat", data={"question": "腰腿痛，突然尿不出来"})
    assert response.ok and response.json()["status"] == "urgent", response.text()
    page.set_viewport_size({"width": 390, "height": 844})
    assert page.evaluate("document.documentElement.scrollWidth === window.innerWidth")
    expect(page.get_by_role("button", name="骨密度检查一般测哪里？")).to_be_visible()
    page.route("**/api/chat/stream", lambda route: route.abort())
    page.get_by_role("textbox", name="输入骨科问题").fill("骨密度检查一般测哪里？")
    page.get_by_role("button", name="发送").click()
    expect(page.get_by_role("status")).to_contain_text("无法连接本机问答服务")
    expect(page.get_by_role("textbox", name="输入骨科问题")).to_have_value("骨密度检查一般测哪里？")
    print("Verified direct file redirect, incremental output, manual submit, source URL, refusal, urgent redirection, mobile width, and connection errors")
