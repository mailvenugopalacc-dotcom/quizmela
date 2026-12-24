"""Browser check of the whole flow. Needs a running server:  python tests/e2e.py http://localhost:3000 [shots_dir]
(pip install playwright && playwright install chromium)"""
import re, sys, time, json
from playwright.sync_api import sync_playwright, expect

URL = sys.argv[1]; OUT = sys.argv[2] if len(sys.argv) > 2 else "."
errors = []
def watch(page, who):
    page.on("pageerror", lambda e: errors.append(f"{who}: {e}"))
    page.on("console", lambda m: m.type == "error" and errors.append(f"{who}: {m.text}"))

with sync_playwright() as p:
    b = p.chromium.launch()
    host = b.new_page(viewport={"width": 1280, "height": 720}); watch(host, "host")
    host.on("dialog", lambda d: d.accept())
    host.goto(URL + "/host")
    host.get_by_role("button", name="Create an account").click()
    host.get_by_placeholder("Your name").fill("Asha")
    host.get_by_placeholder("Email").fill(f"e2e{int(time.time())}@example.com")
    host.get_by_placeholder("Password (8+ characters)").fill("correct horse")
    host.get_by_role("button", name="Create account", exact=True).click()

    # create a quiz by hand in the editor, with an image and a bank round trip
    host.get_by_role("link", name="New quiz").click()
    host.get_by_placeholder("Quiz title").fill("Editor made quiz")
    host.get_by_placeholder("Question", exact=True).fill("2 + 2 = ?")
    for i, v in enumerate(["4", "3", "5", "22"], 1): host.get_by_placeholder(f"Answer {i}").fill(v)
    host.locator("input[type=file]").set_input_files(files=[{"name": "a.png", "mimeType": "image/png", "buffer": __import__("base64").b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==")}])
    expect(host.get_by_role("button", name="Remove image")).to_be_visible()
    host.get_by_role("button", name="Save to bank").click(); expect(host.get_by_text("Saved to question bank")).to_be_visible()
    host.get_by_role("button", name="Add from bank").click()
    host.get_by_role("dialog").get_by_role("button", name=re.compile("2 \\+ 2")).click()
    host.get_by_role("button", name="Preview quiz").click()
    host.get_by_role("dialog").get_by_role("button", name="4", exact=True).click()
    expect(host.get_by_role("dialog").get_by_text("Correct!")).to_be_visible()
    host.get_by_role("button", name="Close").click()
    host.get_by_role("button", name="Publish").click(); expect(host.get_by_text("Published", exact=True)).to_be_visible()
    expect(host.get_by_placeholder("Quiz title")).to_have_value("Editor made quiz"); time.sleep(0.5)
    host.screenshot(path=f"{OUT}/editor.png")

    host.get_by_role("link", name="Dashboard").click()
    host.get_by_role("button", name=re.compile("Around the world")).click()
    card = host.locator("article", has_text="Around the world")
    expect(card).to_be_visible()
    host.screenshot(path=f"{OUT}/dashboard.png")
    card.get_by_role("button", name="Host").click()
    host.wait_for_url(re.compile("/game/.*/host"))
    pin_el = host.locator("p.tabular-nums").first
    expect(pin_el).to_have_text(re.compile(r"^\d{6}$")); pin = pin_el.inner_text()

    players = []
    for name in ["Ravi", "Meera", "Sam"]:
        ctx = b.new_context(viewport={"width": 390, "height": 800}, has_touch=True)
        pg = ctx.new_page(); watch(pg, name); players.append(pg)
        pg.goto(URL + "/join")
        pg.get_by_placeholder("Game PIN").fill(pin); pg.get_by_role("button", name="Join", exact=True).click()
        pg.get_by_placeholder("Nickname").fill(name); pg.get_by_role("button", name="Join", exact=True).click()
        expect(pg.get_by_text("You're in!")).to_be_visible()
    expect(host.get_by_text("3 players")).to_be_visible()
    host.screenshot(path=f"{OUT}/lobby.png")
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
            host.screenshot(path=f"{OUT}/question.png"); players[0].screenshot(path=f"{OUT}/phone_question.png")
            players[2].reload()  # refresh keeps the player's seat
            expect(players[2].get_by_text("Sam")).to_be_visible()
        for pg in players: answer(pg, i)
        if i < 5: expect(players[0].get_by_text("Correct!")).to_be_visible()
        else: expect(players[0].get_by_text("Thanks for voting")).to_be_visible()
        if i == 0: host.screenshot(path=f"{OUT}/reveal.png"); players[0].screenshot(path=f"{OUT}/phone_reveal.png")
        host.get_by_role("button", name="Next").click()
        if i < 5:
            expect(host.get_by_role("heading", name="Leaderboard")).to_be_visible()
            host.get_by_role("button", name="Next").click()

    expect(host.get_by_role("heading", name="Game over!")).to_be_visible()
    time.sleep(2.8); host.screenshot(path=f"{OUT}/podium.png"); players[0].screenshot(path=f"{OUT}/phone_final.png")
    host.get_by_role("link", name="View report").click()
    expect(host.get_by_text("Participants")).to_be_visible()
    host.screenshot(path=f"{OUT}/report.png", full_page=True)
    with host.expect_download() as d: host.get_by_role("link", name="Export CSV").click()
    assert "Meera" in open(d.value.path(), encoding="utf-8-sig").read()

    # Hindi player screen
    hp = b.new_page(viewport={"width": 390, "height": 700}); watch(hp, "hindi")
    hp.goto(URL + "/join"); hp.get_by_role("button", name="English / हिंदी").click()
    expect(hp.get_by_placeholder("गेम पिन")).to_be_visible(); hp.screenshot(path=f"{OUT}/hindi.png")
    hp.get_by_placeholder("गेम पिन").fill("000000"); hp.get_by_role("button", name="शामिल हों").click()
    expect(hp.get_by_role("alert").filter(has_text="No game")).to_be_visible()
    b.close()

# the deliberate bad PIN logs a 404 in the browser console
errors = [e for e in errors if "404" not in e and "401" not in e]
print("BROWSER FLOW PASSED" if not errors else "ERRORS:\n" + "\n".join(errors))
