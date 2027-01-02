"""python tests/hindi_e2e.py URL [shots_dir] [--all]  Plays the Hindi lessons in a phone-sized browser."""
import json, re, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

URL, OUT = sys.argv[1], Path(sys.argv[2] if len(sys.argv) > 2 else "/tmp/hindi-shots")
KN, TE, TA = "--kn" in sys.argv, "--te" in sys.argv, "--ta" in sys.argv
ML = "--ml" in sys.argv
BN, MR = "--bn" in sys.argv, "--mr" in sys.argv
PAGE, KEY = ("/kannada", "quizmela-kannada") if KN else ("/telugu", "quizmela-telugu") if TE else ("/hindi", "quizmela-hindi")
if TA: PAGE, KEY = "/tamil", "quizmela-tamil"
if ML: PAGE, KEY = "/malayalam", "quizmela-malayalam"
if BN: PAGE, KEY = "/bengali", "quizmela-bengali"
if MR: PAGE, KEY = "/marathi", "quizmela-marathi"
def tr(hi, kn, te=None, ta=None, ml=None, bn=None, mr=None): return mr if MR else bn if BN else ml if ML else ta if TA else te if TE else kn if KN else hi
OUT.mkdir(parents=True, exist_ok=True)
src = (Path(__file__).parent.parent / "lib/hindi/content.ts").read_text()
ID = {hi: rom for hi, rom in re.findall(r'w\("([^"]+)", "[^"]+", "([^"]+)"', src)}
if TE: ID = {word: key for key, word in re.findall(r'(\w+): \["([^"]+)", "[^"]+", "[^"]+"', (Path(__file__).parent.parent / "lib/telugu/content.ts").read_text().split("TE_WORLDS:")[0])}
if KN: ID = {word: key for key, word in re.findall(r'(\w+): \["([^"]+)", "[^"]+", "[^"]+"', (Path(__file__).parent.parent / "lib/kannada/content.ts").read_text().split("KN_WORLDS:")[0])}
if TA: ID = {word: key for key, word in re.findall(r'(\w+): \["([^"]+)", "[^"]+", "[^"]+"', (Path(__file__).parent.parent / "lib/tamil/content.ts").read_text().split("TA_WORLDS:")[0])}
if ML: ID = {word: key for key, word in re.findall(r'(\w+): \["([^"]+)", "[^"]+", "[^"]+"', (Path(__file__).parent.parent / "lib/malayalam/content.ts").read_text().split("ML_WORLDS:")[0])}
for code, name, on in (("BN", "bengali", BN), ("MR", "marathi", MR)):
    if on: ID = {word: key for key, word in re.findall(r'(\w+): \["([^"]+)", "[^"]+", "[^"]+"', (Path(__file__).parent.parent / f"lib/{name}/content.ts").read_text().split(f"{code}_WORLDS:")[0])}
WORLDS = re.findall(r'world\("(\w+)", "([^"]+)"', src)
NODES = ["learn", "words", "listen", "play", "build", "speak", "review", "boss"]
ALL = [f"{w}:{n}" for w, _ in WORLDS for n in NODES]
STUB = """window.__said=[];window.SpeechSynthesisUtterance=function(t){this.text=t};
Object.defineProperty(window,'speechSynthesis',{value:{speak:u=>{window.__said.push(u.text);setTimeout(()=>u.onend&&u.onend(),30)},cancel(){},getVoices:()=>[{lang:'hi-IN'},{lang:'kn-IN'},{lang:'ta-IN'},{lang:'bn-IN'},{lang:'mr-IN'}],addEventListener(){},removeEventListener(){}}});"""
# these tests read what was said from __said, so make recorded clips fail over to the (stubbed) device voice
STUB += "HTMLMediaElement.prototype.play=()=>Promise.reject();"
seen, problems = set(), []
HINDI_ONLY = set("है हैं यह सुनो छुओ चुनो करो को में और फिर बनाओ ढूँढो क्या नहीं".split())

