"""Phase 6 acceptance in real browsers: documents in, reviewed questions out, then a live game with them.
    npm run db:push && npm run build && python tests/phase6_e2e.py [shots_dir]
Starts its own server (port 3106) against a stand-in model (tests/aistub.ts), so no real AI is called. Needs playwright."""
import json, os, re, signal, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright, expect

OUT = sys.argv[1] if len(sys.argv) > 1 else "."
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
FIX = os.path.join(ROOT, "tests", "fixtures")
URL = "http://localhost:3106"
AXE = os.path.join(ROOT, "node_modules", "axe-core", "axe.min.js")
RUN = str(int(time.time()))

procs = []
def run_proc(args, env, log):
    p = subprocess.Popen(args, cwd=ROOT, env={**os.environ, **env}, stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
    procs.append(p); return p
def start_server(env):
    proc = run_proc(["npm", "start"], {"PORT": "3106", **env}, open(f"{OUT}/p6_server.log", "a"))
    for _ in range(150):
        try: urllib.request.urlopen(URL + "/join"); return proc
        except Exception: time.sleep(0.2)
    raise RuntimeError("server did not start")
def stop(p):
    if p.poll() is None: os.killpg(p.pid, signal.SIGTERM); p.wait(timeout=20)

stub_log = f"{OUT}/p6_stub.log"
run_proc(["npx", "tsx", "tests/stubserver.ts"], {}, open(stub_log, "w"))
for _ in range(100):
    m = re.search(r"http://127\.0\.0\.1:\d+", open(stub_log).read())
    if m: break
    time.sleep(0.2)
AI = {"AI_PROVIDER": "anthropic", "ANTHROPIC_API_KEY": "stub-key", "ANTHROPIC_BASE_URL": m.group(0), "AI_RETRY_MS": "20", "AI_PRICE_INPUT": "3", "AI_PRICE_OUTPUT": "15"}

errors, findings = [], []
def watch(page, who):
    page.set_default_timeout(20000)
    page.on("pageerror", lambda e: errors.append(f"{who}: {e}"))
    page.on("console", lambda m: "Content Security Policy" in m.text and errors.append(f"{who} console: {m.text}"))
    return page
def audit(page, name):
    time.sleep(1.3)
    page.screenshot(path=f"{OUT}/p6_{name}.png", full_page=True)
    page.add_script_tag(path=AXE)
    res = page.evaluate("async () => (await axe.run(document, {runOnly: ['wcag2a','wcag2aa','wcag21aa']})).violations.map(v => v.id + ' ' + v.nodes[0].target.join(' '))")
    findings.extend(f"{name}: {r}" for r in res)
    if page.evaluate("document.documentElement.scrollWidth > innerWidth + 1"): findings.append(f"{name}: scrolls sideways")
def step(text): print("-", text, flush=True)

try:
    server = start_server(AI)
    with sync_playwright() as p:
        b = p.chromium.launch()
        hc = b.new_context(viewport={"width": 1366, "height": 800})
        r = hc.request.post(URL + "/api/auth/register", data={"email": f"gen{RUN}@example.com", "password": "correct horse", "name": "Teacher"})
        assert r.ok, r.text()
        host = watch(hc.new_page(), "host")

        step("material: files, pasted text, a bad file, removal, preview")
        host.goto(URL + "/host")
        host.get_by_role("link", name="AI generator").click()
        expect(host.get_by_role("heading", name="AI quiz generator")).to_be_visible()
        audit(host, "start")
        host.get_by_label("Files to upload").set_input_files([f"{FIX}/water.pdf", f"{FIX}/solar.docx", f"{FIX}/cells.pptx", f"{FIX}/broken.pdf"])
        material = host.get_by_role("region", name="Your material")
        for name in ["water.pdf", "solar.docx", "cells.pptx"]:
            expect(material.locator("li", has_text=name).get_by_role("status")).to_contain_text("characters", timeout=60000)
        broken = material.locator("li", has_text="broken.pdf")
        expect(broken.get_by_role("status")).to_have_text("Failed")
        broken.get_by_role("button", name="Remove broken.pdf").click(); expect(broken).to_have_count(0)
        host.get_by_role("button", name="Paste text").click()
        host.get_by_label("Text", exact=True).fill("The mitochondria release energy from food in the cell. Ribosomes build the proteins that a cell needs. The nucleus holds the genetic instructions of the cell.")
        host.get_by_role("button", name="Add text").click()
        expect(material.locator("li")).to_have_count(4)
        material.locator("li", has_text="water.pdf").get_by_text("Preview what was read").click()
        expect(material.get_by_text("p. 1 ·").first).to_be_visible()
        audit(host, "material")
        host.get_by_role("button", name="Website").click()
        host.get_by_label("Public web page").fill("http://localhost:3106/join")
        host.get_by_role("button", name="Read page").click()
        expect(material.locator("li", has_text="localhost").get_by_role("status")).to_have_text("Failed")
        audit(host, "blocked_url")

        step("options, estimate, outline, generation")
        host.get_by_role("button", name="Continue").click()
        expect(host.get_by_role("button", name="Generate questions")).to_be_visible()
        host.get_by_role("button", name="10", exact=True).click()
        for label in ["Fill in the blank", "Matching", "True / False"]:
            box = host.get_by_label(label, exact=True)
            if not box.is_checked(): box.check()
        audit(host, "options")
        host.get_by_role("button", name="Analyse the material").click()
        dialog = host.locator("dialog[open]")
        expect(dialog).to_contain_text("tokens"); expect(dialog).to_contain_text("$"); audit(host, "estimate")
        dialog.get_by_role("button", name="Go ahead").click()
        expect(host.get_by_role("button", name="Analyse again")).to_be_visible(timeout=60000)
        host.get_by_text(re.compile("^Choose chapters")).click()
        audit(host, "outline")
        host.get_by_role("button", name="Generate questions").click()
        host.locator("dialog[open]").get_by_role("button", name="Go ahead").click()
        cards = host.get_by_role("listitem", name=re.compile(r"^Question \d+$"))
        expect(cards).to_have_count(10, timeout=60000)
        expect(cards.first).to_contain_text("Source: ")
        audit(host, "review")

        step("review: approve, reject, edit, regenerate, distractors, add, delete, translate, refine, restore")
        host.reload(); expect(cards).to_have_count(10)
        first = cards.nth(0)
        first.get_by_role("button", name="Edit").click()
        dialog = host.locator("dialog[open]")
        dialog.get_by_role("textbox", name="Question", exact=True).fill("Edited by the teacher: what releases energy?")
        audit(host, "edit_dialog")
        dialog.get_by_role("button", name="Save question").click()
        expect(first).to_contain_text("Edited by the teacher")
        first.get_by_role("button", name="Approve").click(); expect(first.get_by_text("Approved").first).to_be_visible()
        cards.nth(1).get_by_role("button", name="Reject").click(); expect(cards.nth(1)).to_contain_text("Rejected")
        before = cards.nth(2).locator("p").first.inner_text()
        cards.nth(2).get_by_role("button", name="Regenerate").click()
        expect(cards.nth(2).locator("p").first).not_to_have_text(before, timeout=30000)
        multi = cards.filter(has=host.get_by_role("button", name="New wrong answers")).last
        multi.get_by_role("button", name="New wrong answers").click()
        expect(multi).to_contain_text("Fresh wrong one", timeout=30000)
        host.get_by_role("button", name="Add by hand").click()
        dialog = host.locator("dialog[open]")
        dialog.get_by_role("textbox", name="Question", exact=True).fill("Added by hand: two plus two?")
        dialog.get_by_label("Answer 1 text").fill("Four"); dialog.get_by_label("Answer 2 text").fill("Five")
        for i in (3, 4): dialog.get_by_label(f"Answer {i} text").fill(f"No {i}")
        dialog.get_by_label("Answer 1 is correct").check()
        dialog.get_by_role("button", name="Save question").click()
        expect(cards).to_have_count(11)
        host.get_by_role("button", name="Delete question 11").click()
        host.locator("dialog[open]").get_by_role("button", name="Delete").click()
        expect(cards).to_have_count(10)
        host.get_by_label("Select question 4").check()
        host.get_by_role("button", name=re.compile("^Translate 1 selected")).click()
        expect(cards.nth(3)).to_contain_text("[Hindi]", timeout=30000)
        host.get_by_text("Earlier versions").click()
        host.get_by_role("button", name="Restore").first.click()
        expect(cards.nth(3)).not_to_contain_text("[Hindi]")
        host.get_by_label("Select question 4").uncheck()
        host.get_by_label("What should change?").fill("add 2 more")
        host.get_by_role("button", name="Apply changes").click()
        expect(cards).to_have_count(12, timeout=30000)

        step("preview, then publish")
        host.get_by_role("button", name="Preview").click()
        expect(host.frame_locator("iframe[title='Preview screen']").get_by_text("Edited by the teacher")).to_be_visible()
        host.locator("dialog[open]").get_by_role("button", name=re.compile("Close")).click()
        approve_all = host.get_by_role("button", name=re.compile("^Approve the .* that passed"))
        if approve_all.count(): approve_all.click()
        for i in range(cards.count()):
            c = cards.nth(i)
            if "Rejected" in c.inner_text(): continue
            btn = c.get_by_role("button", name="Approve", exact=True)
            if btn.count() and btn.get_attribute("aria-pressed") == "false":
                btn.click(); expect(c.get_by_role("button", name="Approved")).to_be_visible()
        title = f"Cells and water {RUN}"
        host.get_by_label("Quiz title").fill(title)
        host.get_by_role("button", name=re.compile("^Publish")).click()
        expect(host.get_by_role("button", name="Start a live game")).to_be_visible()
        expect(host.get_by_text("Published. 1 unapproved question was left out.")).to_be_visible()
        audit(host, "saved")
        host.set_viewport_size({"width": 390, "height": 800}); audit(host, "review_phone"); host.set_viewport_size({"width": 1366, "height": 800})
        quiz_id = host.get_by_role("link", name="Open in the studio").get_attribute("href").split("/")[-1]
        quiz = hc.request.get(f"{URL}/api/quizzes/{quiz_id}").json()
        kinds = [q["type"] + ("+match" if q.get("prompts") else "") for q in quiz["questions"]]
        print("  saved:", kinds)
        assert len(kinds) == 11 and "order+match" in kinds, kinds
        host.goto(f"{URL}/host/quiz/{quiz_id}")
        expect(host.get_by_text("Edited by the teacher").first).to_be_visible()

        step("the studio shows matching pairs")
        host.get_by_role("button", name=re.compile(f"^(Question )?{kinds.index('order+match') + 1}\\b")).first.click()
        expect(host.get_by_label("Prompt 1")).to_be_visible(); audit(host, "studio_matching")

        step("live game: players answer the generated questions")
        host.goto(URL + "/host/ai-generator")
        host.get_by_role("button", name=re.compile("questions$")).first.click()
        expect(cards).to_have_count(12)
        host.get_by_role("button", name=re.compile("^Publish")).click()
        host.get_by_role("button", name="Start a live game").click()
        host.wait_for_url(re.compile("/game/.*/host"))
        pin = host.locator("p.pin").inner_text()
        phones = []
        for name in ["Asha", "Ravi"]:
            pg = watch(b.new_context(viewport={"width": 390, "height": 800}).new_page(), name)
            pg.goto(f"{URL}/join?pin={pin}")
            pg.get_by_role("button", name="Join", exact=True).click()
            pg.get_by_placeholder("Nickname").fill(name); pg.get_by_role("button", name="Join", exact=True).click()
            expect(pg.get_by_text("You're in!")).to_be_visible(); phones.append(pg)
        game_quiz = hc.request.get(f"{URL}/api/quizzes").json()
        game_id = host.url.split("/")[-2]
        live = hc.request.get(f"{URL}/api/quizzes/" + next(q for q in game_quiz if q["title"] == title)["id"]).json()["questions"]
        host.get_by_role("button", name="Start", exact=True).click()
        seen = set()
        for i, q in enumerate(live, 1):
            kind = q["type"] + ("+match" if q.get("prompts") else "")
            for pg in phones: expect(pg.get_by_text(f"Question {i} of {len(live)}")).to_be_visible()
            for n, pg in enumerate(phones):
                if q["type"] in ("type",):
                    pg.get_by_label("Type your answer").fill(q["options"][0]["text"] if n == 0 else "no idea")
                    pg.get_by_role("button", name="Submit answer").click()
                elif q["type"] == "order":
                    submit = pg.get_by_role("button", name="Submit answer")
                    expect(submit).to_be_enabled()
                    if n == 0:   # move each answer into its place with the arrow buttons
                        for target, o in enumerate(q["options"]):
                            up = pg.get_by_role("button", name=f"Move {o['text']} up", exact=True)
                            rows = pg.get_by_role("button", name=re.compile("^Move .* up$"))
                            at = [rows.nth(k).get_attribute("aria-label") for k in range(rows.count())].index(f"Move {o['text']} up")
                            for _ in range(at - target): up.click()
                    if q.get("prompts") and f"match" not in seen:
                        audit(pg, "phone_matching"); audit(host, "host_matching"); seen.add("match")
                    submit.click()
                else:
                    want = [o for o in q["options"] if o["correct"]] if n == 0 else [next(o for o in q["options"] if not o["correct"])]
                    for o in want: pg.get_by_role("button", name=o["text"], exact=True).click()
                    if q["type"] == "multiselect": pg.get_by_role("button", name="Submit answer").click()
            # the first player answers everything right, the second mostly not
            expect(phones[0].get_by_role("heading", name="Correct!")).to_be_visible()
            expect(phones[0].get_by_text(re.compile(r"^\+\d")).first).to_be_visible()
            expect(phones[1].get_by_role("heading", name=re.compile("Correct!|Not this time"))).to_be_visible()
            if kind == "order+match": audit(phones[1], "phone_matching_reveal"); audit(host, "host_matching_reveal")
            nxt = host.get_by_role("button", name="Next"); nxt.click()
            if i < len(live):
                expect(host.get_by_role("heading", name="Leaderboard")).to_be_visible(); nxt.click()
        expect(host.get_by_role("list", name="Podium")).to_contain_text("Asha")
        report = hc.request.get(f"{URL}/api/games/{game_id}/report").json()
        print("  report keys:", list(report)[:8])

        step("a failing model: the error is shown, retry finishes the job")
        stop(server)
        server = start_server({**AI, "ANTHROPIC_BASE_URL": "http://127.0.0.1:9"})
        host.goto(URL + "/host/ai-generator")
        host.get_by_role("button", name="Topic", exact=True).click()
        host.get_by_label("Topic").fill("Rivers of India")
        host.get_by_role("button", name="Continue").click()
        host.get_by_role("button", name="5", exact=True).click()
        host.get_by_role("button", name="Generate questions").click()
        host.locator("dialog[open]").get_by_role("button", name="Go ahead").click()
        retry = host.get_by_role("button", name="Retry from where it stopped")
        expect(retry).to_be_visible(timeout=60000); audit(host, "provider_down")
        stop(server); server = start_server(AI)
        host.reload(); retry.click()
        expect(cards).to_have_count(5, timeout=60000)
        expect(cards.first).to_contain_text("No source document"); expect(cards.first).to_contain_text("Needs your review")

        step("no model configured")
        stop(server); server = start_server({"ANTHROPIC_API_KEY": "", "OPENAI_API_KEY": "", "GEMINI_API_KEY": "", "AI_PROVIDER": ""})
        host.goto(URL + "/host/ai-generator")
        expect(host.get_by_text("Not set up yet.")).to_be_visible(); audit(host, "not_set_up")

    print("AUDIT:", len(findings), "finding(s)"); [print("  ", f) for f in findings]
    if errors: print("PAGE ERRORS:", errors); sys.exit(1)
    print("PASSED")
finally:
    for pr in procs: stop(pr)
