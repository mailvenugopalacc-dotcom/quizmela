"""Plays every adventure game (grammar and the rest) on a phone-sized touch screen, drags on desktop, and runs axe.
python tests/grammar_e2e.py [shots_dir]   (needs a built app and the local database)"""
import json, os, re, signal, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright, expect

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp"
URL = "http://localhost:3116"
env = {**os.environ, "PORT": "3116", "DATABASE_URL": os.environ.get("DATABASE_URL", "postgres://quiz:quiz@localhost:5432/quizmela")}
data = json.loads(subprocess.check_output(["npx", "tsx", "-e", "import('./lib/hindi/grammar.ts').then(m=>console.log(JSON.stringify(m.ACTIVITIES ?? m.default.ACTIVITIES)))"], cwd=ROOT))
server = subprocess.Popen(["npm", "run", "start:free"], cwd=ROOT, env=env, stdout=open(f"{OUT}/g_server.log", "w"), stderr=subprocess.STDOUT, start_new_session=True)
axe = open(f"{ROOT}/node_modules/axe-core/axe.min.js").read()
errors, found = [], {}

def check(page, name):
    page.wait_for_timeout(300)
    page.evaluate(axe)
    for v in page.evaluate("async () => (await axe.run(document, {runOnly: ['wcag2a','wcag2aa']})).violations"):
        found[f"{name}: {v['id']}"] = [n["html"][:90] for n in v["nodes"][:2]]

def tap(page, name):
    page.get_by_role("button", name=name, exact=True).click()

def build(page, parts):
    for part in parts:
        page.locator(f'[data-tile="{part}"]:not([disabled])').first.click()
    page.get_by_role("button", name="✓ Check").click()

def solve(page, engine, r):
    if engine == "sort":
        for item in r["items"]:
            page.get_by_role("button", name=item["text"], exact=True).click()
            page.locator(f'[data-drop="{item["basket"]}"]').click()
    elif engine == "transform":
        build(page, r["parts"])
    elif engine == "matra":
        for i, (_, m) in enumerate(r["slots"]):
            page.locator(f'[data-slot="{i}"]').click()
            page.locator(f'[data-matra="{m}"]').click()
        page.get_by_role("button", name="✓ Check").click()
    elif engine == "repair":
        page.locator(f'[data-word="{r["wrong"]}"]').click()
        build(page, r["parts"])
    elif engine == "order":
        build(page, r["parts"])
    elif engine == "match":
        for word, partner in r["pairs"]:
            tap(page, partner); page.locator(f'[data-drop="{word}"]').click()
    elif engine == "punct":
        for i, m in enumerate(r["marks"]):
            if m: tap(page, f"Mark {m}"); page.locator(f'[data-drop="{i}"]').click()
        tap(page, "✓ Check")
    elif engine == "clue":
        page.locator(f'[data-suspect="{r["answer"]}"]').click()
        page.locator(f'[data-line="{r["proof"]}"]').click()
    elif engine == "talk" and r["kind"] == "say":
        build(page, r["parts"])
    elif engine == "talk" and r["kind"] == "give":
        for name, n in r["want"].items():
            for _ in range(n): tap(page, name)
        tap(page, "🤝 दे दो (Give)")
    elif engine == "talk":
        left = r["amount"]
        for c in (10, 5, 2, 1):
            while left >= c: page.locator(f'[data-coin="{c}"]').click(); left -= c
        tap(page, "🤝 दो (Pay)")
    elif engine == "pet":
        tap(page, next(w for i, w in [("milk", "दूध"), ("food", "रोटी"), ("ball", "गेंद"), ("bath", "नहाना"), ("sleep", "सोना"), ("sit", "बैठो")] if i == r["act"]))
    elif engine == "spell":
        for letter in r["letters"]: page.locator(f'[data-letter="{letter}"]').first.click()
    elif engine == "parrot":
        # the app's headers switch the microphone off, so only speaking aloud is offered
        expect(page.get_by_text("The microphone is off here")).to_be_visible()
        tap(page, "✓ मैंने बोला (I said it)")
    elif engine == "scene":
        thing, spot = r["things"][0][1], r["spots"][0]
        tap(page, thing); page.locator('[data-drop="0"]').click()
        build(page, [thing, spot[1], *spot[2].split(" "), "है"])
    else:
        tap(page, r["thing"]); page.locator(f'[data-drop="{r["place"]}"]').click()

