"""Browser check of the whole flow. Needs a running server:  python tests/e2e.py http://localhost:3000 [shots_dir]
(pip install playwright && playwright install chromium)"""
import os, re, sys, time, json
from playwright.sync_api import sync_playwright, expect

URL = sys.argv[1]; OUT = sys.argv[2] if len(sys.argv) > 2 else "."
errors = []
AXE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "node_modules", "axe-core", "axe.min.js")
findings = []
def audit(page, name):
    """Accessibility scan (WCAG A/AA) and sideways-scroll check of one screen."""
    time.sleep(1.2)  # let entrance animations finish so contrast is measured correctly
    page.add_script_tag(path=AXE)
    res = page.evaluate("async () => (await axe.run(document, {runOnly: ['wcag2a','wcag2aa','wcag21aa']})).violations.map(v => v.id + ' ×' + v.nodes.length + ' ' + v.nodes[0].target.join(' ') + ' | ' + v.nodes[0].failureSummary.split('\\n')[1])")
    findings.extend(f"{name}: {r}" for r in res)
    if page.evaluate("document.documentElement.scrollWidth > innerWidth + 1"): findings.append(f"{name}: scrolls sideways")
def fits(page, name):
    if page.evaluate("document.documentElement.scrollHeight > innerHeight + 2"): findings.append(f"{name}: needs vertical scroll on a projector " + str(page.evaluate("[document.documentElement.scrollHeight - innerHeight, ...[...document.querySelectorAll('main > *, main > * > * > *')].map(e => e.tagName + ':' + Math.round(e.getBoundingClientRect().height))]")))
def watch(page, who):
    page.on("pageerror", lambda e: errors.append(f"{who}: {e}"))
    page.on("console", lambda m: m.type == "error" and errors.append(f"{who}: {m.text}"))

