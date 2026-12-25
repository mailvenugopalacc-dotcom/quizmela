"""Phase 5 acceptance in real browsers: accounts and XP, a team battle, and a tournament from sign-up to champion.
    npm run db:push && npm run build && python tests/phase5_e2e.py [shots_dir]
Starts its own server on port 3105. Needs playwright."""
import json, os, re, signal, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright, expect

OUT = sys.argv[1] if len(sys.argv) > 1 else "."
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
URL = "http://localhost:3105"
AXE = os.path.join(ROOT, "node_modules", "axe-core", "axe.min.js")
RUN = str(int(time.time()))

def start_server():
    log = open(f"{OUT}/p5_server.log", "w")
    proc = subprocess.Popen(["npm", "start"], cwd=ROOT, env={**os.environ, "PORT": "3105"}, stdout=log, stderr=log, start_new_session=True)
    for _ in range(150):
        try: urllib.request.urlopen(URL + "/join"); return proc
        except Exception: time.sleep(0.2)
    raise RuntimeError("server did not start")

errors, findings = [], []
def watch(page, who):
    page.set_default_timeout(20000)
    page.on("pageerror", lambda e: errors.append(f"{who}: {e}"))
    page.on("console", lambda m: "Content Security Policy" in m.text and errors.append(f"{who} console: {m.text}"))
    return page
def audit(page, name, shot=True):
    time.sleep(1.3)
    if shot: page.screenshot(path=f"{OUT}/p5_{name}.png", full_page=True)
    page.add_script_tag(path=AXE)
    res = page.evaluate("async () => (await axe.run(document, {runOnly: ['wcag2a','wcag2aa','wcag21aa']})).violations.map(v => v.id + ' ' + v.nodes[0].target.join(' '))")
    findings.extend(f"{name}: {r}" for r in res)
    if page.evaluate("document.documentElement.scrollWidth > innerWidth + 1"): findings.append(f"{name}: scrolls sideways")
def step(text): print("-", text, flush=True)

