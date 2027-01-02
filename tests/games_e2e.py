"""Plays every level of the quest games in a phone-sized browser, then checks the parents' view and the story video.
python3 tests/games_e2e.py http://localhost:3100 [screenshot dir] [game ids, comma separated]"""
import json, os, sys
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
URL = sys.argv[1] + "/hindi"
AXE = open(f"{ROOT}/../node_modules/axe-core/axe.min.js").read()
DATA = json.load(open(f"{ROOT}/../lib/hindi/quests.json"))
SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
ONLY = sys.argv[3].split(",") if len(sys.argv) > 3 else None
GAMES = [g for g in DATA["games"] if not ONLY or g["id"] in ONLY]
problems = []
def check(ok, what):
    if not ok: problems.append(what)

def shot(page, name):
    page.evaluate(AXE)
    for v in page.evaluate("async () => (await axe.run(document, {runOnly: ['wcag2a','wcag2aa']})).violations"):
        problems.append(f"axe {name}: {v['id']} {[n['target'] for n in v['nodes']][:3]}")
    if SHOTS: page.screenshot(path=f"{SHOTS}/{name}.png", full_page=True)

def fits(page, where):
    bad = page.evaluate("""() => { const s = document.querySelector('[data-scene]').getBoundingClientRect();
      const out = [...document.querySelectorAll('[data-scene] button')].filter(b => getComputedStyle(b).visibility !== 'hidden').flatMap(b => { const r = b.getBoundingClientRect();
        return r.left < s.left - 1 || r.right > s.right + 1 || r.height < 44 || r.width < 44 ? [(b.ariaLabel || b.innerText) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)] : []; });
      if (document.documentElement.scrollWidth > innerWidth) out.push('page scrolls sideways');
      return out; }""")
    check(not bad, f"{where}: {bad}")

def choice(page, value):
    return page.locator(f'[data-scene] [data-choice="{value}"]').first

def click(page, loc):
    loc.click(force=True)

def wrong_then_note(page, where, act):
    act()
    page.wait_for_timeout(350)
    said = page.get_by_role("status").inner_text().strip()
    check(said.endswith(("।", "?", ".")), f"{where}: a miss says {said!r}")

