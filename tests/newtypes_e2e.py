"""Slider, pin, CSV export and solo homework in a real browser.
python tests/newtypes_e2e.py [shots_dir]   (needs a built app and the local database)"""
import os, re, signal, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright, expect

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp"
URL = "http://localhost:3111"
env = {**os.environ, "PORT": "3111", "DATABASE_URL": os.environ.get("DATABASE_URL", "postgres://quiz:quiz@localhost:5432/quizmela")}
server = subprocess.Popen(["npm", "run", "start:free"], cwd=ROOT, env=env, stdout=open(f"{OUT}/nt_server.log", "w"), stderr=subprocess.STDOUT, start_new_session=True)
errors = []
try:
    for _ in range(200):
        try: urllib.request.urlopen(URL + "/api/ready"); break
        except Exception: time.sleep(0.2)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        host = browser.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True).new_page()
        host.on("pageerror", lambda e: errors.append(str(e)))
        host.goto(URL)
        api = lambda method, path, body=None: host.evaluate("async ([m,p,b]) => { const r = await fetch('/api/'+p,{method:m,headers:{'content-type':'application/json'},body:b?JSON.stringify(b):undefined}); return r.json() }", [method, path, body])
        api("POST", "auth/register", {"email": f"nt-{int(time.time())}@test.dev", "password": "correct horse", "name": "Tester"})

        # a picture uploaded the normal way, for the pin question
        png = "/tmp/nt_map.png"
        host.set_content("<div id=m style='width:600px;height:300px;background:linear-gradient(90deg,#1d5fd1,#08744c)'></div>")
        host.locator("#m").screenshot(path=png)
        host.goto(URL + "/host")
        url = host.evaluate("""async (b64) => { const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); const f = new FormData();
          f.append('file', new File([bytes], 'map.png', {type: 'image/png'})); return (await (await fetch('/api/upload', {method: 'POST', body: f})).json()).url }""",
          __import__("base64").b64encode(open(png, "rb").read()).decode())

        # build a slider and a pin question in the editor
        host.goto(URL + "/host/quiz/new")
        host.get_by_label("Quiz title").fill("New types")
        host.get_by_label("Question type").select_option("slider")
        host.get_by_role("textbox", name="Question", exact=True).fill("How many days are in a week?")
        host.get_by_label("Highest").fill("20")
        host.get_by_label("Correct number").fill("7")
        host.screenshot(path=f"{OUT}/nt_editor_slider.png")
        host.get_by_text("Add question").click()
        host.get_by_role("button", name="Pin on image").click()
        host.get_by_role("textbox", name="Question", exact=True).fill("Pin the left quarter")
        host.get_by_role("button", name="Question image").click()
        host.get_by_role("dialog").get_by_role("button", name=re.compile("map")).first.click()
        target = host.get_by_role("region", name="Question editor").get_by_role("button", name=re.compile("Place the pin"))
        box = target.bounding_box()
        target.click(position={"x": box["width"] * 0.25, "y": box["height"] * 0.5})
        host.screenshot(path=f"{OUT}/nt_editor_pin.png")
        host.wait_for_url(re.compile(r"/host/quiz/[0-9a-f-]{36}"), timeout=20000)
        time.sleep(3)
        quiz_id = host.url.rstrip("/").split("/")[-1]
        saved = api("GET", f"quizzes/{quiz_id}")
        types = [q["type"] for q in saved["questions"]]
        assert types == ["slider", "pin"], saved
        print("saved:", types, saved["questions"][1]["options"][0]["text"])

        # CSV download from the dashboard, then import it again
        host.goto(URL + "/host")
        with host.expect_download() as d:
            host.get_by_role("link", name="Export New types as CSV").click()
        text = open(d.value.path(), encoding="utf-8-sig").read()
        back = api("POST", "quizzes/import", {"kind": "csv", "text": text})
        assert len(back["questions"]) == 2, back
        print("csv: downloaded and re-imported", len(back["questions"]), "questions")

        # homework: make a link, play it on a phone, see the result
        host.get_by_role("button", name="Homework for New types").click()
        host.get_by_role("button", name="Create link").click()
        link = host.get_by_label("Homework link").input_value()
        phone = browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True).new_page()
        phone.on("pageerror", lambda e: errors.append(str(e)))
        phone.goto(link)
        phone.get_by_label("Nickname").fill("Meera")
        phone.get_by_role("button", name="Start").click()
        slider = phone.get_by_role("slider")
        slider.fill("7")
        phone.screenshot(path=f"{OUT}/nt_phone_slider.png")
        phone.get_by_role("button", name="Submit answer").click()
        expect(phone.get_by_role("status")).to_contain_text("Correct!")
        phone.reload()  # progress is kept
        pad = phone.get_by_role("button", name=re.compile("Place the pin"))
        expect(pad).to_be_visible()
        assert phone.locator("img[alt='Picture to pin on']").count() == 1
        box = pad.bounding_box()
        pad.tap(position={"x": box["width"] * 0.27, "y": box["height"] * 0.5})
        phone.screenshot(path=f"{OUT}/nt_phone_pin.png")
        phone.get_by_role("button", name="Submit answer").click()
        expect(phone.get_by_role("status")).to_contain_text("Correct!")
        phone.screenshot(path=f"{OUT}/nt_phone_reveal.png")
        phone.get_by_role("button", name="See my score").click()
        expect(phone.get_by_text("2000 points").first).to_be_visible()
        assert not phone.evaluate("document.documentElement.scrollWidth > innerWidth + 1")
        host.reload()
        host.get_by_role("button", name="Homework for New types").click()
        expect(host.get_by_role("cell", name="Meera")).to_be_visible()
        host.screenshot(path=f"{OUT}/nt_results.png")
        print("homework: played to 2000 points, host sees Meera")

        # a live game shows both types on the big screen and the phone
        game = api("POST", "games", {"quizId": quiz_id})["gameId"]
        host.goto(f"{URL}/game/{game}/host")
        pin = api("GET", "games")[0]["pin"]
        player = browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True).new_page()
        player.on("pageerror", lambda e: errors.append(str(e)))
        player.goto(f"{URL}/join?pin={pin}")
        player.get_by_role("button", name="Join").click()
        name = player.get_by_label("Nickname")
        name.fill("Kabir")
        name.press("Enter")
        host.get_by_text("Kabir").first.wait_for()
        host.get_by_role("button", name=re.compile("^Start")).click()
        player.get_by_role("slider").fill("12")
        player.get_by_role("button", name="Submit answer").click()
        expect(player.get_by_role("heading", name="Not this time")).to_be_visible(timeout=20000)
        host.screenshot(path=f"{OUT}/nt_live_slider.png")
        print("live: slider answered and revealed")
    print("page errors:", errors)
    assert not errors
finally:
    os.killpg(server.pid, signal.SIGTERM)
