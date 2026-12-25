"""Phase 7 acceptance in real browsers: recorded games in, analytics, classes, comparisons, reports and exports out.
    npm run db:push && npm run build && python tests/phase7_e2e.py [shots_dir]
Starts its own server (port 3108) against a stand-in model, so no real AI is called. Needs playwright."""
import json, os, re, signal, subprocess, sys, time, urllib.request, zipfile
from playwright.sync_api import sync_playwright, expect

OUT = sys.argv[1] if len(sys.argv) > 1 else "."
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
URL = "http://localhost:3108"
AXE = os.path.join(ROOT, "node_modules", "axe-core", "axe.min.js")
RUN = str(int(time.time()))
EMAIL = f"stats{RUN}@example.com"

procs = []
def run_proc(args, env, log):
    p = subprocess.Popen(args, cwd=ROOT, env={**os.environ, **env}, stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
    procs.append(p); return p
def stop(p):
    if p.poll() is None: os.killpg(p.pid, signal.SIGTERM); p.wait(timeout=20)

errors, findings = [], []
def watch(page, who):
    page.set_default_timeout(20000)
    page.on("pageerror", lambda e: errors.append(f"{who}: {e}"))
    page.on("console", lambda m: m.type == "error" and errors.append(f"{who} console: {m.text}"))
    page.on("response", lambda r: r.status >= 500 and errors.append(f"{who}: {r.status} {r.url}"))
    return page
def audit(page, name):
    time.sleep(1.2)
    page.screenshot(path=f"{OUT}/p7_{name}.png", full_page=True)
    page.add_script_tag(path=AXE)
    res = page.evaluate("async () => (await axe.run(document, {runOnly: ['wcag2a','wcag2aa','wcag21aa']})).violations.map(v => v.id + ' ' + v.nodes[0].target.join(' '))")
    findings.extend(f"{name}: {r}" for r in res)
    if page.evaluate("document.documentElement.scrollWidth > innerWidth + 1"): findings.append(f"{name}: scrolls sideways")
def step(text): print("-", text, flush=True)

try:
    stub_log = f"{OUT}/p7_stub.log"
    run_proc(["npx", "tsx", "tests/stubserver.ts"], {}, open(stub_log, "w"))
    for _ in range(100):
        m = re.search(r"http://127\.0\.0\.1:\d+", open(stub_log).read())
        if m: break
        time.sleep(0.2)
    run_proc(["npm", "start"], {"PORT": "3108", "INTRO_MS": "50", "AI_PROVIDER": "anthropic", "ANTHROPIC_API_KEY": "stub-key", "ANTHROPIC_BASE_URL": m.group(0)}, open(f"{OUT}/p7_server.log", "w"))
    for _ in range(150):
        try: urllib.request.urlopen(URL + "/join"); break
        except Exception: time.sleep(0.2)
    step("playing three real games with twelve players")
    subprocess.run(["npx", "tsx", "tests/seed7.ts", URL, EMAIL], cwd=ROOT, check=True, timeout=200)

    with sync_playwright() as p:
        b = p.chromium.launch()
        hc = b.new_context(viewport={"width": 1366, "height": 850}, accept_downloads=True)
        r = hc.request.post(URL + "/api/auth/login", data={"email": EMAIL, "password": "correct horse"}); assert r.ok, r.text()
        host = watch(hc.new_page(), "host")
        tab = lambda name: host.get_by_role("group", name="Views").get_by_role("button", name=name, exact=True).click()

        step("overview and filters")
        host.goto(URL + "/host")
        host.get_by_role("link", name="Analytics").click()
        tile = lambda label: host.locator("dl > div", has=host.locator("dt", has_text=re.compile(f"^{label}$"))).locator("dd")
        expect(tile("Games hosted")).to_have_text("3")
        expect(tile("Participants")).to_have_text("36")
        expect(tile("Quizzes created")).to_have_text("1")
        audit(host, "overview")
        host.get_by_label("Difficulty").select_option("easy")
        expect(tile("Participants")).to_have_text("36")
        host.get_by_label("From").fill("2030-01-01")
        expect(host.get_by_text("No finished games match these filters")).to_be_visible()
        host.get_by_role("button", name="Clear filters").click()

        step("one quiz")
        host.get_by_role("button", name="Open").click()
        expect(tile("Times played")).to_have_text("3")
        expect(host.get_by_text("Accuracy by question", exact=True)).to_be_visible()
        audit(host, "quiz")
        host.get_by_role("button", name="Clear filters").click()

        step("questions, participants")
        tab("Questions")
        expect(host.get_by_role("heading", name="Possibly ambiguous")).to_be_visible()
        host.get_by_role("region", name="Every question, hardest first").locator("summary").first.click()
        audit(host, "questions")
        tab("Participants")
        host.get_by_role("button", name="View Asha").click()
        expect(host.get_by_role("heading", name="Asha")).to_be_visible()
        audit(host, "participant")

        step("a class")
        tab("Classes")
        host.get_by_label("New class name").fill("Class 7B"); host.get_by_role("button", name="Create class").click()
        expect(host.get_by_role("heading", name="Class 7B")).to_be_visible()
        host.get_by_label("Nicknames they play with").fill("Asha, Ben, Chitra, Zoya"); host.get_by_role("button", name="Add", exact=True).click()
        expect(tile("Students")).to_have_text("4")
        expect(tile("Took part")).to_have_text("75%")
        host.get_by_role("combobox", name=re.compile("^Quiz")).last.select_option(label="Plants and water")
        host.get_by_role("button", name="Assign", exact=True).click()
        expect(host.get_by_role("cell", name="3 of 4")).to_be_visible()
        audit(host, "class")

        step("topics and a revision quiz")
        tab("Topics")
        expect(host.get_by_role("cell", name="Science > Water").first).to_be_visible()
        audit(host, "topics")

        step("compare sessions")
        tab("Compare")
        for i in (1, 2, 3):
            if i == 3: host.get_by_role("button", name="Add another").click()
            host.get_by_label(f"Choice {i}").select_option(index=i)
        expect(host.get_by_role("region", name="Comparison").locator("thead th")).to_have_count(4)
        audit(host, "compare")

        step("assistant (stand-in model)")
        tab("Ask")
        host.get_by_role("button", name="Which questions were hardest?").click()
        expect(host.get_by_text(re.compile(r"About [\d,]+ tokens"))).to_be_visible()
        host.get_by_role("button", name="Ask", exact=True).last.click()
        expect(host.get_by_text("3 games ·")).to_be_visible()
        audit(host, "ask")

        step("reports and downloads")
        tab("Reports")
        host.get_by_label("Report type").select_option("monthly")
        for label, ext in [("Excel", "xlsx"), ("CSV", "csv")]:
            with host.expect_download() as d: host.get_by_role("link", name=label).click()
            path = f"{OUT}/p7_monthly.{ext}"; d.value.save_as(path)
            if ext == "xlsx": assert "xl/workbook.xml" in zipfile.ZipFile(path).namelist()
            else: assert "पौधे" in open(path, encoding="utf-8-sig").read()
        host.get_by_role("link", name="View and save as PDF").click()
        expect(host.get_by_role("heading", name="Monthly performance report")).to_be_visible()
        expect(host.get_by_role("heading", name="Key observations")).to_be_visible()
        audit(host, "report")
        host.pdf(path=f"{OUT}/p7_report.pdf", format="A4", margin={"top": "12mm", "bottom": "12mm", "left": "10mm", "right": "10mm"})

        step("phone width")
        host.set_viewport_size({"width": 390, "height": 800})
        audit(host, "report_phone")
        host.goto(URL + "/host/analytics")
        expect(tile("Games hosted")).to_have_text("3")
        audit(host, "overview_phone")
        for name in ["Questions", "Topics", "Reports"]:
            tab(name); audit(host, name.lower() + "_phone")
        host.set_viewport_size({"width": 1366, "height": 850})
        host.goto(URL + "/host/analytics")
        tab("Topics")
        host.get_by_role("button", name="Make a revision quiz").click()
        host.wait_for_url(re.compile(r"/host/quiz/"))

        step("live panel during a game")
        quizzes = hc.request.get(URL + "/api/quizzes").json()
        quiz = next(q for q in (quizzes if isinstance(quizzes, list) else quizzes["quizzes"]) if q["title"] == "Plants and water")
        gid = hc.request.post(URL + "/api/games", data={"quizId": quiz["id"]}).json()["gameId"]
        host.goto(f"{URL}/game/{gid}/host")
        pin = host.locator(".pin").first.inner_text().replace(" ", "")
        ph = watch(b.new_context(viewport={"width": 390, "height": 800}).new_page(), "player")
        ph.goto(f"{URL}/join?pin={pin}")
        ph.get_by_role("button", name="Join", exact=True).click()
        ph.get_by_placeholder("Nickname").fill("Asha"); ph.get_by_role("button", name="Join", exact=True).click()
        host.get_by_role("button", name="Start").click()
        host.get_by_role("button", name="Live statistics").click()
        panel = host.get_by_role("region", name="Live statistics")
        expect(panel).to_contain_text("1 of 1")
        expect(panel).to_contain_text("after the first question closes")
        host.get_by_role("button", name="End question").click()  # waits out the short intro
        expect(panel).to_contain_text("Answers to question 1")
        audit(host, "live")

        step("a player's own page")
        pc = b.new_context(viewport={"width": 390, "height": 800})
        assert pc.request.post(URL + "/api/auth/register", data={"email": f"kid{RUN}@example.com", "password": "correct horse", "name": "Kid"}).ok
        kid = watch(pc.new_page(), "kid")
        kid.goto(URL + "/profile")
        expect(kid.get_by_role("heading", name="Your learning")).to_be_visible()
        audit(kid, "profile")
        r = pc.request.get(URL + "/api/analytics/overview").json()
        assert r["overview"]["games"] == 0, "a player must not see the host's games"
        b.close()
    print("ERRORS:", errors if errors else "none")
    print("AUDIT:", len(findings), "finding(s)"); [print("  ", f) for f in findings]
    assert not errors and not findings
    print("PHASE 7 E2E PASSED")
finally:
    for pr in procs: stop(pr)