def play_round(page, game, item, where, miss):
    scene = game["scene"]
    a = item["a"]
    if scene == "find":
        for _ in range(miss): wrong_then_note(page, where, lambda: click(page, choice(page, item["x"][0])))
        for w in a: click(page, choice(page, w)); page.wait_for_timeout(250)
        return
    # a two-word sentence that reads either way round has no wrong first plank
    if scene == "bridge" and not set(a) - {o[0] for o in [a] + item.get("alt", [])}: miss = 0
    if scene in ("kingdom", "desk", "mirror", "mansion"):
        if miss:
            values = page.locator("[data-scene] [data-choice]").evaluate_all("els => els.map(e => e.dataset.choice)")
            other = [v for v in values if v != a[0]][0]
            for _ in range(miss): wrong_then_note(page, where, lambda: click(page, choice(page, other)))
            check(page.locator("[data-scene] .ring-marigold").count() >= 1, f"{where}: no hint ring")
            shot(page, f"hint-{game['id']}")
        click(page, choice(page, a[0]))
    elif scene == "arena":
        if miss:
            values = page.locator("[data-scene] [data-choice]").evaluate_all("els => els.map(e => e.dataset.choice)")
            other = [v for v in values if v not in a][0]
            for _ in range(miss): wrong_then_note(page, where, lambda: click(page, choice(page, other)))
        for c in a:
            click(page, choice(page, c)); page.wait_for_timeout(250)
    elif scene == "factory":
        wheel = page.locator("[data-wheel]")
        def pull(want_right):
            for _ in range(4):
                if (wheel.get_attribute("data-wheel") == a[0]) == want_right: break
                wheel.click(force=True)
            page.locator("[data-lever]").click(force=True)
        for _ in range(miss): wrong_then_note(page, where, lambda: pull(False))
        pull(True)
    elif scene == "cauldron":
        at, sign = int(a[0][0]), a[0][1:]
        def put(s, i):
            page.locator(f'[data-sign="{s}"]').click(force=True)
            page.locator(f'[data-letter="{i}"]').click(force=True)
        for _ in range(miss): wrong_then_note(page, where, lambda: put([x for x in item["signs"] if x != sign][0], at))
        put(sign, at)
    elif scene in ("spot", "pick", "workshop", "missing", "repair"):
        if scene == "missing": page.locator("[data-hide]").click(force=True)
        if scene == "repair":
            if miss:
                for _ in range(miss): wrong_then_note(page, where, lambda: click(page, page.locator(f'[data-word="{0 if item["bad"] else 1}"]')))
            click(page, page.locator(f'[data-word="{item["bad"]}"]')); page.wait_for_timeout(200)
        elif miss:
            values = page.locator("[data-scene] [data-choice]").evaluate_all("els => els.map(e => e.dataset.choice)")
            other = [v for v in values if v not in a][0]
            for _ in range(miss): wrong_then_note(page, where, lambda: click(page, choice(page, other)))
        click(page, choice(page, a[0]))
    elif scene == "pair":
        def match(bell, picture):
            click(page, page.locator(f'[data-bell="{bell}"]')); click(page, choice(page, picture)); page.wait_for_timeout(150)
        for _ in range(miss): wrong_then_note(page, where, lambda: match(a[0], a[1]))
        for w in a: match(w, w)
    elif scene == "catch":
        for _ in range(miss): wrong_then_note(page, where, lambda: click(page, choice(page, item["x"][0])))
        for w in a: click(page, choice(page, w)); page.wait_for_timeout(150)
    elif scene == "maze":
        for t, turn in enumerate(item["steps"]):
            page.locator(f'[data-turn="{t}"]').wait_for(); page.wait_for_timeout(300)
            if t == 0:
                for _ in range(miss): wrong_then_note(page, where, lambda: click(page, choice(page, turn["x"][0])))
            click(page, choice(page, turn["a"])); page.wait_for_timeout(200)
    elif scene == "grid":
        move = {"दाएँ": 1, "बाएँ": -1, "ऊपर": -4, "नीचे": 4, "ಬಲ": 1, "ಎಡ": -1, "ಮೇಲೆ": -4, "ಕೆಳಗೆ": 4}
        at = item["start"]
        for _ in range(miss): wrong_then_note(page, where, lambda: click(page, choice(page, str((at + 8) % 16))))
        for m in a:
            at += move[m]; click(page, choice(page, str(at))); page.wait_for_timeout(150)
    elif scene == "count":
        for _ in range(miss): wrong_then_note(page, where, lambda: click(page, page.locator("[data-done]")))
        for _ in range(item["count"]): click(page, choice(page, a[0])); page.wait_for_timeout(100)
        click(page, page.locator("[data-done]"))
    elif scene == "speak":
        page.locator("[data-hear]").click(force=True); page.wait_for_timeout(200)
        check(item["p"] in page.locator("[data-hear]").inner_text(), f"{where}: the line is not shown")
        page.locator("[data-said]").click(force=True)
    elif scene == "create":
        for _ in item["slots"]:
            page.locator("[data-option]").first.click(force=True); page.wait_for_timeout(200)
        check("____" not in page.get_by_role("group", name="Your sentence").inner_text(), f"{where}: gaps left")
        page.locator("[data-done]").click(force=True)
    elif scene == "order":
        late = [w for w in a if w != a[0]]
        for _ in range(miss if late else 0): wrong_then_note(page, where, lambda: click(page, choice(page, late[-1])))
        for w in a:
            page.locator(f'[data-scene] [data-choice="{w}"]:visible').first.click(force=True); page.wait_for_timeout(200)
    else:  # bridge, theatre
        late = [w for w in a if w not in [o[0] for o in [a] + item.get("alt", [])]]
        for _ in range(miss if late else 0): wrong_then_note(page, where, lambda: click(page, choice(page, late[-1])))
        for w in a:
            page.locator(f'[data-scene] [data-choice="{w}"]:visible').first.click(force=True); page.wait_for_timeout(200)

def drag(page, source, target):
    s, t = source.bounding_box(), target.bounding_box()
    page.mouse.move(s["x"] + s["width"] / 2, s["y"] + s["height"] / 2); page.mouse.down()
    page.mouse.move(t["x"] + t["width"] / 2, t["y"] + t["height"] / 2, steps=12); page.mouse.up()

def fresh(b, errors, missing, **kw):
    page = b.new_page(**kw)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: missing.append(r.url) if r.status >= 400 else None)
    page.goto(URL); page.evaluate("localStorage.setItem('quizmela-hindi', JSON.stringify({started: true}))"); page.reload()
    page.locator("[data-quests]").click()
    return page

