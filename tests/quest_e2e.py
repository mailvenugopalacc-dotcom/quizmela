"""Plays Hindi Treasure Hunt in a phone-sized browser, answering only from the clue on screen.
python3 tests/quest_e2e.py http://localhost:3100 [screenshot dir]"""
import json, os, sys
from playwright.sync_api import sync_playwright

URL = sys.argv[1] + "/hindi"
AXE = open(f"{os.path.dirname(os.path.abspath(__file__))}/../node_modules/axe-core/axe.min.js").read()
SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
problems = []
def check(ok, what):
    if not ok:
        problems.append(what)
def access(page, name):
    page.evaluate(AXE)
    for v in page.evaluate("async () => (await axe.run(document, {runOnly: ['wcag2a','wcag2aa']})).violations"):
        problems.append(f"axe {name}: {v['id']} {[n['target'] for n in v['nodes']][:3]}")
def shot(page, name):
    access(page, name)
    if SHOTS:
        page.wait_for_timeout(100)
        page.screenshot(path=f"{SHOTS}/{name}.png")

def geometry(page, label):
    """every thing is big enough, on the scene, and its middle is not covered by another"""
    bad = page.evaluate("""() => { const s = document.querySelector('[data-thing]').parentElement.getBoundingClientRect();
      return [...document.querySelectorAll('[data-thing]')].flatMap(b => { b.scrollIntoView({block:'nearest'}); const r = b.getBoundingClientRect(), s = b.parentElement.getBoundingClientRect();
        const x = r.x + r.width/2, y = r.y + r.height/2, top = document.elementFromPoint(x, y), out = [];
        if (r.width < 56 || r.height < 56) out.push('small ' + b.ariaLabel);
        if (r.left < s.left || r.right > s.right || r.top < s.top || r.bottom > s.bottom) out.push('outside ' + b.ariaLabel + ' ' + Math.round(r.top - s.top));
        if (!b.contains(top)) out.push('covered ' + b.ariaLabel);
        return out; }); }""")
    check(not bad, f"{label}: {bad}")

def round_(page, label, miss=0):
    clue = page.locator("[data-clue]").get_attribute("data-clue")
    wanted = clue.removesuffix(" ढूँढो।")
    things = page.locator("[data-thing]")
    names = [things.nth(i).get_attribute("aria-label") for i in range(things.count())]
    check(names.count(wanted) == 1, f"{label}: {names.count(wanted)} things answer to {wanted!r} in {names}")
    geometry(page, label)
    wrong = [i for i, n in enumerate(names) if n != wanted]
    for k in range(miss):
        things.nth(wrong[k]).click(force=True)
        said = page.get_by_role("status").inner_text().split("\n")[0]
        check(said.startswith("यह ") and said.endswith("है।"), f"{label}: miss {k} says {said!r}")
        page.wait_for_timeout(600)
        if k == 1:
            lit = page.locator("[data-lit], .ring-marigold").count()
            check(lit >= 1, f"{label}: no lit area after two misses")
            shot(page, f"hint-{label}")
    things.nth(names.index(wanted)).click(force=True)
    page.wait_for_timeout(1750)
    return clue

with sync_playwright() as pw:
    b = pw.chromium.launch()
    page = b.new_page(viewport={"width": 390, "height": 760}, has_touch=True, is_mobile=True)
    errors, clips, missing = [], [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: (clips if "/hindi/voice/" in r.url else []).append(r.url) or (missing.append(r.url) if r.status >= 400 else None))
    page.goto(URL)
    page.evaluate("localStorage.setItem('quizmela-hindi', JSON.stringify({started: true}))")
    page.reload()
    page.locator("[data-quests]").click(); page.locator('[data-quest="treasure"]').click()
    shot(page, "start")
    levels = page.get_by_role("group", name="Level").get_by_role("button")
    check([levels.nth(i).is_disabled() for i in range(3)] == [False, True, True], "a new child should have only level 1 open")

    for level in range(3):
        page.locator("[data-start]" if level == 0 else "[data-next]").click()
        page.wait_for_timeout(700)
        shot(page, f"level{level + 1}")
        clues = [round_(page, f"L{level + 1}-r{n + 1}", miss=3 if (level, n) in ((0, 1), (2, 0)) else 0) for n in range(5)]
        check(len(set(clues)) == 5, f"level {level + 1} repeated a clue: {clues}")
        text = page.locator("body").inner_text()
        check("शाबाश!" in text and "4 of 5" in text if level in (0, 2) else "5 of 5" in text, f"level {level + 1} end screen: {text[:200]!r}")
        shot(page, f"finish{level + 1}")
        print(f"level {level + 1}:", " | ".join(clues))

    saved = json.loads(page.evaluate("localStorage.getItem('quizmela-hindi')"))
    print("saved:", saved["quests"], {k: (v["right"], v["total"], v["misses"], v["hints"]) for k, v in saved["skills"].items()})
    check(saved["quests"]["treasure"] == {"open": 2, "stars": [1, 3, 1]}, f"quest saved {saved['quests']}")
    page.reload()
    page.locator("[data-quests]").click(); page.locator('[data-quest="treasure"]').click()
    check(not levels.nth(2).is_disabled(), "level 3 should stay open after a reload")
    check(page.locator("[data-start]").is_visible(), "start button after reload")
    page.locator("[data-start]").click()
    page.wait_for_timeout(500)
    page.get_by_role("button", name="Stop the game").click()
    check(page.locator("[data-start]").is_visible(), "stopping goes back to the levels")

    still = b.new_page(viewport={"width": 360, "height": 640}, reduced_motion="reduce")
    still.on("pageerror", lambda e: errors.append(str(e)))
    still.goto(URL); still.evaluate("localStorage.setItem('quizmela-hindi', JSON.stringify({started: true}))"); still.reload()
    still.locator("[data-quests]").click(); still.locator('[data-quest="treasure"]').click(); still.locator("[data-start]").click(); still.wait_for_timeout(500)
    for n in range(5):
        round_(still, f"small-r{n + 1}")
    check("5 of 5" in still.locator("body").inner_text(), "small screen with reduced motion did not finish")

    check(not errors, f"page errors {errors[:3]}")
    check(not missing, f"failed requests {missing[:3]}")
    print("voice clips fetched:", len(clips))
    check(len(clips) > 20, "too few voice clips were fetched")
    b.close()
print("PROBLEMS:", problems or "none")