def said(page):
    for text in reversed(page.evaluate("window.__said")):
        m = re.match(tr(r"^(?:मुझे (\S+) चाहिए|(\S+) कहाँ है\?|सुनो: (\S+))$", r"^(?:ನನಗೆ (\S+) ಬೇಕು|(\S+) ಎಲ್ಲಿದೆ\?|ಕೇಳು: (\S+))$", r"^(?:నాకు (\S+) కావాలి|(\S+) ఎక్కడ ఉంది\?|విను: (\S+))$", r"^(?:எனக்கு (\S+) வேண்டும்|(\S+) எங்கே\?|கேள்: (\S+))$", r"^(?:എനിക്ക് (\S+) വേണം|(\S+) എവിടെ\?|കേൾക്കൂ: (\S+))$", r"^(?:আমি (\S+) চাই|(\S+) কোথায়\?|শোনো: (\S+))$", r"^(?:मला (\S+) पाहिजे|(\S+) कुठे आहे\?|ऐक: (\S+))$"), text)
        if m and (m[1] or m[2] or m[3]) in ID: return ID[m[1] or m[2] or m[3]]
        if text in ID: return ID[text]

def click(loc):
    loc.evaluate("e => e.scrollIntoView({block: 'center', inline: 'center'})", timeout=2000)
    loc.click(force=True, timeout=2000)

def act(page, title):
    words = page.locator("[data-word]")
    if title.startswith("New word"):
        click(page.locator("[data-new]"))
        click(page.get_by_role("button", name="Next"))
    elif title == "Tap a picture, then its word":
        for el in page.locator("[data-pic]:enabled").all():
            key = el.get_attribute("data-pic")
            click(el); click(page.locator(f'[data-word="{key}"]'))
    elif title == "Picture puzzle":
        for n, el in enumerate(page.locator("[data-slot]").all()):
            key = el.get_attribute("data-slot")
            label = page.locator("button", has=page.locator(f'[data-word="{key}"]'))
            if n == 0 and title not in seen:
                label.scroll_into_view_if_needed()  # a child scrolls to a word below the screen
                a, b = label.bounding_box(), el.bounding_box()
                page.mouse.move(a["x"] + a["width"] / 2, a["y"] + a["height"] / 2); page.mouse.down()
                page.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2, steps=8); page.mouse.up()
                page.wait_for_timeout(500)
                if label.count(): problems.append("drag did not place a puzzle word")
            else:
                click(label); click(el)
            page.wait_for_timeout(150)
        page.wait_for_timeout(1500)
    elif title == "Sound detective":
        click(page.get_by_role("button", name="Hear it again"))
        page.wait_for_timeout(100)
        text = page.evaluate("window.__said.at(-1)")
        click(page.locator(f'[data-word="{ID.get(text) if page.locator(f'[data-word="{ID.get(text)}"]').count() else "p-" + text}"]'))
    elif title == "Parrot Echo":
        said_it = page.get_by_role("button", name="I said it")
        if said_it.is_enabled(): click(said_it)
    elif title.startswith("Fruit Slice") and title not in seen:
        click(page.get_by_role("button", name="Hear it again"))
        key = said(page)
        box = page.locator(f'[data-word="{key}"]')
        box.evaluate("e => e.scrollIntoView({block: 'center'})")
        # swipe across the flying fruit
        for _ in range(6):
            b = box.bounding_box()
            page.mouse.move(b["x"] - 20, b["y"] + b["height"] / 2); page.mouse.down()
            page.mouse.move(b["x"] + b["width"] + 20, b["y"] + b["height"] / 2, steps=6); page.mouse.up()
            page.wait_for_timeout(200)
            if page.get_by_text("✂️").count(): break
        if not page.get_by_text("✂️").count(): problems.append("swipe did not slice the fruit")
    elif title == "Find the pairs":
        for key in dict.fromkeys(c.get_attribute("data-card") for c in page.locator("[data-card]").all()):
            pair = page.locator(f'[data-card="{key}"]')
            click(pair.nth(0)); click(pair.nth(1)); page.wait_for_timeout(800)
    elif title in ("Build the word", "Make the sentence"):
        # drag the first tile, tap the rest
        keys = sorted(int(e.get_attribute("data-part")) for e in page.locator("[data-part]").all())
        for n, k in enumerate(keys):
            tile = page.locator("button", has=page.locator(f'[data-part="{k}"]'))
            if n == 0 and title not in seen:
                tile.scroll_into_view_if_needed()
                a, b = tile.bounding_box(), page.locator("[data-drop]").bounding_box()
                page.mouse.move(a["x"] + a["width"] / 2, a["y"] + a["height"] / 2); page.mouse.down()
                page.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2, steps=8); page.mouse.up()
                page.wait_for_timeout(500)
                if tile.count(): problems.append(f"drag did not place a tile in {title}")
            else:
                click(tile)
            page.wait_for_timeout(150)
        page.wait_for_timeout(2500)
    elif title == "Which letter is missing?":
        click(page.locator("[data-right]"))
    elif title == "Listen, then say it out loud":
        click(page.get_by_role("button", name="I said it"))
    elif title in ("Tap each one to count, then choose", "Talk with Mithu"):
        for el in words.all():
            if el.is_enabled(): click(el)
            page.wait_for_timeout(100)
    else:
        if page.get_by_role("button", name="Hear it again").count():
            click(page.get_by_role("button", name="Hear it again"))
        key = said(page)
        target = page.locator(f'[data-word="{key}"]')
        if not target.count():
            problems.append(f"{title}: spoken word {key} is not on screen; said {page.evaluate('window.__said.slice(-5)')}; shown {[w.get_attribute('data-word') for w in page.locator('[data-word]').all()]}"); page.screenshot(path=OUT / "stuck.png"); raise SystemExit(problems)
        click(target.first)
        if title == "Catch the word you hear": page.wait_for_timeout(6500)

