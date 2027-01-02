"""Plays the first story and its games on a phone-sized touch screen, then revises it, and runs axe.
python tests/story_e2e.py [shots_dir]   (needs a built app and the local database)"""
import json, os, re, signal, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright, expect

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp"
URL = "http://localhost:3117"
env = {**os.environ, "PORT": "3117", "DATABASE_URL": os.environ.get("DATABASE_URL", "postgres://quiz:quiz@localhost:5432/quizmela")}
story = json.loads(subprocess.check_output(["npx", "tsx", "-e", "import('./lib/hindi/stories.ts').then(m=>console.log(JSON.stringify(m.BANDAR_AAM ?? m.default.BANDAR_AAM)))"], cwd=ROOT))
server = subprocess.Popen(["npm", "run", "start:free"], cwd=ROOT, env=env, stdout=open(f"{OUT}/s_server.log", "w"), stderr=subprocess.STDOUT, start_new_session=True)
axe = open(f"{ROOT}/node_modules/axe-core/axe.min.js").read()
errors, found = [], {}

def check(page, name):
    page.evaluate(axe)
    for v in page.evaluate("async () => (await axe.run(document, {runOnly: ['wcag2a','wcag2aa']})).violations"):
        found[f"{name}: {v['id']}"] = [n["html"][:90] for n in v["nodes"][:2]]
    wide = page.evaluate("document.documentElement.scrollWidth")
    assert wide <= page.viewport_size["width"], f"{name} is {wide}px wide"

def button(page, text):
    return page.get_by_role("button", name=text)

def thing(page, name):
    return page.get_by_role("button", name=name, exact=True).and_(page.locator(":enabled")).first

def solve(page, a):
    k = a["kind"]
    if k == "tap":
        for i, t in enumerate(a["things"]):
            if not t.get("wrong"):
                # falling mangoes never hold still
                thing(page, t["hi"]).click(force=bool(a.get("moving")))
    elif k == "order":
        for t in a["things"]:
            thing(page, t["hi"]).click()
    elif k == "choose":
        thing(page, a["options"][a.get("answer", 0)]["hi"]).click()
    elif k == "drag":
        for t in a["things"]:
            if t["size"] == a["want"]:
                thing(page, t["hi"]).click(); button(page, "Put it here").click()
    else:
        button(page, "I said it").click()

def scene(page, s, name):
    for _ in s["lines"]:
        button(page, re.compile("आगे.*▶")).click()
    for n, a in enumerate(s["actions"]):
        expect(page.get_by_text(a["prompt"]).first).to_be_visible()
        if n == 0:
            page.wait_for_timeout(400); check(page, name); page.screenshot(path=f"{OUT}/s_{name}.png")
        solve(page, a)
        button(page, re.compile("आगे.*▶")).click()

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
        button(page, "Story time").click()
        check(page, "home"); page.screenshot(path=f"{OUT}/s_home.png")
        button(page, "Start").click()
        parts = story["scenes"] + story["games"]
        for i, s in enumerate(parts):
            if i == 2:
                # leaving and coming back carries on from here
                page.reload(); button(page, "Story time").click(); button(page, "Continue").click()
                print("resumes where it was left")
            if i == len(story["scenes"]) - 1:
                for _ in s["lines"]: button(page, re.compile("आगे.*▶")).click()
                thing(page, "पेड़").click(); expect(page.get_by_text("Try again")).to_be_visible()
                for a in s["actions"]:
                    solve(page, a); button(page, re.compile("आगे.*▶")).click()
            else:
                scene(page, s, f"{i:02d}")
            print("scene", i + 1, "done", flush=True)
        expect(page.get_by_role("img", name="2 stars")).to_be_visible(); check(page, "end"); page.screenshot(path=f"{OUT}/s_end.png")
        saved = page.evaluate("JSON.parse(localStorage.getItem('quizmela-hindi'))")
        mine = saved["stories"]["hindi_001"]
        assert mine["done"] and mine["at"] == 0, mine
        assert mine["words"]["आम"] is False, mine  # missed once in the recap
        assert all(mine["words"][w] for w in ["पेड़", "बंदर", "टोकरी", "बड़ा", "छोटा"]), mine
        print("progress saved", mine["words"])
        # a day later the story offers revision, and grown-ups can see the words
        saved["stories"]["hindi_001"]["done"] = "2020-01-01"
        page.evaluate("(s) => localStorage.setItem('quizmela-hindi', JSON.stringify(s))", saved)
        page.reload(); button(page, "Story time").click()
        button(page, "Revise").click(); scene(page, story["scenes"][-1], "revise")
        page.get_by_role("button", name="Grown-ups").click()
        a, b = page.get_by_text("What is").inner_text().split()[2], page.get_by_text("What is").inner_text().split()[4].rstrip("?")
        page.get_by_label("What is").fill(str(int(a) * int(b))); button(page, "Open").click()
        expect(page.get_by_text("Right first time:")).to_be_visible()
        check(page, "grown-ups"); page.screenshot(path=f"{OUT}/s_parent.png", full_page=True)
        print("revision and grown-ups view work")
finally:
    os.killpg(server.pid, signal.SIGTERM)
print("page errors:", errors)
print("axe:", json.dumps(found, ensure_ascii=False, indent=1))
sys.exit(1 if errors or found else 0)