server = start_server()
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        def context(mobile=True, scheme=None):
            return b.new_context(viewport={"width": 390, "height": 800} if mobile else {"width": 1366, "height": 800})
        def account(ctx, name):
            email = f"{name}{RUN}@example.com"
            r = ctx.request.post(URL + "/api/auth/register", data={"email": email, "password": "correct horse", "name": name})
            assert r.ok, r.text()

        hc = context(False); account(hc, "Host")
        host = watch(hc.new_page(), "host")
        q = lambda i: {"type": "multiple", "text": f"Question number {i}: pick the right one", "imageUrl": "", "videoUrl": "", "timeLimit": 30, "points": 1000, "explanation": "", "difficulty": "medium",
                       "options": [{"text": t, "correct": t == "Right"} for t in ["Right", "Wrong", "Nope", "No"]]}
        r = hc.request.post(URL + "/api/quizzes", data={"title": f"Acceptance {RUN}", "description": "", "category": "Science", "tags": [], "status": "published", "theme": "dark", "settings": {}, "questions": [q(i) for i in range(1, 6)]})
        assert r.ok, r.text(); quiz = r.json()["id"]

        people, phones = {}, {}
        for name, signed in [("Asha", True), ("Ravi", True), ("Meera", False), ("Sam", False)]:
            people[name] = context()
            if signed: account(people[name], name)
            phones[name] = watch(people[name].new_page(), name)

        def join(name, url, nickname=None):
            pg = phones[name]; pg.goto(url)
            try: pg.get_by_role("button", name="Join", exact=True).click(timeout=8000)
            except Exception:
                pg.screenshot(path=f"{OUT}/stuck.png"); raise
            box = pg.get_by_placeholder("Nickname")
            box.fill(nickname or name); pg.get_by_role("button", name="Join", exact=True).click()
            expect(pg.get_by_text("You're in!")).to_be_visible()

        def play_through(names, wrong_from, questions=5, on_question=None, on_reveal=None):
            """wrong_from[name] = the first question (1-based) that player gets wrong."""
            host.get_by_role("button", name="Start", exact=True).click()
            for i in range(1, questions + 1):
                for n in names: expect(phones[n].get_by_text(f"Question {i} of {questions}")).to_be_visible()
                for n in names: expect(phones[n].get_by_role("button", name=re.compile("Right"))).to_be_enabled()
                if on_question: on_question(i)
                for n in names: phones[n].get_by_role("button", name=re.compile("Wrong" if i >= wrong_from.get(n, 99) else "Right")).click()
                for n in names: expect(phones[n].get_by_text("Correct answer:")).to_be_visible()
                if on_reveal: on_reveal(i)
                nxt = host.get_by_role("button", name="Next")
                nxt.click()
                if i < questions:
                    expect(host.get_by_role("heading", name="Leaderboard")).to_be_visible()
                    nxt.click()

        def host_game(options=None):
            host.goto(URL + "/host")
            card = host.locator("article", has_text=f"Acceptance {RUN}")
            if options:
                card.get_by_role("button", name=re.compile("Game options")).click()
                options(host.locator("dialog[open]"))
            else:
                card.get_by_role("button", name="Host").click()
            host.wait_for_url(re.compile("/game/.*/host"))
            expect(host.locator("p.pin")).to_have_text(re.compile(r"^\d{6}$"))
            return host.locator("p.pin").inner_text()

        # ---------------- 1. classic game: points, streaks, XP, achievements
        step("classic game with two accounts and two guests")
        pin = host_game()
        for n in people: join(n, f"{URL}/join?pin={pin}")
        audit(phones["Meera"], "guest_lobby", False)
        def streak(i):
            if i == 4: expect(phones["Asha"].get_by_text("Streak: 3")).to_be_attached()
        play_through(list(people), {"Ravi": 3, "Meera": 2, "Sam": 1}, on_question=streak)
        asha = phones["Asha"]
        expect(asha.get_by_text(re.compile(r"\+\d+ XP")).first).to_be_visible()
        for badge in ["First Victory", "Perfect Score", "Warmed Up"]: expect(asha.get_by_text(f"Achievement unlocked: {badge}")).to_be_visible()
        expect(phones["Meera"].get_by_text("Achievement unlocked")).to_have_count(0)
        time.sleep(3); audit(asha, "reward")
        asha.goto(URL + "/profile")
        expect(asha.get_by_text(re.compile(r"Level \d · \d+ XP"))).to_be_visible(); expect(asha.get_by_text("Place 1 of 4")).to_be_visible()
        audit(asha, "profile")
        asha.get_by_label("List me on the public leaderboards").check()
        asha.get_by_role("button", name=re.compile("^Silver")).is_disabled()

        # ---------------- 2. team battle
        step("team battle: setup, assignment, team scores, podium")
        def teams(d):
            d.get_by_label("Team battle").check(); d.get_by_label("Name of team 1").fill("Lions"); d.get_by_label("Name of team 2").fill("Hawks")
            audit(host, "game_options")
            d.get_by_role("button", name="Start game").click()
        pin = host_game(teams)
        for n in people: join(n, f"{URL}/join?pin={pin}")
        expect(host.get_by_role("region", name="Lions")).to_be_visible()
        host.get_by_role("button", name="Make Meera captain").or_(host.get_by_role("button", name="Make Ravi captain")).first.click()
        audit(host, "team_lobby")
        def team_shot(i):
            if i == 2: audit(host, "team_reveal", False); audit(phones["Ravi"], "team_phone")
        play_through(list(people), {"Ravi": 4, "Meera": 3, "Sam": 2}, on_reveal=team_shot)
        expect(host.get_by_role("list", name="Podium")).to_contain_text("Lions"); expect(host.get_by_role("list", name="Podium")).to_contain_text("Hawks")
        time.sleep(3); audit(host, "team_podium")

        # ---------------- 3. tournament
        step("tournament: create, register, bracket")
        host.goto(URL + "/host/tournaments")
        host.get_by_label("Name", exact=True).fill(f"Winter Cup {RUN}")
        host.locator('select[name=quizId]').select_option(quiz)
        audit(host, "tournament_form")
        host.get_by_role("button", name="Create tournament").click()
        host.wait_for_url(re.compile(r"/host/tournaments/[0-9a-f-]{36}$")); manage = host.url
        code_url = host.get_by_role("link", name="Public page").get_attribute("href")
        for n in people:
            pg = phones[n]; pg.goto(URL + code_url)
            pg.get_by_label("Your name").fill(n); pg.get_by_role("button", name="Register").click()
            expect(pg.get_by_role("region", name="Your place")).to_be_visible()
        audit(phones["Sam"], "signup")
        expect(host.get_by_role("heading", name="Competitors (4/8)")).to_be_visible()
        host.get_by_role("button", name="Close sign-up and start").click()
        expect(host.get_by_role("button", name=re.compile("Semifinals, match 1"))).to_be_visible()
        audit(host, "bracket_start")

        def run_match(label, wrong_from):
            host.goto(manage)
            host.get_by_role("button", name=re.compile(label)).click()
            host.get_by_role("button", name="Open match").click()
            host.wait_for_url(re.compile("/game/.*/host"))
            # whoever has a button to join is in this match
            found = []
            for _ in range(40):
                found = [n for n in people if phones[n].get_by_role("link", name="Join your match now").count()]
                if len(found) == 2: break
                time.sleep(0.5)
            assert len(found) == 2, f"expected two competitors, got {found}"
            for n in found:
                pg = phones[n]; pg.get_by_role("link", name="Join your match now").click()
                pg.get_by_role("button", name="Join", exact=True).click()
                pg.get_by_role("button", name="Join", exact=True).click()
                expect(pg.get_by_text("You're in!")).to_be_visible()
            play_through(found, {n: wrong_from[n] for n in found if n in wrong_from})
            expect(host.get_by_role("link", name="Back to tournaments")).to_be_visible()
            for n in found: phones[n].goto(URL + code_url)
            return found

        order = {"Ravi": 4, "Meera": 3, "Sam": 2}   # Asha beats everyone, then Ravi, then Meera
        step("semifinals"); run_match("Semifinals, match 1", order); run_match("Semifinals, match 2", order)
        host.goto(manage); expect(host.get_by_role("button", name=re.compile("^Final (Ready|Finished)"))).to_be_visible()
        audit(host, "bracket_final_ready")
        step("final"); finalists = run_match("^Final (Ready|Finished)", order)
        host.goto(manage)
        expect(host.get_by_role("heading", name="Winner")).to_be_visible()
        audit(host, "bracket_champion")
        host.get_by_role("button", name="Publish rankings").click()
        host.locator("dialog[open]").get_by_role("button", name="Publish").click()
        expect(host.get_by_text(re.compile("Single elimination · published"))).to_be_visible()

        champion = phones["Asha"]; champion.goto(URL + code_url)
        expect(champion.get_by_role("heading", name="Winner")).to_be_visible(); audit(champion, "public_champion")
        champion.goto(URL + "/profile")
        expect(champion.get_by_text("🏆 champion")).to_be_visible(); expect(champion.get_by_text("Tournament Winner")).to_be_visible()
        champion.get_by_role("button", name=re.compile("^Champion")).click()
        expect(champion.get_by_role("button", name=re.compile("^Champion"))).to_have_attribute("aria-pressed", "true")
        audit(champion, "profile_champion")

        step("leaderboards")
        champion.goto(URL + "/leaderboards")
        expect(champion.get_by_text("Asha (you)").first).to_be_visible(); audit(champion, "leaderboard_global")
        champion.get_by_role("button", name="Tournament", exact=True).click()
        champion.get_by_label("Tournament", exact=True).select_option(label=f"Winter Cup {RUN}")
        expect(champion.get_by_role("table")).to_contain_text("Meera"); audit(champion, "leaderboard_tournament")

    print("AUDIT:", len(findings), "finding(s)"); [print("  ", f) for f in findings]
    assert not errors, errors
    print("PHASE 5 PASSED" if not findings else "PHASE 5 PASSED WITH AUDIT FINDINGS")
finally:
    os.killpg(server.pid, signal.SIGTERM); server.wait(10)
