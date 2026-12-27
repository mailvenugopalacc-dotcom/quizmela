"""python tests/road_e2e.py URL [shots]  Plays the letter garden, vowel kitchen, आज road and letter stories as a child would."""
import json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

URL, OUT = sys.argv[1], Path(sys.argv[2] if len(sys.argv) > 2 else "/tmp/road-shots")
OUT.mkdir(parents=True, exist_ok=True)
STUB = """window.__said=[];window.SpeechSynthesisUtterance=function(t){this.text=t};
Object.defineProperty(window,'speechSynthesis',{value:{speak:u=>{window.__said.push(u.text);setTimeout(()=>u.onend&&u.onend(),30)},cancel(){},getVoices:()=>[{lang:'hi-IN'}],addEventListener(){},removeEventListener(){}}});
HTMLMediaElement.prototype.play=function(){window.__said.push('clip:'+this.src.split('/').pop().replace('.mp3',''));setTimeout(()=>this.onended&&this.onended(),30);return Promise.resolve()};"""
BY_ID = {str(v): k for k, v in json.loads((Path(__file__).parent.parent / "lib/hindi/voice.json").read_text()).items()}
LETTERS = list("नलमरकघपसअ") + ["आ"]
problems, shots = [], set()

def saved(page): return page.evaluate("JSON.parse(localStorage.getItem('quizmela-hindi'))")
def shot(page, name):
    if name in shots: return
    shots.add(name); page.wait_for_timeout(350); page.screenshot(path=str(OUT / f"{name}.png"))
    if page.evaluate("document.documentElement.scrollWidth - innerWidth") > 1: problems.append(f"{name}: scrolls sideways")
    over = page.evaluate("""() => { const nav = document.querySelector('nav[aria-label=Sections]'); const limit = nav ? nav.getBoundingClientRect().top : innerHeight;
      return Math.round(Math.max(0, ...[...document.querySelectorAll('[data-choice],[data-part],[data-slot],[data-trace]')].map(e => e.getBoundingClientRect().bottom)) - limit) }""")
    if over > 0: problems.append(f"{name}: {over}px of what to tap is below the bottom bar")

def trace(page):
    """Draw over the letter by reading where it is painted, as a finger following the grey shape would."""
    c = page.locator("canvas[data-trace]"); c.scroll_into_view_if_needed()
    box = c.bounding_box()
    # read the grey guide the child sees
    points = page.evaluate("""() => { const d = document.querySelector('canvas[data-guide]').getContext('2d').getImageData(0, 0, 300, 300).data, rows = [];
      for (let y = 4; y < 300; y += 12) { let from = -1; for (let i = 0; i <= 300; i += 2) { const on = i < 300 && d[(y * 300 + i) * 4 + 3] > 128;
        if (on && from < 0) from = i; if (!on && from >= 0) { rows.push([from, i - 2, y]); from = -1; } } }
      return rows }""")
    k = box["width"] / 300
    for a, b, y in points:
        if not page.locator("canvas[data-trace]").count(): break
        page.mouse.move(box["x"] + a * k, box["y"] + y * k); page.mouse.down(); page.mouse.move(box["x"] + b * k, box["y"] + y * k, steps=4); page.mouse.up()

