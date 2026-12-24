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
    if page.evaluate("document.documentElement.scrollHeight > innerHeight + 2"): findings.append(f"{name}: needs vertical scroll on a projector")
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

    # create a quiz by hand in the editor, with an image and a bank round trip
    host.get_by_role("link", name="Create quiz").click()
    host.get_by_placeholder("Quiz title").fill("Editor made quiz")
    host.wait_for_url(re.compile(r"/host/quiz/[0-9a-f-]{36}"))  # autosave created the draft
    host.get_by_placeholder("Question", exact=True).fill("2 + 2 = ?")
    for i, v in enumerate(["4", "3", "5", "22"], 1): host.get_by_placeholder(f"Answer {i}").fill(v)
    host.locator("input[type=file]").set_input_files(files=[{"name": "a.png", "mimeType": "image/png", "buffer": __import__("base64").b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==")}])
    expect(host.get_by_role("button", name="Remove image")).to_be_visible()
    expect(host.get_by_text("All changes saved")).to_be_visible()
    host.reload(); expect(host.get_by_placeholder("Question", exact=True)).to_have_value("2 + 2 = ?")  # survived a reload
    host.get_by_role("button", name="Save to bank").click(); expect(host.get_by_text("Saved to question bank")).to_be_visible()
    host.get_by_role("button", name="Add from bank").click()
    host.get_by_role("dialog").get_by_role("button", name=re.compile("2 \\+ 2")).click()
    host.get_by_role("button", name="Preview quiz").click()
    host.get_by_role("dialog").get_by_role("button", name="4", exact=True).click()
    expect(host.get_by_role("dialog").get_by_text("Correct!")).to_be_visible()
    host.get_by_role("button", name="Close").click()
    host.get_by_role("button", name="Publish").click(); expect(host.get_by_text("Published", exact=True).first).to_be_visible()
    expect(host.get_by_placeholder("Quiz title")).to_have_value("Editor made quiz"); time.sleep(0.5)
    host.screenshot(path=f"{OUT}/editor.png", full_page=True); audit(host, "editor")
    host.set_viewport_size({"width": 390, "height": 844}); audit(host, "editor phone"); host.set_viewport_size({"width": 1280, "height": 720})

    host.get_by_role("link", name="Dashboard").click()
    host.get_by_role("button", name=re.compile("Around the world")).click()
    card = host.locator("article", has_text="Around the world")
    expect(card).to_be_visible()
    host.screenshot(path=f"{OUT}/dashboard.png", full_page=True); audit(host, "dashboard")
    host.set_viewport_size({"width": 390, "height": 844}); audit(host, "dashboard phone"); host.screenshot(path=f"{OUT}/dashboard_phone.png"); host.set_viewport_size({"width": 1280, "height": 720})
    host.get_by_role("button", name="AI quiz generator").click(); expect(host.get_by_text("Not set up yet")).to_be_visible(); audit(host, "ai dialog")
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
            for t in ["Ant", "Cat", "Horse", "Elephant"]: pg.get_by_role("button", name=re.compile(f"^{t}")).click()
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
    host.get_by_placeholder("Quiz title").fill("Left in a hurry")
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
    host.get_by_role("button", name="End game").click(); host.get_by_role("button", name="End the game").click()

    # Hindi player screen
    hp = b.new_page(viewport={"width": 390, "height": 700}); watch(hp, "hindi")
    hp.goto(URL + "/join"); hp.get_by_role("button", name="English / हिंदी").click()
    expect(hp.get_by_placeholder("गेम पिन")).to_be_visible(); hp.screenshot(path=f"{OUT}/hindi.png")
    hp.get_by_placeholder("गेम पिन").fill("000000"); hp.get_by_role("button", name="शामिल हों").click()
    expect(hp.get_by_role("alert").filter(has_text="No game")).to_be_visible()
    b.close()

# the deliberate bad PIN logs a 404 in the browser console
errors = [e for e in errors if "404" not in e and "401" not in e]
print("AUDIT:", len(findings), "finding(s)"); print("\n".join(findings))
print("BROWSER FLOW PASSED" if not errors else "ERRORS:\n" + "\n".join(errors))
