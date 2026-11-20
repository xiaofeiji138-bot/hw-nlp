"""Exercise the deployed skeleton atlas and hit-test the bone outlines."""
import os

from playwright.sync_api import expect, sync_playwright


HIT_POINTS = """(svg) => {
  const hits = {};
  const samples = [.5, .25, .75, .1, .9, ...Array.from({length: 23}, (_, i) => (i + 1) / 24)];
  for (const bone of svg.querySelectorAll('[data-bone-id]')) {
    search: for (const path of bone.querySelectorAll('path')) {
      const box = path.getBBox();
      const matrix = path.getScreenCTM();
      for (const x of samples) for (const y of samples) {
        const point = new DOMPoint(box.x + box.width * x, box.y + box.height * y).matrixTransform(matrix);
        if (document.elementFromPoint(point.x, point.y)?.closest('[data-bone-id]') === bone) {
          hits[bone.dataset.boneId] = [point.x, point.y];
          break search;
        }
      }
    }
  }
  return hits;
}"""

url = os.getenv("DEMO_URL", "http://127.0.0.1:7860").rstrip("/") + "/"
with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    page = browser.new_page(viewport={"width": 1440, "height": 1280}, reduced_motion="reduce")
    page.goto(url)
    page.get_by_role("link", name="查看人体骨骼图谱").click()
    atlas = page.get_by_role("region", name="人体骨骼图谱")
    svg = atlas.locator(".skeleton-image")
    expect(svg).to_be_visible()
    svg.scroll_into_view_if_needed()
    assert svg.evaluate("""element => {
      const box = element.getBoundingClientRect();
      return document.elementFromPoint(box.x + box.width / 2, box.bottom - 10)?.closest('svg') === element;
    }"""), "The bottom of the film must not be covered by the chat composer."
    view = atlas.get_by_role("combobox", name="图版")
    lookup = atlas.get_by_role("combobox", name="按名称定位")
    bones = dict(lookup.locator("option").evaluate_all("items => items.filter(o => o.value).map(o => [o.value, o.text])"))
    views = view.locator("option").evaluate_all("items => items.map(o => o.value)")
    assert len(bones) == 206
    reachable = set()
    for plate in views:
        view.select_option(plate)
        svg.scroll_into_view_if_needed()
        reachable.update(svg.evaluate(HIT_POINTS))
    assert not (missing := set(bones) - reachable), {bone: bones[bone] for bone in missing}

    view.select_option("body")
    svg.scroll_into_view_if_needed()
    hits = svg.evaluate(HIT_POINTS)
    bone = next(identifier for identifier in hits if "股骨" in bones[identifier])
    point = hits[bone]
    page.mouse.move(*point)
    expect(svg.locator('[data-highlighted="true"]')).to_have_attribute("data-bone-id", bone)
    expect(atlas.get_by_role("heading", name=bones[bone], exact=True)).to_be_visible()
    assert atlas.locator(".skeleton-description p").last.inner_text().strip()
    page.mouse.click(*point)
    page.mouse.move(0, 0)
    expect(atlas.get_by_role("heading", name=bones[bone], exact=True)).to_be_visible()

    zoom = atlas.locator('output[aria-label="缩放比例"]')
    atlas.get_by_role("button", name="放大").click()
    expect(zoom).to_have_text("130%")
    atlas.get_by_role("button", name="缩小").click()
    expect(zoom).to_have_text("100%")
    svg.scroll_into_view_if_needed()
    box = svg.bounding_box()
    point = (box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    page.mouse.move(*point)
    page.mouse.wheel(0, -150)
    expect(zoom).not_to_have_text("100%")
    before_drag = svg.get_attribute("viewBox")
    page.mouse.down()
    page.mouse.move(point[0] + 52, point[1] + 40, steps=6)
    page.mouse.up()
    assert svg.get_attribute("viewBox") != before_drag
    svg.focus()
    page.keyboard.press("0")
    expect(zoom).to_have_text("100%")
    ossicle = next(identifier for identifier, name in bones.items() if "锤骨" in name)
    lookup.select_option(ossicle)
    expect(view).not_to_have_value("body")
    expect(svg.locator('[data-highlighted="true"]')).to_have_attribute("data-bone-id", ossicle)

    mobile = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    mobile.goto(url + "#skeleton-atlas")
    canvas = mobile.locator(".skeleton-image")
    canvas.scroll_into_view_if_needed()
    assert mobile.evaluate("document.documentElement.scrollWidth === innerWidth")
    mobile.touchscreen.tap(*canvas.evaluate(HIT_POINTS)[bone])
    expect(mobile.get_by_role("heading", name=bones[bone], exact=True)).to_be_visible()
    box = canvas.bounding_box()
    x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    touch = mobile.context.new_cdp_session(mobile)

    def fingers(gap):
        return [{"x": x - gap, "y": y, "id": 1}, {"x": x + gap, "y": y, "id": 2}]

    touch.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": fingers(25)})
    touch.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": fingers(62)})
    touch.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    expect(mobile.locator('output[aria-label="缩放比例"]')).not_to_have_text("100%")
    print(f"Verified {len(reachable)} individually reachable bones in {len(views)} views, desktop controls and touch zoom.")