def lesson(page, node):
    world, key = node.split(":")
    name = dict(WORLDS)[world]
    click(page.locator(f'[data-node="{node}"]'))
    click(page.get_by_role("button", name="Let's go"))
    for _ in range(120):
        page.wait_for_timeout(450)
        if page.get_by_role("heading", name=tr("शाबाश!", "ಭೇಷ್!", "భేష్!", "சபாஷ்!", "കൊള്ളാം!", "শাবাশ!", "शाब्बास!")).count() or page.get_by_role("heading", name="Boss beaten").count(): break
        h = page.locator("h2")
        if not h.count(): continue
        title = h.first.inner_text().strip()
        kind = "New word" if title.startswith("New word") else title
        if kind not in seen:
            page.wait_for_timeout(600)
            page.screenshot(path=OUT / f"game{len(seen):02}.png")
            wide = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            if wide > 1: problems.append(f"{title}: scrolls sideways by {wide}px")
        if TA:
            other = page.evaluate("document.body.innerText.match(/[\\u0900-\\u0963\\u0966-\\u097f\\u0c00-\\u0cff]+/g)")
            if other: problems.append(f"{title}: another script on screen {other[:3]}")
        if ML:
            other = page.evaluate("document.body.innerText.match(/[\\u0900-\\u0963\\u0966-\\u097f\\u0b80-\\u0cff]+/g)")
            if other: problems.append(f"{title}: another script on screen {other[:3]}")
        if BN:
            other = page.evaluate("document.body.innerText.match(/[\\u0900-\\u0963\\u0966-\\u097f\\u0b80-\\u0d7f]+/g)")
            if other: problems.append(f"{title}: another script on screen {other[:3]}")
        if MR:  # Marathi shares Hindi's script, so look for words only Hindi uses
            other = [w for w in page.evaluate("document.body.innerText.match(/[\\u0900-\\u0963\\u0966-\\u097f]+/g) || []") if w in HINDI_ONLY]
            if other: problems.append(f"{title}: Hindi on screen {other[:3]}")
        try: act(page, title)
        except SystemExit: raise
        except Exception as e:
            if "Timeout" not in str(e): raise
        seen.add(kind)
        if title not in ("Catch the word you hear",): page.wait_for_timeout(1900)
    else:
        problems.append(f"{node}: never finished"); page.screenshot(path=OUT / "stuck.png"); raise SystemExit(problems)
    stars = page.get_by_label(re.compile(r"\d stars")).get_attribute("aria-label")
    print(node, stars, flush=True)
    click(page.get_by_role("button", name="My journey"))

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 390, "height": 760}, has_touch=True)
    page.add_init_script(STUB)
    page.on("pageerror", lambda e: problems.append(f"page error: {e}"))
    page.on("console", lambda m: m.type == "error" and problems.append(f"console: {m.text}"))
    page.goto(URL + PAGE)
    page.screenshot(path=OUT / "welcome.png")
    click(page.get_by_role("button", name="Gaju"))
    click(page.get_by_role("button", name="Play"))
    page.screenshot(path=OUT / "path.png")
    assert page.locator(f'[data-node="{ALL[1]}"]').is_disabled(), "second lesson should start locked"
    lo, hi = (int(x) for x in next((a[9:] for a in sys.argv if a.startswith("--worlds=")), "0-1").split("-"))
    if lo:  # open the path up to the first world being played
        page.evaluate("([key, ids]) => { const p = JSON.parse(localStorage.getItem(key)); for (const i of ids) p.nodes[i] = 2; localStorage.setItem(key, JSON.stringify(p)); }", [KEY, ALL[:lo * len(NODES)]])
        page.reload(); page.wait_for_timeout(800)
    for node in ALL[lo * len(NODES):hi * len(NODES)]:
        lesson(page, node)
        if problems: print("PROBLEMS so far:", problems, flush=True)
    if "--games" in sys.argv and not (BN or MR):
        for game in ["jungle", "build", "slice", "monster", "memory", "race", "find", "sentence", "echo"]:
            click(page.locator("nav").get_by_role("button", name="Games")); click(page.locator(f'[data-game="{game}"]')); click(page.get_by_role("button", name="Start"))
            for _ in range(60):
                page.wait_for_timeout(1900)
                if page.get_by_role("heading", name=tr("शाबाश!", "ಭೇಷ್!", "భేష్!")).count(): break
                h = page.locator("h2")
                title = h.first.inner_text().strip()
                if title not in seen:
                    page.screenshot(path=OUT / f"lib-{game}.png")
                    if page.evaluate("document.documentElement.scrollWidth - innerWidth") > 1: problems.append(f"{title}: scrolls sideways")
                try: act(page, title)
                except Exception as e:
                    if "Timeout" not in str(e): raise
                seen.add(title)
            else:
                problems.append(f"game {game} never finished"); page.screenshot(path=OUT / "stuck.png"); continue
            print("game", game, page.get_by_text(re.compile(r"^Score \d+")).inner_text().replace("\n", " "), flush=True)
            click(page.get_by_role("button", name="All games"))
            click(page.locator("nav").get_by_role("button", name="Journey"))
    if not TA and not ML and not BN and not MR:
        click(page.locator("nav").get_by_role("button", name="Games")); click(page.locator('[data-game="show"]')); click(page.get_by_role("button", name="Start"))
        for _ in range(80):
            page.wait_for_timeout(1900)
            if page.get_by_role("heading", name="Podium").count(): break
            h = page.locator("h2")
            if h.count():
                try: act(page, h.first.inner_text().strip())
                except Exception as e:
                    if "Timeout" not in str(e): raise
        else:
            problems.append("arena never finished")
        page.screenshot(path=OUT / "podium.png", full_page=True)
        print("arena podium:", page.get_by_role("heading", name="Podium").count())
        click(page.get_by_role("button", name="All games"))
    for tab in ["Today", "Rewards", "Grown-ups"]:
        click(page.locator("nav").get_by_role("button", name=tab)); page.wait_for_timeout(400)
        if tab == "Grown-ups":
            a, b = map(int, re.findall(r"\d+", page.locator("label").inner_text()))
            page.get_by_role("textbox").fill(str(a * b)); click(page.get_by_role("button", name="Open"))
        page.screenshot(path=OUT / f"{tab}.png", full_page=True)
    click(page.get_by_role("button", name="Make family quiz")); page.wait_for_timeout(1000)
    print("family quiz signed out:", page.get_by_role("status").last.inner_text())
    page.reload(); page.wait_for_timeout(800)
    saved = json.loads(page.evaluate("key => localStorage.getItem(key)", KEY))
    print("saved after reload:", len(saved["nodes"]), "lessons,", saved["xp"], "xp,", len(saved["words"]), "words")
    print("games played:", sorted(seen))
    browser.close()
# signed out, the family quiz is refused; that one is expected
problems = [x for x in problems if "401" not in x]
print("PROBLEMS:", problems or "none")
sys.exit(1 if problems else 0)