def play_until(page, stop, limit=120):
    """Press whatever the screen asks for until `stop()` is true."""
    for _ in range(limit):
        if stop(): return True
        page.wait_for_timeout(250)
        if page.locator("canvas[data-trace]").count():
            shot(page, "trace"); trace(page); page.wait_for_timeout(1500)
        elif page.locator("[data-slot]").count():
            shot(page, "kitchen-cook")
            page.wait_for_timeout(600)
            page.get_by_role("button", name="Hear the order").click(); page.wait_for_timeout(200)
            last = page.evaluate("window.__said[window.__said.length - 1]")
            want = BY_ID[last[5:]] if last.startswith("clip:") else last
            page.locator(f'button[data-part="{want[0]}"]').click(); page.locator(f'[data-slot="{want[1:]}"]').click()
            page.wait_for_timeout(1900)
        elif page.locator("[data-choice=right]:not([disabled])").count():
            shot(page, "pick"); page.locator("[data-choice=right]").first.click(); page.wait_for_timeout(1900)
        elif page.locator("output[aria-label='Your word']").count() and page.locator("button[data-part]:not([disabled])").count():
            shot(page, "blend")
            for i in range(page.locator("button[data-part]").count() * 3):
                left = page.locator("button[data-part]:not([disabled])")
                if not left.count(): break
                left.nth(i % left.count()).click(force=True); page.wait_for_timeout(120)
            page.wait_for_timeout(2500)
        else:
            ahead = page.get_by_role("button", name="आगे ▶", exact=True)
            if ahead.count(): ahead.first.click()
            else: return False
    return stop()

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=False)
    page.add_init_script(STUB)
    page.on("pageerror", lambda e: problems.append(f"page error: {e}"))
    page.on("console", lambda m: m.type == "error" and problems.append(f"console: {m.text}"))
    page.goto(URL + "/hindi")
    page.evaluate("localStorage.setItem('quizmela-hindi', JSON.stringify({started:true, english:true}))"); page.reload()
    home = lambda: (page.reload(), page.locator("nav[aria-label=Sections] button", has_text="Journey").click(), page.wait_for_timeout(400))
    home(); shot(page, "home")

    # garden: all ten letters, one after another
    page.get_by_role("button", name="अक्षर बाग").click(); shot(page, "garden-new")
    if page.locator("[data-letter]:not([disabled])").count() != 1: problems.append("garden: a new child should have one open bed")
    for n, ch in enumerate(LETTERS):
        page.locator(f'[data-letter="{ch}"]').click(); page.wait_for_timeout(500)
        shot(page, "letter-intro")
        if not play_until(page, lambda: page.locator(f'[data-letter="{ch}"]').count() > 0): problems.append(f"letter {ch}: did not finish"); break
        if ch not in saved(page)["letters"]: problems.append(f"letter {ch}: not saved")
    shot(page, "garden-full")
    print("letters planted:", len(saved(page)["letters"]))

    # a scribble over the whole board must not pass
    page.locator('[data-letter="न"]').click(); page.get_by_role("button", name="आगे ▶").click()
    page.wait_for_timeout(500); page.locator("[data-choice=right]").click(); page.wait_for_timeout(1900)
    c = page.locator("canvas[data-trace]"); b = c.bounding_box()
    page.mouse.move(b["x"] + 5, b["y"] + 5); page.mouse.down()
    for y in range(5, int(b["height"]), 14):
        page.mouse.move(b["x"] + b["width"] - 5, b["y"] + y, steps=3); page.mouse.move(b["x"] + 5, b["y"] + y + 7, steps=3)
    page.mouse.up(); page.wait_for_timeout(1500)
    if not c.count(): problems.append("trace: a full scribble passed")

    # kitchen: each sign opens the next
    home(); page.get_by_role("button", name="मात्रा रसोई").click(); shot(page, "kitchen-new")
    if page.locator("[data-sign]:not([disabled])").count() != 1: problems.append("kitchen: only the first sign should be open")
    for sign in ["ा", "ि", "ी", "ु", "ू"]:
        page.locator(f'[data-sign="{sign}"]').click(); page.wait_for_timeout(500)
        shot(page, "kitchen-intro")
        if not play_until(page, lambda: page.locator(f'[data-sign="{sign}"]').count() > 0, 60): problems.append(f"sign {sign}: did not finish"); break
    print("signs:", {k: (v["right"], v["total"], v["done"]) for k, v in saved(page)["signs"].items()})

    # letter stories
    home(); page.get_by_role("button", name="कहानी").click(); shot(page, "stories")
    for title in ["नल का पानी", "आम का रस", "नाना का घर", "पुल पर अमन", "काका का सूप"]:
        card = page.locator("section", has_text=title); card.get_by_role("button", name="शुरू करो").click(); page.wait_for_timeout(900)
        shot(page, "story-line")
        for _ in range(3):
            if not page.locator("[data-read]").count(): problems.append(f"{title}: no words to read"); break
            page.locator("[data-read]").first.click(); page.get_by_role("button", name="आगे ▶").click(); page.wait_for_timeout(400)
        page.wait_for_timeout(300); page.get_by_role("button", name="को छुओ").wait_for(timeout=3000)
        thing = page.get_by_role("button", name="को छुओ").inner_text().split(" को ")[0]
        page.locator("button.grid", has_text=thing).first.click(); page.get_by_role("button", name="आगे ▶").click(); page.wait_for_timeout(500)
        shot(page, "story-question")
        options = page.locator("div.flex-wrap > button.text-2xl")
        for i in range(options.count()):
            if page.get_by_text("शाबाश!").count(): break
            options.nth(i).click(); page.wait_for_timeout(300)
        page.get_by_role("button", name="आगे ▶").click(); page.wait_for_timeout(600)
        if not page.get_by_text(f"शाबाश! {title}").count(): problems.append(f"{title}: no ending")
        page.get_by_role("button", name="Stories").click(); page.wait_for_timeout(300)
    print("stories done:", sum(1 for k, v in saved(page)["stories"].items() if k.startswith("letters_") and v["done"]))

    # आज: a brand new child walks the whole road
    page.evaluate("localStorage.setItem('quizmela-hindi', JSON.stringify({started:true, english:false}))"); home()
    page.locator("[data-aaj]").click(); shot(page, "road-start")
    print("road:", page.locator("ol").get_attribute("aria-label"))
    for stop in range(4):
        go = page.get_by_role("button", name="▶ चलो")
        if not go.count(): break
        go.click(); page.wait_for_timeout(1200)
        if saved(page)["road"]["stops"][stop]["kind"] == "game":
            shot(page, "road-game")
            for _ in range(40):
                if page.locator("ol").count(): break
                said = page.evaluate("window.__said.length")
                for b in page.locator("button[data-word], [data-word]").all():
                    if page.locator("ol").count(): break
                    try: b.click(timeout=600, force=True); page.wait_for_timeout(1800)
                    except Exception: pass
        elif not play_until(page, lambda: page.locator("ol").count() > 0): problems.append(f"road stop {stop}: did not finish")
        print(" after stop", stop + 1, ":", saved(page)["road"]["done"], "of", len(saved(page)["road"]["stops"]))
    shot(page, "road-end")
    if saved(page)["road"]["done"] != len(saved(page)["road"]["stops"]): problems.append("road: not finished")
    browser.close()

print("PROBLEMS:", "none" if not problems else problems)
