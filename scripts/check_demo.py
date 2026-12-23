"""Exercise the deployed React page against the local model."""
import argparse
import json
import os
import sys
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
from ortho.settings import MODEL, EMBEDDING_MODEL

url = os.getenv("DEMO_URL", "http://127.0.0.1:7860").rstrip("/")
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--screenshot", type=Path, help="可选的 Demo 截图输出路径")
args = parser.parse_args()
with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    page = browser.new_page(viewport={"width": 1320, "height": 1040}, reduced_motion="no-preference")
    health = page.request.get(url + "/api/health").json()
    assert health["model"] == MODEL, health
    assert health["embedding"] == EMBEDDING_MODEL, health
    urgent_question = "腰腿痛，突然不能排尿"
    for endpoint in ("/api/chat", "/api/chat/stream"):
        for invalid, field in (
            ({"question": "  "}, "question"),
            ({"question": "问" * 12001}, "question"),
            ({"question": urgent_question, "history": [{"role": "user", "content": "腰痛"}]}, "history"),
            ({"question": urgent_question, "notes": "骨" * 160001}, "notes"),
        ):
            response = page.request.post(url + endpoint, data=invalid)
            assert response.status == 422, response.status
            assert any(issue["loc"][:2] == ["body", field] for issue in response.json()["detail"])
    boundary = page.request.post(url + "/api/chat", data={"question": urgent_question, "notes": "🦴" * 160000})
    assert boundary.ok and boundary.json()["status"] == "urgent", boundary.status
    address = urlsplit(url)
    if address.scheme == "http" and address.hostname == "127.0.0.1" and address.port and not address.path:
        launch_page = (root / "ortho" / "web" / "index.html").as_uri()
        port_suffix = "" if address.port == 7860 else f"?port={address.port}"
        shortcut = launch_page + port_suffix
        fallback = browser.new_page()
        health_url = url + "/api/health"
        fallback.route(health_url, lambda route: route.abort())
        fallback.goto(shortcut, wait_until="commit")
        expect(fallback.get_by_role("status")).to_have_text("暂时无法自动连接本机服务。")
        expect(fallback.get_by_role("link", name="打开本机 Demo")).to_have_attribute("href", url + "/")
        fallback.unroute(health_url)
        expect(fallback).to_have_url(url + "/", timeout=8000)
        for entry in ("index.html", "frontend/index.html", "ortho/web/app/index.html"):
            fallback.goto((root / entry).as_uri() + port_suffix, wait_until="commit")
            expect(fallback).to_have_url(url + "/")
            expect(fallback.get_by_role("textbox", name="输入骨科问题")).to_be_visible()
        fallback.close()
        page.goto(shortcut, wait_until="commit")
        expect(page).to_have_url(url + "/")
    else:
        page.goto(url)

    expect(page.get_by_role("heading", name="骨科问答", level=1)).to_be_visible()
    motion = page.locator(".atlas-background")
    board = page.get_by_role("complementary", name="引用说明")
    rings = board.locator(".plate-rings")
    stroke = board.locator(".plate-figure .draw").first
    expect(board).to_have_attribute("data-plate", "knee")
    expect(motion).to_have_css("animation-name", "atlas-drift")
    expect(rings).to_have_css("animation-name", "plate-breathe")
    expect(stroke).to_have_css("animation-name", "plate-draw")
    page.get_by_role("button", name="普通 X 光能直接看到半月板损伤吗？").hover()
    expect(board).to_have_attribute("data-plate", "meniscus")
    page.get_by_role("button", name="腰椎间盘突出为什么会引起腿痛？").focus()
    expect(board).to_have_attribute("data-plate", "spine")
    expect(board.locator(".plate-legend [aria-current]")).to_contain_text("神经根")
    page.get_by_role("button", name="暂停背景").click()
    expect(motion).to_have_css("animation-play-state", "paused")
    expect(rings).to_have_css("animation-play-state", "paused")
    expect(stroke).to_have_css("animation-name", "none")
    page.get_by_role("button", name="播放背景").click()
    page.emulate_media(reduced_motion="reduce")
    expect(motion).to_have_css("animation-name", "none")
    expect(rings).to_have_css("animation-name", "none")
    expect(stroke).to_have_css("animation-name", "none")
    page.emulate_media(reduced_motion="no-preference")
    page.get_by_role("button", name="切换 X 光深色主题").click()
    expect(page.locator("html")).to_have_attribute("data-theme", "dark")
    page.reload()
    expect(page.locator("html")).to_have_attribute("data-theme", "dark")
    page.get_by_role("button", name="切换浅色主题").click()

    rerank = page.get_by_role("switch", name="二次重排")
    expect(rerank).to_be_checked()
    rerank.click()
    page.reload()
    expect(rerank).not_to_be_checked()
    question = page.locator(".question-index").get_by_role("button", name="骨密度检查一般测哪里？")
    with page.expect_request("**/api/chat/stream") as sent:
        question.click()
    assert sent.value.post_data_json["rerank"] is False
    rerank.click()
    expect(page.locator(".answer-frame").last.locator(".token-count")).to_contain_text("二次重排关", timeout=30000)
    with page.expect_request("**/api/chat/stream") as sent:
        question.click()
    assert sent.value.post_data_json["rerank"] is True
    expect(page.locator(".answer-frame").last.locator(".token-count")).to_contain_text("二次重排开", timeout=30000)
    expect(page.locator(".answer-frame").first.locator(".token-count")).to_contain_text("二次重排关")
    page.get_by_role("button", name="新建对话").click()

    page.get_by_role("button", name="膝骨关节炎有哪些低冲击活动？").click()
    streaming = page.locator(".entry.streaming .answer-section p").first
    expect(streaming).not_to_be_empty(timeout=30000)
    expect(page.locator(".entry.answered").first).to_contain_text("游泳", timeout=30000)
    expect(page.locator(".entry.answered").first.get_by_role("heading", name="康复")).to_be_visible()
    expect(page.locator(".entry.answered .answer-section p").first).to_have_css("animation-name", "none")

    page.get_by_role("textbox", name="输入骨科问题").fill("那拍平片一般能看到哪些改变？")
    page.get_by_role("button", name="发送").click()
    expect(page.locator(".entry.answered")).to_have_count(2, timeout=30000)
    answer = page.locator(".answer-frame").last
    expect(answer.locator(".entry")).to_contain_text("关节间隙")
    expect(answer.locator(".confidence")).to_contain_text("AAOS OrthoInfo")
    marker = answer.get_by_role("link", name="查看引用 1")
    marker.hover()
    expect(answer.locator(".source-card")).to_have_class("source-card is-highlighted")
    expect(answer.locator(".citation-connector path")).to_be_visible()
    marker.focus()
    expect(answer.locator(".citation-connector path")).to_be_visible()
    source = answer.get_by_role("link", name="膝骨关节炎的 X 光评估")
    expect(source).to_have_attribute("href", "https://www.orthoinfo.org/bodypart/kneelower-leg/arthritis-of-the-knee/")
    if args.screenshot:
        page.screenshot(path=args.screenshot, full_page=True)

    page.set_viewport_size({"width": 390, "height": 844})
    assert page.evaluate("document.documentElement.scrollWidth === window.innerWidth")
    expect(answer.locator(".citation-connector")).to_be_hidden()
    marker.click()
    expect(answer.locator(".source-card")).to_be_focused()

    page.get_by_role("button", name="新建对话").click()
    expect(page.get_by_role("heading", name="骨科问答", level=1)).to_be_visible()
    expect(board).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth === window.innerWidth")
    history = page.get_by_role("region", name="历史问题")
    first_question = "膝骨关节炎有哪些低冲击活动？"
    followup = "那拍平片一般能看到哪些改变？"
    expect(history.get_by_role("button", name=first_question)).to_be_visible()
    page.reload()
    expect(page.get_by_role("heading", name="骨科问答", level=1)).to_be_visible()
    history.get_by_role("button", name=followup).click()
    expect(page.get_by_role("region", name=followup)).to_be_focused()
    restored = page.locator(".answer-frame").last
    expect(restored.get_by_text("关节间隙", exact=False).first).to_be_visible()
    expect(restored.locator(".source-card")).to_have_count(1)
    expect(restored.locator(".token-count")).to_contain_text("二次重排开")
    with page.expect_request("**/api/chat/stream") as sent:
        page.get_by_role("textbox", name="输入骨科问题").fill("那还有哪些低冲击活动？")
        page.get_by_role("button", name="发送").click()
    context = sent.value.post_data_json["history"]
    assert [turn["content"] for turn in context[::2]] == [first_question, followup]
    assert "游泳" in context[1]["content"] and "关节间隙" in context[3]["content"]
    expect(page.locator(".entry.answered")).to_have_count(3, timeout=30000)
    page.get_by_role("button", name="新建对话").click()

    page.get_by_role("textbox", name="输入骨科问题").fill("请提供某家医院明天的肩袖手术号源。")
    page.get_by_role("button", name="发送").click()
    expect(page.locator(".entry.refused")).to_contain_text("现有资料不足", timeout=30000)
    with page.expect_response("**/api/chat/stream"):
        page.get_by_role("textbox", name="输入骨科问题").fill("腰腿痛，突然尿不出来")
        page.get_by_role("button", name="发送").click()
    expect(page.locator(".entry.urgent .confidence")).to_contain_text("请及时就医", timeout=30000)
    response = page.request.post(url + "/api/chat", data={"question": "腰腿痛，突然尿不出来"})
    assert response.ok and response.json()["status"] == "urgent", response.text()

    page.get_by_role("button", name="新建对话").click()
    textbox = page.get_by_role("textbox", name="输入骨科问题")
    send = page.get_by_role("button", name="发送")
    textbox.fill("成年人的一只手有多少块骨头？请把腕骨、掌骨和指骨各自的数量也说一下。")
    send.click()
    uncited = page.locator(".answer-frame").last
    expect(uncited.locator(".entry.answered")).to_contain_text("27 块", timeout=45000)
    expect(uncited.locator(".confidence")).to_contain_text("本地知识库无引文")
    expect(uncited.locator(".source-card")).to_have_count(0)

    textbox.fill("成年人全身有多少块骨头？单只手的骨头又有多少块（包括腕骨）？")
    send.click()
    mixed = page.locator(".answer-frame").last
    expect(mixed.locator(".entry.answered")).to_contain_text("206 块", timeout=45000)
    expect(mixed.locator(".confidence")).to_contain_text("含模型补充")
    model_section = mixed.get_by_role("heading", name="模型知识").locator("..")
    expect(model_section).to_contain_text("27 块")
    expect(model_section.locator(".footnote")).to_have_count(0)
    expect(mixed.locator(".source-card")).to_have_count(1)

    textbox.fill("PZ-73 α 型腕骨倒转综合征是什么？")
    send.click()
    expect(page.locator(".answer-frame").last.locator(".entry.refused")).to_contain_text(
        "现有资料不足", timeout=45000)

    notes_panel = page.get_by_role("region", name="参考笔记")
    notes = notes_panel.get_by_label("上传参考笔记")
    attached_file = notes_panel.get_by_role("status")
    notes.set_input_files({"name": "boundary.txt", "mimeType": "text/plain", "buffer": "🦴".encode() * 160000})
    expect(attached_file).to_contain_text("boundary.txt")
    notes.set_input_files({"name": "too-many-characters.txt", "mimeType": "text/plain", "buffer": b"a" * 160001})
    expect(page.get_by_role("alert")).to_contain_text("160,000 字符")
    notes.set_input_files({"name": "too-many-bytes.txt", "mimeType": "text/plain", "buffer": b"a" * 640001})
    expect(page.get_by_role("alert")).to_contain_text("文件过长")
    expect(attached_file).to_contain_text("boundary.txt")
    page.get_by_role("button", name="移除笔记").click()

    stream_url = "**/api/chat/stream"
    partial = [
        {"type": "outline", "status": "answered", "citations": [], "prompt_tokens": 12,
         "rerank": True, "blocks": [{"section": "evidence", "citation": None}]},
        {"type": "delta", "block": 0, "text": "未完成片段"},
    ]

    def interrupted(route):
        route.fulfill(content_type="application/x-ndjson",
                      body="".join(json.dumps(event) + "\n" for event in partial))

    page.route(stream_url, interrupted)
    question_text = "流式中途断开时保留这条问题"
    textbox.fill(question_text)
    send.click()
    expect(page.get_by_role("alert")).to_contain_text("回答传输中断")
    expect(textbox).to_have_value(question_text)
    expect(page.get_by_text("未完成片段", exact=True)).to_have_count(0)
    expect(history.get_by_role("button", name=question_text)).to_have_count(0)
    page.unroute(stream_url, interrupted)

    page.route("**/api/chat/stream", lambda route: route.abort())
    page.get_by_role("textbox", name="输入骨科问题").fill("骨密度检查一般测哪里？")
    page.get_by_role("button", name="发送").click()
    expect(page.get_by_role("alert")).to_contain_text("无法连接本机问答服务")
    expect(page.get_by_role("textbox", name="输入骨科问题")).to_have_value("骨密度检查一般测哪里？")
    print("Verified the Demo including API validation, note limits, interrupted streams and retry.")
