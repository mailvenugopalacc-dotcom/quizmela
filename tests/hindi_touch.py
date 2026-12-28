"""python tests/hindi_touch.py URL  Swipes and drags with real touch events."""
import json, re, sys
from playwright.sync_api import sync_playwright
from pathlib import Path
ID = {hi: rom for hi, rom in re.findall(r'w\("([^"]+)", "[^"]+", "([^"]+)"', (Path(__file__).parent.parent / "lib/hindi/content.ts").read_text())}
STUB = """window.__said=[];window.SpeechSynthesisUtterance=function(t){this.text=t};
Object.defineProperty(window,'speechSynthesis',{value:{speak:u=>{window.__said.push(u.text);setTimeout(()=>u.onend&&u.onend(),30)},cancel(){},getVoices:()=>[{lang:'hi-IN'}],addEventListener(){},removeEventListener(){}}});"""
STUB += "HTMLMediaElement.prototype.play=()=>Promise.reject();"

with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={"width": 390, "height": 760}, has_touch=True, is_mobile=True)
    page.add_init_script(STUB)
    page.goto(sys.argv[1] + "/hindi")
    page.get_by_role("button", name="Play").tap()
    cdp = page.context.new_cdp_session(page)
    def swipe(a, z, steps=10):
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": a[0], "y": a[1]}]})
        for i in range(1, steps + 1):
            cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": a[0] + (z[0] - a[0]) * i / steps, "y": a[1] + (z[1] - a[1]) * i / steps}]})
            page.wait_for_timeout(16)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    def open_game(g):
        page.get_by_role("button", name="🎮 Games").tap(); page.locator(f'[data-game="{g}"]').tap(); page.get_by_role("button", name="Start").tap(); page.wait_for_timeout(900)
    mid = lambda r: (r["x"] + r["width"] / 2, r["y"] + r["height"] / 2)

    open_game("slice")
    said = next(t for t in reversed(page.evaluate("window.__said")) if t in ID)
    fruit = page.locator(f'[data-word="{ID[said]}"]')
    fruit.evaluate("e => e.scrollIntoView({block: 'center'})")
    for _ in range(6):
        x, y = mid(fruit.bounding_box()); swipe((x, y - 70), (x, y + 70))
        page.wait_for_timeout(200)
        if page.get_by_text("✂️").count(): break
    sliced = page.get_by_text("✂️").count() == 1
    print("touch swipe slices fruit:", sliced)

    page.get_by_role("button", name="Leave game").tap()
    page.get_by_role("button", name="Journey").tap()
    open_game("build")
    tile = page.locator("button", has=page.locator('[data-part="0"]'))
    page.locator("[data-drop]").evaluate("e => e.scrollIntoView({block: 'center'})"); page.wait_for_timeout(300)
    swipe(mid(tile.bounding_box()), mid(page.locator("[data-drop]").bounding_box()), 14)
    page.wait_for_timeout(600)
    dragged = tile.count() == 0
    print("touch drag places a letter:", dragged)
    b.close()
sys.exit(0 if sliced and dragged else 1)