with sync_playwright() as pw:
    b = pw.chromium.launch()
    errors, missing = [], []
    page = fresh(b, errors, missing, viewport={"width": 390, "height": 760}, has_touch=True, is_mobile=True)
    check(page.locator("[data-quest]").count() == 52, "fifty-two games should be listed")
    check(page.locator('[data-quest="jadu"] [data-next-up="new"]').count() == 1, "a new child is pointed at a game")
    shot(page, "list")
    for game in GAMES:
        page.locator(f'[data-quest="{game["id"]}"]').click()
        shot(page, f"{game['id']}-start")
        levels = page.get_by_role("group", name="Level").get_by_role("button")
        check([levels.nth(i).is_disabled() for i in range(levels.count())] == [False] + [True] * (len(game["levels"]) - 1), f"{game['id']}: only level 1 open at first")
        for n, level in enumerate(game["levels"]):
            again = False
            while True:
                page.locator("[data-again]" if again else "[data-start]" if n == 0 else "[data-next]").click()
                total = min(game["rounds"], len(level["items"]))
                missed, repeat = 0, 0
                played = dict(game, scene=level.get("scene", game["scene"]))
                if game.get("module") and not again:
                    for step in ("demo", "try"):
                        page.wait_for_selector(f'[data-step="{step}"]')
                        before = page.locator("[data-clue]").element_handle()
                        fits(page, f"{game['id']} L{n+1} {step}")
                        if step == "demo":
                            check(page.locator("[data-scene]").get_attribute("inert") is not None, f"{game['id']} L{n+1}: the demonstration takes taps")
                        else:
                            key = page.locator("[data-scene]").get_attribute("data-item")
                            page.wait_for_timeout(650)
                            shot(page, f"{game['id']}-L{n+1}-try")
                            play_round(page, played, [i for i in level["items"] if i["p"] == key][0], f"{game['id']} L{n+1} try", 0)
                        page.wait_for_function("el => !el.isConnected", arg=before, timeout=15000)
                for r in range(total):
                    try: page.locator("[data-clue]").wait_for()
                    except Exception:
                        page.screenshot(path="/tmp/stuck.png")
                        raise SystemExit(f"stuck {game['id']} L{n+1} r{r+1} {problems} {errors} :: {page.locator('body').inner_text()[:600]}")
                    page.wait_for_timeout(650)
                    key = page.locator("[data-scene]").get_attribute("data-item")
                    found = [i for i in level["items"] if i["p"] == key]
                    check(len(found) >= 1, f"{game['id']} L{n+1}: no item {key!r}")
                    if not found: raise SystemExit(problems)
                    where = f"{game['id']} L{n+1} r{r+1}"
                    fits(page, where)
                    if r == 0: shot(page, f"{game['id']}-L{n+1}")
                    before = page.locator("[data-clue]").element_handle()
                    wanted = 2 if (n, r) == (0, 1) and not again else 0
                    either = played["scene"] == "bridge" and not set(found[0]["a"]) - {o[0] for o in [found[0]["a"]] + found[0].get("alt", [])}
                    # speaking and making games have no wrong answer
                    if game["free"]: wanted = 0
                    if played["scene"] == "order" and len(set(found[0]["a"])) < 2: wanted = 0
                    if wanted and not either: missed += 1
                    play_round(page, played, found[0], where, wanted)
                    if r == 0 and n == 0: page.wait_for_timeout(900); shot(page, f"{game['id']}-right")
                    page.wait_for_function("el => !el.isConnected", arg=before, timeout=12000)
                for r in range(missed if game.get("module") else 0):
                    page.wait_for_selector('[data-step="again"]')
                    before = page.locator("[data-clue]").element_handle()
                    key = page.locator("[data-scene]").get_attribute("data-item")
                    page.wait_for_timeout(650)
                    play_round(page, played, [i for i in level["items"] if i["p"] == key][0], f"{game['id']} L{n+1} again", 0)
                    page.wait_for_function("el => !el.isConnected", arg=before, timeout=12000)
                    repeat += 1
                if game.get("module"): print(f"  level {n+1}: {total} rounds, {missed} missed, {repeat} played again")
                score = page.locator("[data-score]").inner_text()
                check(score.startswith(f"{total - missed} of {total}"), f"{game['id']} L{n+1}: {score}")
                if missed and (total - missed) / total < 0.8:
                    check(page.locator("[data-next]").count() == 0, f"{game['id']}: next level opened too soon")
                    again = True
                    continue
                break
        shot(page, f"{game['id']}-finish")
        page.get_by_role("button", name="Levels").click()
        page.get_by_role("button", name="⬅ Games").click()
        print("played", game["id"], len(game["levels"]), "levels")
    saved = json.loads(page.evaluate("localStorage.getItem('quizmela-hindi')"))
    for game in GAMES:
        q = saved["quests"].get(game["id"], {})
        check(q.get("open") == len(game["levels"]) - 1 and len(q.get("stars", [])) == len(game["levels"]), f"{game['id']} saved {q}")
    page.reload(); page.locator("[data-quests]").click()
    check(page.locator(f'[data-quest="{GAMES[0]["id"]}"]').inner_text().count("⭐") >= 1, "stars show on the list after a reload")

    # drag, not only tap
    d = fresh(b, errors, missing, viewport={"width": 390, "height": 760})
    # a level already played starts straight away, with no demonstration
    d.evaluate("localStorage.setItem('quizmela-hindi', JSON.stringify({started: true, quests: {noun: {open: 0, stars: [1]}, matra: {open: 0, stars: [1]}}}))"); d.reload(); d.locator("[data-quests]").click()
    d.locator('[data-quest="noun"]').click(); d.locator("[data-start]").click(); d.wait_for_timeout(900)
    item = [i for i in [g for g in DATA["games"] if g["id"] == "noun"][0]["levels"][0]["items"] if i["clue"] == d.locator("[data-clue]").get_attribute("data-clue")][0]
    drag(d, d.get_by_role("button", name=item["p"], exact=True), choice(d, item["a"][0])); d.wait_for_timeout(500)
    check("शाबाश" in d.get_by_role("status").inner_text(), "dragging onto a gate does not count")
    d.get_by_role("button", name="Stop the game").click(); d.get_by_role("button", name="⬅ Games").click()
    d.locator('[data-quest="matra"]').click(); d.locator("[data-start]").click(); d.wait_for_timeout(900)
    m = [g for g in DATA["games"] if g["id"] == "matra"][0]
    item = [i for i in m["levels"][0]["items"] if i["p"] == d.locator("[data-scene]").get_attribute("data-item")][0]
    drag(d, d.locator(f'[data-sign="{item["a"][0][1:]}"]'), d.locator(f'[data-letter="{item["a"][0][0]}"]')); d.wait_for_timeout(500)
    check("शाबाश" in d.get_by_role("status").inner_text(), "dragging a sign onto a letter does not count")

    # small screen, reduced motion
    s = fresh(b, errors, missing, viewport={"width": 360, "height": 640}, reduced_motion="reduce")
    for game in GAMES:
        s.locator(f'[data-quest="{game["id"]}"]').click(); s.locator("[data-start]").click(); s.wait_for_timeout(600)
        fits(s, f"small {game['id']}")
        s.get_by_role("button", name="Stop the game").click(); s.get_by_role("button", name="⬅ Games").click()

    # parents' view lists the skills
    page.goto(URL); page.reload()
    print("skills saved:", len(saved["skills"]))

    # the story scene with the video
    v = b.new_page(viewport={"width": 390, "height": 760})
    v.on("pageerror", lambda e: errors.append(str(e)))
    v.goto(URL); v.evaluate("localStorage.setItem('quizmela-hindi', JSON.stringify({started: true, stories: {hindi_001: {at: 2, words: {}}}}))"); v.reload()
    v.get_by_role("button", name="Story time").click()
    v.locator("button", has_text="Continue").or_(v.locator("button", has_text="बंदर और मीठे आम")).first.click()
    v.wait_for_timeout(2500)
    vid = v.locator("video")
    check(vid.count() == 1, "the story scene has no video")
    if vid.count():
        state = vid.evaluate("v => ({t: v.currentTime, w: v.videoWidth, muted: v.muted, err: v.error && v.error.code})")
        print("video:", state)
        if SHOTS: v.screenshot(path=f"{SHOTS}/story-video.png")
    v.evaluate("localStorage.setItem('quizmela-hindi', JSON.stringify({started: true, stories: {hindi_001: {at: 6, words: {}}}}))"); v.reload()
    v.get_by_role("button", name="Story time").click()
    v.locator("button", has_text="Continue").or_(v.locator("button", has_text="बंदर और मीठे आम")).first.click()
    v.wait_for_timeout(2500)
    src = v.locator("video").get_attribute("src") if v.locator("video").count() else None
    check(src and "friends-village" in src, f"last scene video: {src}")
    if src and SHOTS: v.locator("video").screenshot(path=f"{SHOTS}/story-video-2.png")
    check(not errors, f"page errors {errors[:3]}")
    check(not missing, f"failed requests {missing[:3]}")
    b.close()
print("PROBLEMS:", problems or "none")
