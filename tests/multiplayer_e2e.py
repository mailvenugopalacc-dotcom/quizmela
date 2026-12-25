"""One host and five independent browsers play a real game, through a server restart.
    npm run build && python tests/multiplayer_e2e.py [shots_dir]
Starts its own server on port 3104. Needs playwright (and opencv-python to read the QR code)."""
import os, re, signal, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright, expect

OUT = sys.argv[1] if len(sys.argv) > 1 else "."
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
URL = "http://localhost:3104"
AXE = os.path.join(ROOT, "node_modules", "axe-core", "axe.min.js")

def start_server():
    log = open(f"{OUT}/mp_server.log", "a")
    proc = subprocess.Popen(["npm", "start"], cwd=ROOT, env={**os.environ, "PORT": "3104"}, stdout=log, stderr=log, start_new_session=True)
    for _ in range(100):
        try: urllib.request.urlopen(URL + "/join"); return proc
        except Exception: time.sleep(0.2)
    raise RuntimeError("server did not start")
def stop_server(proc):
    os.killpg(proc.pid, signal.SIGTERM); proc.wait(10)

errors, findings = [], []
def watch(page, who):
    page.on("pageerror", lambda e: errors.append(f"{who}: {e}"))
    page.on("console", lambda m: "Content Security Policy" in m.text and errors.append(f"{who} console: {m.text}"))
    return page
def audit(page, name):
    time.sleep(1.2); page.add_script_tag(path=AXE)
    res = page.evaluate("async () => (await axe.run(document, {runOnly: ['wcag2a','wcag2aa','wcag21aa']})).violations.map(v => v.id + ' ' + v.nodes[0].target.join(' '))")
    findings.extend(f"{name}: {r}" for r in res)
    if page.evaluate("document.documentElement.scrollWidth > innerWidth + 1"): findings.append(f"{name}: scrolls sideways")