def enter(page):
    page.goto(URL + "/hindi")
    page.evaluate("() => localStorage.setItem('quizmela-hindi', JSON.stringify({started:true}))")
    page.reload()
    page.get_by_role("button", name="Adventure Map").click()

try:
    for _ in range(200):
        try: urllib.request.urlopen(URL + "/api/ready"); break
        except Exception: time.sleep(0.2)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True, reduced_motion="reduce").new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        enter(page)
        check(page, "palace")
        page.screenshot(path=f"{OUT}/g_palace.png")
        for a in data:
            page.locator(f'[data-activity="{a["id"]}"]').click()
            page.get_by_role("button", name="▶ Start").click()
            for n, r in enumerate(a["rounds"]):
                if n == 0:
                    check(page, a["id"])
                    page.screenshot(path=f"{OUT}/g_{a['id']}.png")
                    wide = page.evaluate("document.documentElement.scrollWidth")
                    assert wide <= 390, f"{a['id']} is {wide}px wide on a 390px phone"
                solve(page, a["engine"], r)
                page.get_by_role("button", name="Finish" if n == len(a["rounds"]) - 1 else re.compile("Next.*▶")).click()
            expect(page.get_by_role("img", name="3 stars")).to_be_visible()
            print(a["id"], "3 stars", flush=True)
            page.get_by_role("button", name="⬅ Map").click()
        saved = page.evaluate("JSON.parse(localStorage.getItem('quizmela-hindi'))")
        assert sum(k.startswith("grammar:") for k in saved["nodes"]) == len(data)
        # mistakes: a hint after two, and fewer stars
        page.locator('[data-activity="ling-change"]').click(); page.get_by_role("button", name="▶ Start").click()
        for _ in range(2): build(page, data[[a["id"] for a in data].index("ling-change")]["rounds"][0]["extra"][:1])
        expect(page.get_by_text("💡")).to_be_visible(); print("hint after two misses")

        # the missed round comes back in practice, and a clean answer puts it off until later
        page.get_by_role("button", name="⬅ Map").click()
        check(page, "palace with practice")
        page.get_by_role("button", name="Practise your mistakes (1)").click(); page.get_by_role("button", name="▶ Start").click()
        missed = data[[a["id"] for a in data].index("ling-change")]
        expect(page.get_by_text(missed["how"])).to_be_visible()
        page.get_by_role("button", name="💡 Hint").click(); expect(page.get_by_text(missed["hint"])).to_be_visible()
        check(page, "practice")
        page.screenshot(path=f"{OUT}/g_practice.png")
        solve(page, "transform", missed["rounds"][0]); page.get_by_role("button", name="Finish").click()
        page.get_by_role("button", name="⬅ Map").click()
        expect(page.get_by_role("button", name="Practise your mistakes")).to_have_count(0)
        print("practice works")

        # dragging with a mouse, on a desktop-sized screen
        desk = browser.new_context(viewport={"width": 1280, "height": 900}).new_page()
        desk.on("pageerror", lambda e: errors.append(str(e)))
        enter(desk)
        for aid, target in [("ling-sort", None), ("sthan-room", None)]:
            a = next(x for x in data if x["id"] == aid)
            desk.locator(f'[data-activity="{aid}"]').click(); desk.get_by_role("button", name="▶ Start").click()
            r = a["rounds"][0]
            name, to = (r["items"][0]["text"], r["items"][0]["basket"]) if a["engine"] == "sort" else (r["thing"], r["place"])
            desk.get_by_role("button", name=name, exact=True).evaluate("e => e.scrollIntoView({block: 'center'})")  # clear of the bottom menu
            s = desk.get_by_role("button", name=name, exact=True).bounding_box(); d = desk.locator(f'[data-drop="{to}"]').bounding_box()
            desk.mouse.move(s["x"] + s["width"] / 2, s["y"] + s["height"] / 2); desk.mouse.down()
            desk.mouse.move(d["x"] + d["width"] / 2, d["y"] + d["height"] / 2, steps=12); desk.mouse.up()
            if a["engine"] == "sort": expect(desk.locator(f'[data-drop="{to}"]')).to_contain_text(name)
            else: expect(desk.get_by_role("button", name=re.compile("Next.*▶"))).to_be_visible()
            print("drag works:", aid)
            desk.screenshot(path=f"{OUT}/g_desk_{aid}.png")
            desk.get_by_role("button", name="⬅ Map").click()
        def drag(source, to):
            source.scroll_into_view_if_needed()
            desk.locator(f'[data-drop="{to}"]').scroll_into_view_if_needed()
            s = source.bounding_box(); d = desk.locator(f'[data-drop="{to}"]').bounding_box()
            desk.mouse.move(s["x"] + s["width"] / 2, s["y"] + s["height"] / 2); desk.mouse.down()
            desk.mouse.move(d["x"] + d["width"] / 2, d["y"] + d["height"] / 2, steps=12); desk.mouse.up()

        def open_game(aid):
            desk.locator(f'[data-activity="{aid}"]').click(); desk.get_by_role("button", name="▶ Start").click()
            return next(x for x in data if x["id"] == aid)["rounds"]

        word, partner = open_game("vilom")[0]["pairs"][0]
        drag(desk.get_by_role("button", name=partner, exact=True), word)
        expect(desk.locator(f'[data-drop="{word}"]')).to_contain_text(partner); print("drag works: match")
        desk.get_by_role("button", name="⬅ Map").click()
        r = open_game("viram")[0]; i = next(n for n, m in enumerate(r["marks"]) if m)
        drag(desk.get_by_role("button", name=f"Mark {r['marks'][i]}", exact=True), i)
        expect(desk.locator(f'[data-drop="{i}"]')).to_have_text(r["marks"][i]); print("drag works: punctuation")
        desk.get_by_role("button", name="⬅ Map").click()
        r = open_game("picture")[0]
        drag(desk.get_by_role("button", name=r["things"][1][1], exact=True), 2)
        expect(desk.get_by_text("Say what you made")).to_be_visible(); print("drag works: picture")
        desk.screenshot(path=f"{OUT}/g_desk_picture.png")
        desk.get_by_role("button", name="⬅ Map").click()
        open_game("dhaba"); build(desk, ["दाल", "और", "रोटी", "मिलेगी"]); desk.get_by_role("button", name=re.compile("Next.*▶")).click()
        drag(desk.get_by_role("button", name="रोटी", exact=True), "bag")
        expect(desk.get_by_role("button", name="Put back रोटी")).to_be_visible(); print("drag works: basket")
        # the parrot's recording, tried with a stand-in microphone and the block removed for this test only
        mic = p.chromium.launch(args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"])
        phone = mic.new_context(viewport={"width": 390, "height": 844}).new_page()
        phone.on("pageerror", lambda e: errors.append(str(e)))
        def allow(route):
            res = route.fetch()
            route.fulfill(response=res, headers={**res.headers, "permissions-policy": "microphone=(self)"})
        phone.route("**/hindi", allow)
        enter(phone)
        phone.locator('[data-activity="parrot"]').click()
        phone.get_by_role("button", name="🐣").click(); expect(phone.get_by_text("Say it in Hindi")).to_be_visible()
        check(phone, "explanation")
        phone.get_by_role("button", name="▶ Start").click()
        phone.get_by_role("button", name="Record").click(); phone.wait_for_timeout(700)
        phone.get_by_role("button", name="Stop").click()
        expect(phone.get_by_role("button", name="I said it")).to_be_visible(); print("parrot records and plays back")
        phone.screenshot(path=f"{OUT}/g_parrot_mic.png")
        mic.close()

        page.reload(); page.get_by_role("button", name="Adventure Map").click()
        page.get_by_role("button", name="आज का पाठ").click(); page.get_by_role("button", name="▶ Start").click()
        day = page.evaluate("(() => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) })()")
        byid = {a["id"]: a for a in data}
        for n, aid in enumerate(["kahani", "spell", "shrutlekh", ["pet", "sabzi", "vilom"][day % 3]]):
            a = byid[aid]
            solve(page, a["engine"], a["rounds"][day % len(a["rounds"])])
            page.get_by_role("button", name="Finish" if n == 3 else re.compile("Next.*▶")).click()
        expect(page.get_by_role("img", name="3 stars")).to_be_visible(); print("today's lesson works")
        browser.close()
    for k, v in found.items(): print("AXE", k, v)
    print("page errors:", errors)
    assert not errors
finally:
    os.killpg(server.pid, signal.SIGTERM)