with sync_playwright() as p:
    b = p.chromium.launch()
    host = b.new_page(viewport={"width": 1280, "height": 720}); watch(host, "host")
    host.on("dialog", lambda d: d.accept())
    for w, h in [(390, 844), (768, 1024), (1280, 720), (1920, 1080)]:
        host.set_viewport_size({"width": w, "height": h}); host.goto(URL + "/"); audit(host, f"landing {w}")
        host.screenshot(path=f"{OUT}/landing{w}.png", full_page=True)
    host.set_viewport_size({"width": 1280, "height": 720})
    host.goto(URL + "/host"); audit(host, "sign in")
    host.get_by_role("button", name="Create an account").click()
    host.get_by_placeholder("Your name").fill("Asha")
    host.get_by_placeholder("Email").fill(f"e2e{int(time.time())}@example.com")
    host.get_by_placeholder("Password (8+ characters)").fill("correct horse")
    host.get_by_role("button", name="Create account", exact=True).click()

    # ---- the studio: one question of each of the eight types, built through the UI ----
    import base64, struct, zlib
    def png(w, h, rgb):
        def chunk(t, d): return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
        return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress((b"\0" + bytes(rgb) * w) * h)) + chunk(b"IEND", b"")
    clip = None
    try:
        import subprocess
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=s=320x180:d=2", "-c:v", "libvpx", f"{OUT}/clip.webm"], check=True)
        clip = f"{OUT}/clip.webm"
    except Exception as e: print("no ffmpeg:", e)

    editor = lambda: host.get_by_role("region", name="Question editor")
    side = lambda: host.get_by_role("complementary", name="Question settings and preview")
    nav = lambda: host.get_by_role("navigation", name="Questions")
    dialog = lambda name: host.get_by_role("dialog", name=name)
    saved = lambda: expect(host.get_by_role("status").filter(has_text="All changes saved")).to_be_visible(timeout=15000)
    def upload(label, name, data, mime="image/png"):
        editor().get_by_role("button", name=label).first.click()
        d = host.get_by_role("dialog").last
        d.locator("input[type=file]").set_input_files(files=[{"name": name, "mimeType": mime, "buffer": data}])
        expect(host.locator("dialog[open]")).to_have_count(0, timeout=15000)
    def add(type_label):
        nav().get_by_text("Add question").click()
        try: expect(nav().get_by_role("button", name=type_label, exact=True)).to_be_visible(timeout=4000)
        except AssertionError:
            print("PAGE ERRORS", errors[:4]); raise
        nav().get_by_role("button", name=type_label, exact=True).click()
    def question(text): editor().get_by_role("textbox", name="Question", exact=True).fill(text)
    def answers(*values):
        for i, v in enumerate(values, 1): editor().get_by_role("textbox", name=f"Answer {i} text").fill(v)
    def correct(i): editor().get_by_label(f"Answer {i} is correct").check()
    def seconds(n): side().get_by_label("Time limit (seconds)").fill(str(n))

    host.get_by_role("link", name="Create quiz").click()
    host.get_by_role("textbox", name="Quiz title").fill("हिन्दी प्रश्नोत्तरी")
    host.wait_for_url(re.compile(r"/host/quiz/[0-9a-f-]{36}"))  # autosave created the draft
    studio_url = host.url
    host.get_by_role("textbox", name="Description").fill("Studio acceptance quiz")
    host.get_by_role("textbox", name="Category").fill("GK")

    # 1 multiple choice (Hindi, formatting, image)
    question("भारत की **राजधानी** क्या है?"); answers("नई दिल्ली", "मुंबई", "चेन्नई", "कोलकाता"); correct(1); seconds(30); side().get_by_label("Points").fill("1500")
    upload("Question image", "नक्शा.png", png(320, 180, (10, 120, 200)))
    # 2 true/false with explanation
    add("True / False"); question("सूरज पूर्व में उगता है।"); correct(1); seconds(15)
    editor().get_by_role("textbox", name=re.compile("Explanation")).fill("पृथ्वी पश्चिम से पूर्व घूमती है।")
    # 3 multiple select
    add("Multiple select"); question("Which are even?"); answers("2", "3", "4", "5"); correct(1); correct(3); editor().get_by_label("Partial credit").select_option("correct"); seconds(25)
    # 4 type answer
    add("Type the answer"); question("Capital of Japan?"); editor().get_by_role("textbox", name="Answer 1 text").fill("Tokyo"); seconds(45)
    # 5 poll
    add("Poll"); question("ನಿಮ್ಮ ನೆಚ್ಚಿನ ಹಣ್ಣು? తెలుగు தமிழ்"); answers("आम", "Apple", "Banana", "Grapes")
    # 6 ordering
    add("Puzzle / ordering"); question("छोटे से बड़ा"); answers("1", "2", "3", "4"); seconds(40)
    # 7 image answers
    add("Image choice"); question("Which one is red?"); answers("red", "green", "blue", "black")
    for i, c in enumerate([(220, 30, 30), (30, 160, 60), (30, 60, 220), (0, 0, 0)], 1): upload(f"Answer {i} picture", f"c{i}.png", png(64, 64, c))
    correct(1); seconds(20)
    # 8 video
    add("Video question"); question("What did you see? $x^2$")
    if clip: upload("Upload video", "clip.webm", open(clip, "rb").read(), "video/webm")
    else: editor().get_by_label("Video link").fill("https://youtu.be/dQw4w9WgXcQ")
    answers("A test pattern", "A cat", "A car", "A tree"); correct(1); seconds(20)
    saved()
    expect(nav().get_by_text("incomplete")).to_have_count(0)
    expect(nav().get_by_role("button", name=re.compile("^Delete question"))).to_have_count(8)
    host.screenshot(path=f"{OUT}/studio.png", full_page=True); audit(host, "studio video")

    # edit options, reorder, duplicate, delete
    nav().get_by_role("button", name=re.compile(r"^3\. Which are even")).click()
    editor().get_by_role("button", name=re.compile("Add (answer|option)")).click(); editor().get_by_role("textbox", name="Answer 5 text").fill("7")
    host.screenshot(path=f"{OUT}/studio_multi.png"); audit(host, "studio multiselect")
    nav().get_by_role("button", name="Move question 3 up").click()
    expect(nav().get_by_role("button", name=re.compile(r"^2\. Which are even"))).to_be_visible()
    nav().get_by_role("button", name="Move question 2 down").click()
    nav().get_by_role("button", name="Duplicate question 2").click()
    expect(nav().get_by_role("button", name=re.compile("^Delete question"))).to_have_count(9)
    nav().get_by_role("button", name="Delete question 3").click()
    expect(nav().get_by_role("button", name=re.compile("^Delete question"))).to_have_count(8)

    # validation shows beside the field, and invalid content cannot be published
    nav().get_by_role("button", name=re.compile(r"^1\. ")).click()
    editor().get_by_role("textbox", name="Answer 2 text").fill("")
    expect(nav().get_by_text("incomplete")).to_have_count(1)
    host.get_by_role("button", name="Publish").click(); expect(host.get_by_role("status").filter(has_text="Not saved: Question 1")).to_be_visible()
    editor().get_by_role("textbox", name="Answer 2 text").fill("मुंबई"); saved()

    # reload: everything is still there, in any script
    host.reload()
    expect(host.get_by_role("textbox", name="Quiz title")).to_have_value("हिन्दी प्रश्नोत्तरी")
    expect(editor().get_by_role("textbox", name="Question", exact=True)).to_have_value("भारत की **राजधानी** क्या है?")
    expect(side().get_by_label("Time limit (seconds)")).to_have_value("30")
    expect(nav().get_by_role("button", name=re.compile("^Delete question"))).to_have_count(8)

    # preview: phone and big screen, using the real game screens
    host.get_by_role("button", name="Preview", exact=True).click()
    frame = host.frame_locator("dialog iframe")
    frame.get_by_role("button", name=re.compile("नई दिल्ली")).click()
    expect(frame.get_by_text("Correct!")).to_be_visible()
    host.screenshot(path=f"{OUT}/preview_phone.png")
    host.get_by_role("button", name="Big screen").click()
    expect(frame.get_by_text("राजधानी")).to_be_visible(); time.sleep(1); host.screenshot(path=f"{OUT}/preview_host.png")
    host.get_by_role("button", name="Next", exact=True).click()
    host.get_by_role("button", name="Close preview").click()

    # settings, history, bank
    host.get_by_role("button", name="Settings", exact=True).click()
    dialog("Quiz settings").get_by_label("Visibility").select_option("public")
    dialog("Quiz settings").get_by_label("Allow late joining").check()
    dialog("Quiz settings").get_by_role("button", name="Cover image").click()
    host.get_by_role("dialog", name=re.compile("Cover image|Media")).last.locator("input[type=file]").set_input_files(files=[{"name": "cover.png", "mimeType": "image/png", "buffer": png(320, 180, (200, 80, 160))}])
    expect(dialog("Quiz settings").get_by_role("img", name="Cover")).to_be_visible()
    audit(host, "settings dialog")
    dialog("Quiz settings").get_by_role("button", name="Close").click(); saved()
    host.get_by_role("button", name="Save to bank").click(); expect(host.get_by_text("Saved to question bank")).to_be_visible()

    # export, then import both formats
    with host.expect_download() as d: host.get_by_role("button", name="Export JSON").click()
    exported = open(d.value.path(), encoding="utf-8").read()
    assert "हिन्दी प्रश्नोत्तरी" in exported and "తెలుగు" in exported and len(json.loads(exported)["quiz"]["questions"]) == 8
    host.get_by_role("button", name="History").click(); expect(dialog("Version history").get_by_role("button", name="Restore").first).to_be_visible(); dialog("Version history").get_by_role("button", name="Close").click()
    host.get_by_role("button", name="Import CSV").click()
    csv = "type,question,option1,option2,correct\nmultiple,मेरा प्रश्न,हाँ,नहीं,1\n"
    dialog("Import questions").locator("input[type=file]").set_input_files(files=[{"name": "q.csv", "mimeType": "text/csv", "buffer": csv.encode("utf-8-sig")}])
    expect(nav().get_by_role("button", name=re.compile("^Delete question"))).to_have_count(9)
    nav().get_by_role("button", name="Delete question 9").click(); saved()

    # publish, then check the phone layout
    host.get_by_role("button", name="Publish").click(); expect(host.get_by_text("Published", exact=True).first).to_be_visible(); saved()
    host.set_viewport_size({"width": 390, "height": 844}); audit(host, "studio phone"); host.screenshot(path=f"{OUT}/studio_phone.png", full_page=True)
    host.set_viewport_size({"width": 1280, "height": 720})

    # drag a question to a new place with the mouse
    titles = lambda: nav().locator("button[aria-current], li button.min-w-0").all_inner_texts()
    first = titles()[0]
    host.evaluate("scrollTo(0, 0)"); nav().locator("ul, ol").first.evaluate("e => e.scrollTop = 0"); host.wait_for_timeout(500)
    grip = nav().locator("li span.cursor-grab").first.bounding_box(); target = nav().locator("li").nth(1).bounding_box()
    host.mouse.move(grip["x"] + 5, grip["y"] + 5); host.mouse.down()
    for step in range(1, 13): host.mouse.move(grip["x"] + 5, grip["y"] + 5 + (target["height"] + 20) * step / 12); host.wait_for_timeout(30)
    host.mouse.up(); host.wait_for_timeout(600)
    assert titles()[0] != first, f"drag did not reorder: {titles()[:2]} {grip} {target} " + str(host.evaluate("([x,y]) => document.elementFromPoint(x,y)?.outerHTML.slice(0,150)", [grip["x"]+5, grip["y"]+5]))
    nav().get_by_role("button", name=re.compile("Move question 2 up")).click(); saved()

    # an invalid edit to a published quiz is not saved, and is offered back after a reload
    host.get_by_role("textbox", name="Quiz title").fill("Changed but not saveable")
    nav().get_by_role("button", name=re.compile(r"^1\. ")).click()
    editor().get_by_role("textbox", name="Question", exact=True).fill("")
    expect(host.get_by_role("status").filter(has_text="Not saved")).to_be_visible()
    host.reload()
    expect(host.get_by_role("textbox", name="Quiz title")).to_have_value("हिन्दी प्रश्नोत्तरी")  # the published copy is intact
    host.get_by_role("button", name="Restore as draft").click()
    expect(host.get_by_role("textbox", name="Quiz title")).to_have_value("Changed but not saveable"); saved()
    host.get_by_role("textbox", name="Quiz title").fill("हिन्दी प्रश्नोत्तरी")
    editor().get_by_role("textbox", name="Question", exact=True).fill("भारत की **राजधानी** क्या है?"); saved()
    host.get_by_role("button", name="Publish").click(); expect(host.get_by_text("Published", exact=True).first).to_be_visible(); saved()

    host.goto(URL + "/host")
    host.get_by_role("button", name="Import", exact=True).click()
    dialog("Import a quiz").locator("input[type=file]").set_input_files(files=[{"name": "bad.csv", "mimeType": "text/csv", "buffer": b"type,question,option1,correct\nessay,x,a,1\n"}])
    expect(dialog("Import a quiz").get_by_role("alert")).to_contain_text("Row 2")
    audit(host, "import dialog")
    dialog("Import a quiz").locator("input[type=file]").set_input_files(files=[{"name": "q.json", "mimeType": "application/json", "buffer": exported.encode()}])
    host.wait_for_url(re.compile(r"/host/quiz/[0-9a-f-]{36}"))
    assert host.url != studio_url
    expect(nav().get_by_role("button", name=re.compile("^Delete question"))).to_have_count(8)

    # 100 questions: the editor stays responsive
    rows = "".join(f"multiple,Question number {i},a,b,1\n" for i in range(1, 101))
    r = host.evaluate("""async (text) => { const c = await (await fetch('/api/quizzes/import', {method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({kind:'csv', text})})).json();
      const s = await fetch('/api/quizzes', {method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({title:'Hundred', description:'', category:'', tags:[], status:'draft', theme:'dark', settings:{}, questions:c.questions})}); return (await s.json()).id }""", "type,question,option1,option2,correct\n" + rows)
    t0 = time.time(); host.goto(f"{URL}/host/quiz/{r}"); expect(nav().get_by_role("button", name=re.compile("^Delete question"))).to_have_count(100); load = time.time() - t0
    t0 = time.time(); editor().get_by_role("textbox", name="Question", exact=True).press_sequentially(" typed into a long quiz", delay=0); typing = (time.time() - t0) / 23 * 1000
    t0 = time.time(); nav().get_by_role("button", name=re.compile(r"^100\. ")).click(); expect(editor().get_by_role("textbox", name="Question", exact=True)).to_have_value("Question number 100"); switch = time.time() - t0
    print(f"100 QUESTIONS: load {load:.2f}s, {typing:.0f}ms per keystroke, switch {switch:.2f}s"); saved()

    # media library and bank pages
    host.get_by_role("link", name="Media").click(); expect(host.get_by_text("cover.png")).to_be_visible(); audit(host, "media"); host.screenshot(path=f"{OUT}/media.png", full_page=True)
    host.get_by_role("button", name=re.compile("Crop")).first.click()
    d = host.get_by_role("dialog").last; host.screenshot(path=f"{OUT}/crop.png"); audit(host, "crop")
    d.get_by_role("button", name=re.compile("1:1")).click(); d.get_by_role("button", name=re.compile("Save")).click(); expect(host.locator("dialog[open]")).to_have_count(0)
    host.get_by_role("link", name="Question bank").click(); expect(host.get_by_role("button", name=re.compile("^Edit "))).to_have_count(1)
    host.get_by_role("button", name=re.compile("^Duplicate ")).click(); expect(host.get_by_role("button", name=re.compile("^Edit "))).to_have_count(2)
    host.get_by_role("button", name=re.compile("^Edit ")).first.click(); audit(host, "bank edit")
    host.get_by_role("dialog").get_by_role("button", name="Save question").click(); expect(host.locator("dialog[open]")).to_have_count(0); audit(host, "bank")

    # ---- host the studio quiz and play all eight types with two phones ----
    host.goto(studio_url); host.get_by_role("button", name="Host live game").click()
    host.wait_for_url(re.compile("/game/.*/host"))
    spin = host.locator("p.pin").first; expect(spin).to_have_text(re.compile(r"^\d{6}$"))
    duo = []
    for name in ["आशा", "Kiran"]:
        pg = b.new_context(viewport={"width": 390, "height": 800}, has_touch=True).new_page(); watch(pg, name); duo.append(pg)
        pg.goto(URL + "/join"); pg.get_by_placeholder("Game PIN").fill(spin.inner_text()); pg.get_by_role("button", name="Join", exact=True).click()
        pg.get_by_placeholder("Nickname").fill(name); pg.get_by_role("button", name="Join", exact=True).click(); expect(pg.get_by_text("You're in!")).to_be_visible()
    host.get_by_role("button", name="Start", exact=True).click()
    tap = lambda pg, t: pg.get_by_role("button", name=re.compile(t)).first.click()
    send_btn = lambda pg: pg.get_by_role("button", name="Submit answer").click()
    for i in range(8):
        for pg in duo: expect(pg.get_by_text(f"Question {i+1} of 8")).to_be_visible(timeout=20000); expect(pg.locator("h1.text-2xl")).to_be_visible(timeout=20000)
        if i in (0, 5, 6, 7): time.sleep(1); host.screenshot(path=f"{OUT}/live{i+1}.png"); duo[0].screenshot(path=f"{OUT}/live{i+1}_phone.png"); audit(duo[0], f"phone live {i+1}")
        fits(host, f"studio live question {i+1}")
        for pg in duo:
            if i == 0: tap(pg, "नई दिल्ली")
            elif i == 1: pg.get_by_role("button", name="True", exact=True).click()
            elif i == 2: tap(pg, "^2"); tap(pg, "^4"); send_btn(pg)
            elif i == 3: pg.get_by_placeholder("Type your answer").fill("tokyo"); send_btn(pg)
            elif i == 4: tap(pg, "आम")
            elif i == 5:
                for target, want in enumerate(["1", "2", "3", "4"]):
                    while True:
                        order = [x.split("Move ")[1].rsplit(" up", 1)[0] for x in pg.eval_on_selector_all("button[aria-label^='Move '][aria-label$=' up']", "els => els.map(e => e.getAttribute('aria-label'))")]
                        if order.index(want) == target: break
                        pg.get_by_role("button", name=f"Move {want} up", exact=True).click()
                send_btn(pg)
            else: tap(pg, "red" if i == 6 else "A test pattern")
        expect(host.get_by_role("button", name="Next")).to_be_visible(); time.sleep(1.2); fits(host, f"studio live reveal {i+1}")
        if i == 6: host.screenshot(path=f"{OUT}/live7_reveal.png")
        if i != 4: expect(duo[0].get_by_text("Correct!")).to_be_visible(timeout=15000)
        else: expect(duo[0].get_by_text("Thanks for voting")).to_be_visible(timeout=15000)
        host.get_by_role("button", name="Next").click()
        if i < 7:
            expect(host.get_by_role("heading", name="Leaderboard")).to_be_visible(); host.get_by_role("button", name="Next").click()
    expect(host.get_by_role("heading", name="Game over!")).to_be_visible()
    host.get_by_role("link", name="View report").click(); expect(host.get_by_text("Participants", exact=True)).to_be_visible()

    host.get_by_role("link", name="Dashboard").click()
    host.get_by_role("button", name=re.compile("Around the world")).click()
    card = host.locator("article", has_text="Around the world")
    expect(card).to_be_visible()
    host.screenshot(path=f"{OUT}/dashboard.png", full_page=True); audit(host, "dashboard")
    host.set_viewport_size({"width": 390, "height": 844}); audit(host, "dashboard phone"); host.screenshot(path=f"{OUT}/dashboard_phone.png"); host.set_viewport_size({"width": 1280, "height": 720})
    host.get_by_role("link", name="AI quiz generator").click(); expect(host.get_by_text("Not set up yet")).to_be_visible(); audit(host, "ai generator"); host.go_back()
    host.keyboard.press("Escape"); expect(host.get_by_role("dialog")).to_have_count(0)
    card.get_by_role("button", name="Host").click()
    host.wait_for_url(re.compile("/game/.*/host"))
    pin_el = host.locator("p.pin").first
    expect(pin_el).to_have_text(re.compile(r"^\d{6}$")); pin = pin_el.inner_text()

    players = []
    for name in ["Ravi", "Meera", "Sam"]:
        ctx = b.new_context(viewport={"width": 390, "height": 800}, has_touch=True)
        pg = ctx.new_page(); watch(pg, name); players.append(pg)
        pg.goto(URL + "/join")
        if name == "Ravi": audit(pg, "pin"); pg.screenshot(path=f"{OUT}/phone_pin.png")
        pg.get_by_placeholder("Game PIN").fill(pin); pg.get_by_role("button", name="Join", exact=True).click()
        if name == "Ravi":
            audit(pg, "nickname"); pg.get_by_role("button", name="Suggest one").click(); assert pg.get_by_placeholder("Nickname").input_value(); pg.screenshot(path=f"{OUT}/phone_nickname.png")
        pg.get_by_role("button", name="Tiger").click()
        pg.get_by_placeholder("Nickname").fill(name); pg.get_by_role("button", name="Join", exact=True).click()
        expect(pg.get_by_text("You're in!")).to_be_visible()
    expect(host.get_by_text("3 players", exact=True)).to_be_visible()
    audit(host, "host lobby"); host.screenshot(path=f"{OUT}/lobby.png"); fits(host, "host lobby")
    audit(players[0], "phone lobby"); players[0].screenshot(path=f"{OUT}/phone_lobby.png")
    host.get_by_role("button", name="Start").click()

    btn = lambda pg, text: pg.get_by_role("button", name=text, exact=True)
    def answer(pg, i):
        if i == 0: btn(pg, "Mars").click()
        elif i == 1: btn(pg, "True").click()
        elif i == 2: btn(pg, "Whale").click(); btn(pg, "Bat").click(); btn(pg, "Submit answer").click()
        elif i == 3: pg.get_by_placeholder("Type your answer").fill("tokyo"); btn(pg, "Submit answer").click()
        elif i == 4:
            for target, want in enumerate(["Ant", "Cat", "Horse", "Elephant"]):
                while True:
                    order = [x[5:-3] for x in pg.eval_on_selector_all("button[aria-label^='Move '][aria-label$=' up']", "els => els.map(e => e.getAttribute('aria-label'))")]
                    if order.index(want) == target: break
                    pg.get_by_role("button", name=f"Move {want} up", exact=True).click()
            btn(pg, "Submit answer").click()
        else: btn(pg, "Art").click()

    for i in range(6):
        for pg in players: expect(pg.get_by_text(f"Question {i+1} of 6")).to_be_visible(timeout=15000); expect(pg.locator("h1.text-2xl")).to_be_visible(timeout=15000)
        if i == 0:
            audit(host, "host question"); fits(host, "host question"); audit(players[0], "phone question")
            host.screenshot(path=f"{OUT}/question.png"); players[0].screenshot(path=f"{OUT}/phone_question.png")
            host.set_viewport_size({"width": 1920, "height": 1080}); fits(host, "host question 1080"); host.screenshot(path=f"{OUT}/question1080.png"); host.set_viewport_size({"width": 1280, "height": 720})
            players[2].reload()  # refresh keeps the player's seat
            expect(players[2].get_by_text("Sam")).to_be_visible()
        for pg in players: answer(pg, i)
        if i < 5: expect(players[0].get_by_text("Correct!")).to_be_visible()
        else: expect(players[0].get_by_text("Thanks for voting")).to_be_visible()
        if i == 0:
            audit(host, "host reveal"); fits(host, "host reveal"); audit(players[0], "phone reveal")
            host.screenshot(path=f"{OUT}/reveal.png"); players[0].screenshot(path=f"{OUT}/phone_reveal.png")
        host.get_by_role("button", name="Next").click()
        if i < 5:
            expect(host.get_by_role("heading", name="Leaderboard")).to_be_visible()
            if i == 1: audit(host, "host leaderboard"); fits(host, "host leaderboard"); audit(players[1], "phone leaderboard"); host.screenshot(path=f"{OUT}/leaderboard.png")
            host.get_by_role("button", name="Next").click()

    expect(host.get_by_role("heading", name="Game over!")).to_be_visible()
    time.sleep(2.8); host.screenshot(path=f"{OUT}/podium.png"); players[0].screenshot(path=f"{OUT}/phone_final.png")
    audit(host, "podium"); fits(host, "podium"); audit(players[0], "phone final")
    host.get_by_role("link", name="View report").click()
    expect(host.get_by_text("Participants", exact=True)).to_be_visible(); audit(host, "report")
    host.screenshot(path=f"{OUT}/report.png", full_page=True)
    with host.expect_download() as d: host.get_by_role("link", name="Export CSV").click()
    assert "Meera" in open(d.value.path(), encoding="utf-8-sig").read()

    # play again from the podium starts a fresh lobby
    host.go_back(); expect(host.get_by_role("button", name="Play again")).to_be_visible()
    old = host.url; host.get_by_role("button", name="Play again").click()
    expect(host.get_by_role("button", name="Start")).to_be_visible(); assert host.url != old

    # leaving a brand-new quiz mid-edit saves it once and doesn't touch the next page's address
    host.goto(URL + "/host"); host.get_by_role("link", name="Create quiz").click()
    host.get_by_role("textbox", name="Quiz title").fill("Left in a hurry")
    host.get_by_role("link", name="Dashboard").click()
    expect(host).to_have_url(URL + "/host"); host.wait_for_timeout(2500)
    assert host.url == URL + "/host", host.url
    host.reload(); expect(host.get_by_role("heading", name="Left in a hurry")).to_have_count(1)
    host.goto(URL + "/host")

    # keyboard only, with reduced motion: join a fresh game and see focus
    host.get_by_role("article").filter(has_text="Around the world").get_by_role("button", name="Host").click(); kpin = host.locator("p.pin").first
    expect(kpin).to_have_text(re.compile(r"^\d{6}$"))
    kb = b.new_context(reduced_motion="reduce", viewport={"width": 390, "height": 844}).new_page()
    kb.goto(URL + "/join"); kb.get_by_placeholder("Game PIN").focus(); kb.keyboard.type(kpin.inner_text()); kb.keyboard.press("Enter")
    kb.get_by_role("button", name="Panda").focus(); kb.keyboard.press("Space")
    assert kb.evaluate("getComputedStyle(document.activeElement).outlineStyle") != "none", "no focus ring"
    kb.get_by_placeholder("Nickname").focus(); kb.keyboard.type("Keys"); kb.keyboard.press("Enter")
    expect(host.get_by_text("Keys")).to_be_visible()
    host.get_by_role("button", name="Cancel game").click(); host.get_by_role("button", name="Cancel the game").click()
    expect(kb.get_by_text("This game was cancelled.")).to_be_visible()

    # Hindi player screen
    hp = b.new_page(viewport={"width": 390, "height": 700}); watch(hp, "hindi")
    hp.goto(URL + "/join"); hp.get_by_role("button", name="English / हिंदी").click()
    expect(hp.get_by_placeholder("गेम पिन")).to_be_visible(); hp.screenshot(path=f"{OUT}/hindi.png")
    hp.get_by_placeholder("गेम पिन").fill("000000"); hp.get_by_role("button", name="शामिल हों").click()
    expect(hp.get_by_role("alert").filter(has_text="No game")).to_be_visible()
    b.close()

# the deliberate bad PIN (404) and bad CSV (400) are logged in the browser console
errors = [e for e in errors if "404" not in e and "401" not in e and "400" not in e]
print("AUDIT:", len(findings), "finding(s)"); print("\n".join(findings))
print("BROWSER FLOW PASSED" if not errors else "ERRORS:\n" + "\n".join(errors))