server = start_server()
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        host = watch(b.new_page(viewport={"width": 1280, "height": 720}), "host")
        host.goto(URL + "/host"); host.get_by_role("button", name="Create an account").click()
        host.get_by_placeholder("Your name").fill("Asha")
        host.get_by_placeholder("Email").fill(f"mp{int(time.time())}@example.com")
        host.get_by_placeholder("Password (8+ characters)").fill("correct horse")
        host.get_by_role("button", name="Create account", exact=True).click()
        host.get_by_role("button", name=re.compile("Around the world")).click()
        host.locator("article", has_text="Around the world").get_by_role("button", name="Host").click()
        host.wait_for_url(re.compile("/game/.*/host"))
        expect(host.locator("p.pin")).to_have_text(re.compile(r"^\d{6}$")); pin = host.locator("p.pin").inner_text()

        qr = host.get_by_role("img", name="QR code to join this game"); expect(qr).to_be_visible(); time.sleep(0.8)
        qr.screenshot(path=f"{OUT}/qr.png")
        import cv2
        link = cv2.QRCodeDetector().detectAndDecode(cv2.imread(f"{OUT}/qr.png"))[0]
        assert link == f"{URL}/join?pin={pin}", f"QR says {link!r}"

        names = ["Ravi", "Meera", "Sam", "आशा", "Kiran"]
        ctx, players = [], []
        for i, name in enumerate(names):
            c = b.new_context(viewport={"width": 390, "height": 800}, has_touch=True)
            # one phone's clock is three hours fast, another's five minutes slow
            if i in (1, 2): c.add_init_script(f"const real = Date.now.bind(Date); Date.now = () => real() + {10_800_000 if i == 1 else -300_000};")
            pg = watch(c.new_page(), name); ctx.append(c); players.append(pg)
            pg.goto(link)
            pg.get_by_role("button", name="Join", exact=True).click()
            pg.get_by_placeholder("Nickname").fill(name); pg.get_by_role("button", name="Join", exact=True).click()
            expect(pg.get_by_text("You're in!")).to_be_visible()
        expect(host.get_by_text("5 players", exact=True)).to_be_visible()
        host.screenshot(path=f"{OUT}/mp_lobby.png"); audit(host, "lobby with QR")
        assert host.evaluate("document.documentElement.scrollHeight <= innerHeight + 2"), "lobby scrolls on a projector"
        host.get_by_role("button", name="Full screen").click(); host.wait_for_timeout(500)
        assert host.evaluate("!!document.fullscreenElement"), "full screen did not start"
        host.get_by_role("button", name="Leave full screen").click()

        def same_timer(label):
            read = lambda pg: int(re.search(r"\d+", pg.locator("[role=timer]").first.inner_text()).group())
            values = [read(pg) for pg in [host, *players]]
            assert max(values) - min(values) <= 1, f"{label}: timers differ {values}"
            return values

        host.get_by_role("button", name="Start", exact=True).click()
        for pg in players: expect(pg.get_by_text("Question 1 of 6")).to_be_visible(); expect(pg.locator("h1.text-2xl")).to_be_visible(timeout=15000)
        assert len({pg.locator("h1.text-2xl").inner_text() for pg in players}) == 1
        time.sleep(1); print("timers", same_timer("question 1"))
        audit(host, "question"); audit(players[0], "phone question")
        host.screenshot(path=f"{OUT}/mp_question.png")

        # a refresh keeps the seat
        players[2].reload(); expect(players[2].get_by_text("Sam")).to_be_visible(); expect(players[2].locator("h1.text-2xl")).to_be_visible()
        # closing the tab and coming back: the same seat is offered, not a new one
        players[4].close(); players[4] = watch(ctx[4].new_page(), "Kiran")
        players[4].goto(URL + "/join"); players[4].get_by_role("button", name="Rejoin as Kiran").click()
        expect(players[4].locator("h1.text-2xl")).to_be_visible(); expect(host.get_by_text("5 players", exact=True)).to_be_visible()

        # the server dies mid-question: everyone reconnects by themselves
        players[0].get_by_role("button", name="Mars", exact=True).click(); expect(players[0].get_by_text("Answer sent")).to_be_visible()
        stop_server(server)
        expect(players[1].get_by_text("Reconnecting…")).to_be_visible(timeout=10000)
        server = start_server()
        expect(players[1].get_by_text("Reconnecting…")).to_have_count(0, timeout=20000)
        expect(players[0].get_by_text("Answer sent")).to_be_visible()  # their answer survived
        expect(players[1].locator("h1.text-2xl")).to_be_visible()
        time.sleep(1.5); same_timer("after restart")

        # pause holds every timer still
        host.get_by_role("button", name="Pause").click(); expect(players[1].get_by_text("⏸ Paused")).to_be_visible()
        frozen = same_timer("paused"); time.sleep(2.2); assert same_timer("still paused") == frozen
        host.get_by_role("button", name="Resume").click(); expect(players[1].get_by_text("⏸ Paused")).to_have_count(0)

        for pg, choice in zip(players[1:], ["Mars", "Venus", "Mars", "Jupiter"]): pg.get_by_role("button", name=choice, exact=True).click()
        expect(players[0].get_by_text("Correct!")).to_be_visible(); expect(players[2].get_by_text("Not this time")).to_be_visible()
        expect(players[2].get_by_text("+0 points")).to_be_visible()
        host.get_by_role("button", name="Next").dblclick()  # a double click shows the leaderboard, no further
        time.sleep(1.5); expect(host.get_by_role("heading", name="Leaderboard")).to_be_visible()
        host.screenshot(path=f"{OUT}/mp_board.png"); audit(host, "leaderboard")

        # the host drops and returns; the game carries on
        url = host.url; host.goto("about:blank")
        expect(players[0].get_by_text("The host lost connection. Hang on…")).to_be_visible()
        host.goto(url); expect(host.get_by_role("heading", name="Leaderboard")).to_be_visible()
        expect(players[0].get_by_text("The host lost connection. Hang on…")).to_have_count(0)

        host.get_by_role("button", name="Next").click()
        expect(players[0].get_by_text("Question 2 of 6")).to_be_visible(timeout=15000)
        expect(host.get_by_role("button", name="End question")).to_be_visible(timeout=15000)  # a click on the get-ready screen is ignored if the question opens under it
        host.get_by_role("button", name="Skip question").click()
        expect(players[0].get_by_text("Question 3 of 6")).to_be_visible(timeout=15000)
        expect(host.get_by_role("button", name="End question")).to_be_visible(timeout=15000)
        host.get_by_role("button", name="End question").click()
        expect(players[0].get_by_text("No answer")).to_be_visible()
        host.get_by_role("button", name="End game").click(); host.get_by_role("button", name="End the game").click()
        expect(host.get_by_role("heading", name="Game over!")).to_be_visible()
        for pg in players: expect(pg.get_by_role("heading", name="Game over!")).to_be_visible()
        time.sleep(2.8); host.screenshot(path=f"{OUT}/mp_podium.png"); audit(host, "podium")

        # final results: every phone agrees with the report
        scores = {n: int(re.search(r"· ([\d,]+) points", pg.locator("body").inner_text()).group(1).replace(",", "")) for n, pg in zip(names, players)}
        game_id = url.split("/game/")[1].split("/")[0]
        report = host.evaluate("async (id) => (await fetch(`/api/games/${id}/report`)).json()", game_id)
        assert {r["nickname"]: r["score"] for r in report["players"]} == scores, (scores, report["players"])
        print("scores", scores)
        b.close()
finally:
    stop_server(server)
print("AUDIT:", len(findings), "finding(s)"); print("\n".join(findings))
print("MULTIPLAYER PASSED" if not errors else "ERRORS:\n" + "\n".join(errors))
