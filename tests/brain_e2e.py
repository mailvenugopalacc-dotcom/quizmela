"""Plays शब्द स्मृति on a phone-sized touch screen at every level and runs axe.
python tests/brain_e2e.py [shots_dir]   (needs a built app and the local database)"""
import json, os, signal, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright, expect

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp"
URL = "http://localhost:3119"
env = {**os.environ, "PORT": "3119", "DATABASE_URL": os.environ.get("DATABASE_URL", "postgres://quiz:quiz@localhost:5432/quizmela")}
content = json.load(open(f"{ROOT}/lib/hindi/brain.json"))
server = subprocess.Popen(["npm", "run", "start:free"], cwd=ROOT, env=env, stdout=open(f"{OUT}/b_server.log", "w"), stderr=subprocess.STDOUT, start_new_session=True)
axe = open(f"{ROOT}/node_modules/axe-core/axe.min.js").read()
errors, found = [], {}

def check(page, name):
    page.wait_for_timeout(1800)
    page.screenshot(path=f"{OUT}/b_{name}.png")
    page.evaluate(axe)
    for v in page.evaluate("async () => (await axe.run(document, {runOnly: ['wcag2a','wcag2aa']})).violations"):
        found[f"{name}: {v['id']}"] = [n["html"][:90] for n in v["nodes"][:2]]
    wide = page.evaluate("document.documentElement.scrollWidth")
    assert wide <= page.viewport_size["width"], f"{name} is {wide}px wide"

def button(page, text):
    return page.get_by_role("button", name=text)

def open_smriti(page):
    page.locator("nav").get_by_role("button", name="Games").click()
    page.locator("[data-brain=smriti]").click()

def stat(page):
    return page.evaluate("JSON.parse(localStorage.getItem('quizmela-hindi')).brain.smriti")

def round_(page, level, miss=False, shot=None):
    expect(button(page, "याद हो गया")).to_be_visible()
    if level == 5:
        said = page.locator("[data-lantern]").get_attribute("data-lantern")
    else:
        shown = [x.get_attribute("data-lantern") for x in page.locator("[data-lantern]").all()]
        assert len(shown) == [3, 5, 7, 4, 4][level], shown
    if shot: check(page, f"l{level + 1}_look")
    button(page, "याद हो गया").click()
    if level == 5:
        words = said.split(" ")
        if miss:
            for _ in range(2):  # two wrong tries make a weak round
                for w in reversed(words): page.locator(f"[data-tile='{w}']:enabled").first.click()
                button(page, "✓ Check").click(); expect(page.get_by_text("सही वाक्य")).to_be_visible()
        for w in words: page.locator(f"[data-tile='{w}']:enabled").first.click()
        if shot: check(page, f"l{level + 1}_recall")
        button(page, "✓ Check").click()
    else:
        expect(page.locator("[data-jar]").first).to_be_visible()
        if shot:
            check(page, f"l{level + 1}_recall")
            low = max(x.bounding_box()["y"] + x.bounding_box()["height"] for x in page.locator("[data-jar]").all())
            assert low <= 760, f"level {level + 1}: jars reach {low}px, behind the bottom bar"
        if miss:
            jars = [x.get_attribute("data-jar") for x in page.locator("[data-jar]").all()]
            for w in [j for j in jars if j not in shown][:2]: page.locator(f"[data-jar='{w}']").click()
            expect(page.get_by_text("नहीं दिखा था")).to_be_visible()
        for w in shown: page.locator(f"[data-jar='{w}']").click()
    expect(page.get_by_text("शाबाश! सब मिल गए।")).to_be_visible()
    if shot: check(page, f"l{level + 1}_done")
    button(page, "आगे ▶").click()

try:
    for _ in range(200):
        try: urllib.request.urlopen(URL + "/api/ready"); break
        except Exception: time.sleep(0.2)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True).new_page()
        page.set_default_timeout(15000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(URL + "/hindi")
        page.evaluate("() => localStorage.setItem('quizmela-hindi', JSON.stringify({started:true, english:true}))")
        page.reload()
        open_smriti(page)
        check(page, "home")
        # clean rounds climb from level 1 to level 6
        for session in range(5):
            button(page, "खेलो").click()
            for n in range(3):
                level = (session * 3 + n) // 3
                round_(page, level, shot=n == 0)
            expect(page.get_by_role("img", name="3 stars")).to_be_visible()
            print("session", session + 1, "clean, now level", stat(page)["level"] + 1, flush=True)
        assert stat(page)["level"] == 5, stat(page)
        check(page, "end")
        button(page, "खेलो").click()
        for n in range(3): round_(page, 5, shot=n == 0)
        # two weak rounds move down a level
        button(page, "खेलो").click()
        round_(page, 5, miss=True); round_(page, 5, miss=True); round_(page, 4, miss=True)
        s = stat(page)
        assert s["level"] == 4 and s["again"] and s["plays"] == 7, s
        print("moved down to level", s["level"] + 1, "words to come back:", list(s["again"]))
        check(page, "end_weak")
        page.reload(); open_smriti(page)
        expect(page.get_by_text("Level 5: Words and meanings")).to_be_visible()
        print("level is remembered after reload")
finally:
    os.killpg(server.pid, signal.SIGTERM)
print("page errors:", errors)
print("axe:", json.dumps(found, ensure_ascii=False, indent=1))
sys.exit(1 if errors or found else 0)
