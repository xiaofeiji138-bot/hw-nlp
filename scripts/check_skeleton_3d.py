"""Check the shipped mesh inventory and its browser interactions."""
import json
import os
from pathlib import Path
import struct
import subprocess

from playwright.sync_api import expect, sync_playwright


root = Path(__file__).resolve().parents[1]
catalog_url = (root / "frontend/src/skeleton-data.js").as_uri()
catalog = json.loads(subprocess.check_output([
    "node", "--input-type=module", "-e",
    f"import {{skeletonPlates}} from {json.dumps(catalog_url)};"
    "console.log(JSON.stringify([...new Set(skeletonPlates.flatMap(p=>p.bones.map(b=>b.id)))]))",
], text=True))
model = (root / "frontend/src/assets/adult-skeleton.glb").read_bytes()
inventory = json.loads(model[20:20 + struct.unpack_from("<I", model, 12)[0]])
meshes = {node["extras"]["boneId"] for node in inventory["nodes"] if "mesh" in node}
assert len(inventory["meshes"]) == len(meshes) == 206
assert meshes == set(catalog)

url = os.getenv("DEMO_URL", "http://127.0.0.1:7860").rstrip("/") + "/#skeleton-atlas"

def enter_three(page):
    page.goto(url)
    atlas = page.get_by_role("region", name="人体骨骼图谱")
    atlas.get_by_role("button", name="3D 骨架").click()
    return atlas


def frame(page):
    page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 1440, "height": 1220})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    atlas = enter_three(page)
    expect(atlas.get_by_role("group", name="三维查看控制")).to_be_visible(timeout=30000)
    canvas = atlas.get_by_role("img", name="可旋转的人体 3D 骨架")
    canvas.scroll_into_view_if_needed()
    box = canvas.bounding_box()
    x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    front = canvas.screenshot()
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 105, y - 20, steps=7)
    page.mouse.up()
    frame(page)
    assert canvas.screenshot() != front

    rotated = canvas.screenshot()
    page.mouse.move(x, y)
    page.mouse.down(button="right")
    page.mouse.move(x + 58, y + 30, steps=5)
    page.mouse.up(button="right")
    frame(page)
    assert canvas.screenshot() != rotated

    atlas.get_by_role("button", name="重置视角").click()
    frame(page)
    # The left femoral shaft is on the image's right in the front view.
    pointer = (box["x"] + box["width"] * .541, box["y"] + box["height"] * .61)
    page.mouse.move(*pointer)
    expect(atlas.get_by_role("heading", name="左股骨", exact=True)).to_be_visible()
    page.mouse.click(*pointer)
    page.mouse.move(0, 0)
    expect(atlas.get_by_role("heading", name="左股骨", exact=True)).to_be_visible()

    lookup = atlas.get_by_role("combobox", name="按名称定位")
    lookup.select_option("left-malleus")
    isolate = atlas.get_by_role("button", name="单看所选骨骼")
    isolate.click()
    expect(isolate).to_have_attribute("aria-pressed", "true")
    expect(atlas.get_by_role("heading", name="左锤骨", exact=True)).to_be_visible()
    frame(page)
    isolated = canvas.screenshot()
    atlas.get_by_role("button", name="放大", exact=True).click()
    frame(page)
    assert canvas.screenshot() != isolated
    atlas.get_by_role("button", name="二维图版", exact=True).click()
    expect(atlas.locator("svg.skeleton-image")).to_be_visible()
    assert not errors, errors

    mobile = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    atlas = enter_three(mobile)
    expect(atlas.get_by_role("group", name="三维查看控制")).to_be_visible(timeout=30000)
    canvas = atlas.locator("canvas.skeleton-three-canvas")
    canvas.scroll_into_view_if_needed()
    assert mobile.evaluate("document.documentElement.scrollWidth === innerWidth")
    box = canvas.bounding_box()
    x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    before = canvas.screenshot()
    touch = mobile.context.new_cdp_session(mobile)
    touch.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
    touch.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x + 65, "y": y}]})
    touch.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    frame(mobile)
    assert canvas.screenshot() != before

    before = canvas.screenshot()
    for event_type, gap in (("touchStart", 22), ("touchMove", 60), ("touchEnd", 0)):
        points = [{"x": x - gap, "y": y, "id": 1}, {"x": x + gap, "y": y, "id": 2}] if gap else []
        touch.send("Input.dispatchTouchEvent", {"type": event_type, "touchPoints": points})
    frame(mobile)
    assert canvas.screenshot() != before

    no_webgl = browser.new_page()
    no_webgl.add_init_script("""(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        return type.startsWith('webgl') ? null : original.call(this, type, ...args);
      };
    })()""")
    atlas = enter_three(no_webgl)
    expect(atlas.get_by_text("当前浏览器无法使用三维渲染。", exact=True)).to_be_visible()
    atlas.get_by_role("button", name="返回二维图版").click()
    expect(atlas.locator("svg.skeleton-image")).to_be_visible()
    print("Verified 206 3D meshes, rotation, pan, picking, isolation, zoom, touch and 2D fallback.")
