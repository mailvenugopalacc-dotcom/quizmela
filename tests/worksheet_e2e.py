"""Worksheets print, Hindi screens pass axe, licence notices are served.
python tests/worksheet_e2e.py [shots_dir]   (needs a built app and the local database)"""
import os, re, signal, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright, expect

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp"
URL = "http://localhost:3112"
env = {**os.environ, "PORT": "3112", "DATABASE_URL": os.environ.get("DATABASE_URL", "postgres://quiz:quiz@localhost:5432/quizmela")}
server = subprocess.Popen(["npm", "run", "start:free"], cwd=ROOT, env=env, stdout=open(f"{OUT}/ws_server.log", "w"), stderr=subprocess.STDOUT, start_new_session=True)
axe = open(f"{ROOT}/node_modules/axe-core/axe.min.js").read()
errors, found = [], {}

def check(page, name):
    page.wait_for_timeout(500)
    page.evaluate(axe)
    for v in page.evaluate("async () => (await axe.run(document, {runOnly: ['wcag2a','wcag2aa']})).violations"):
        found[f"{name}: {v['id']}"] = [n["html"][:90] for n in v["nodes"][:3]]

try:
    for _ in range(200):
        try: urllib.request.urlopen(URL + "/api/ready"); break
        except Exception: time.sleep(0.2)
    assert b"qrcode" in urllib.request.urlopen(URL + "/third-party-notices.txt").read()
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce").new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(URL + "/hindi")
        expect(page.get_by_role("button", name="▶ Play")).to_be_visible()
        check(page, "welcome")
        page.get_by_role("button", name="▶ Play").click()
        check(page, "journey")
        for tab in ["Games", "Today", "Rewards", "Grown-ups"]:
            page.get_by_role("navigation", name="Sections").get_by_role("button", name=tab).click()
            check(page, tab)
        a, b = map(int, re.search(r"(\d+) × (\d+)", page.locator("form label").inner_text()).groups())
        page.locator("form input").fill(str(a * b))
        page.get_by_role("button", name="Open", exact=True).click()
        check(page, "parent")
        page.get_by_role("button", name="Open worksheets").click()
        page.get_by_label("World").select_option("animals")
        check(page, "worksheet")
        page.screenshot(path=f"{OUT}/ws_screen.png", full_page=True)
        page.emulate_media(media="print")
        expect(page.get_by_role("button", name=re.compile("Print"))).to_be_hidden()
        expect(page.get_by_role("navigation", name="Sections")).to_be_hidden()
        page.pdf(path=f"{OUT}/worksheet.pdf", format="A4", print_background=True, margin={"top": "12mm", "bottom": "12mm", "left": "12mm", "right": "12mm"})
        page.emulate_media(media="screen")
        page.get_by_label("Grammar practice sheet").check()
        check(page, "grammar worksheet")
        page.emulate_media(media="print")
        page.pdf(path=f"{OUT}/grammar_worksheet.pdf", format="A4", print_background=True, margin={"top": "12mm", "bottom": "12mm", "left": "12mm", "right": "12mm"})
        browser.close()
    for k, v in found.items(): print("AXE", k, v)
    print("page errors:", errors)
    assert not errors
finally:
    os.killpg(server.pid, signal.SIGTERM)
