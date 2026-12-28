"""Plays every brain game once on a phone screen, by trying choices until the round is done."""
import json, os, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright

PORT = 3121
BASE = f"http://localhost:{PORT}"
SHOTS = sys.argv[1] if len(sys.argv) > 1 else "/tmp/brain-shots"
AXE = open("node_modules/axe-core/axe.min.js").read()
GAMES = json.load(open("lib/hindi/brain-games.json"))
os.makedirs(SHOTS, exist_ok=True)
server = subprocess.Popen(["npm", "run", "start:free"], env={**os.environ, "PORT": str(PORT)}, stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT, start_new_session=True)
problems, errors = [], []
try:
    for _ in range(60):
        try: urllib.request.urlopen(BASE + "/hindi"); break
        except Exception: time.sleep(1)
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={"width": 390, "height": 844})
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(BASE + "/hindi")
        page.evaluate("localStorage.setItem('quizmela-hindi', JSON.stringify({started:true, english:true}))")
        page.reload()
        page.locator("nav").get_by_role("button", name="Games").click()
        page.screenshot(path=f"{SHOTS}/games-tab.png", full_page=True)
        n = page.locator("[data-brain]").count()
        if n != 20: problems.append(f"brain tiles {n}")
        for g in GAMES:
            page.locator(f'[data-brain="{g["id"]}"]').click()
            page.get_by_role("button", name="खेलो").click()
            rounds = 0
            while True:
                nxt = page.get_by_role("button", name="आगे")
                for _ in range(12):
                    for b in page.locator("[data-choice]").all():
                        if nxt.count(): break
                        if b.is_enabled(): b.dispatch_event("click")
                    if nxt.count(): break
                if not nxt.count(): problems.append(f"{g['id']} stuck"); break
                rounds += 1
                if rounds == 1:
                    page.wait_for_timeout(500)
                    page.screenshot(path=f"{SHOTS}/{g['id']}.png")
                    page.add_script_tag(content=AXE)
                    bad = page.evaluate("async () => (await axe.run(document, {runOnly:['wcag2a','wcag2aa']})).violations.map(v => v.id + ' ' + v.nodes[0].html.slice(0,120))")
                    if bad: problems.append(f"{g['id']} axe {bad}")
                    wide = page.evaluate("document.documentElement.scrollWidth - innerWidth")
                    if wide > 0: problems.append(f"{g['id']} overflow {wide}")
                nxt.click()
                if page.get_by_role("button", name="Play again").count(): break
                if rounds > 12: problems.append(f"{g['id']} never ends"); break
            print(g["id"], "rounds", rounds, flush=True)
            page.get_by_role("button", name="All games").last.click()
        saved = json.loads(page.evaluate("localStorage.getItem('quizmela-hindi')"))
        print("saved", len(saved.get("brain", {})))
        browser.close()
finally:
    os.killpg(server.pid, 15)
print("page errors", errors)
print("PROBLEMS:", problems or "none")
