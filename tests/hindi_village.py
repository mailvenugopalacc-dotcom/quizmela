"""python tests/hindi_village.py URL [shots_dir]  Walks the 3D village and finishes all three missions."""
import json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

URL, OUT = sys.argv[1], Path(sys.argv[2] if len(sys.argv) > 2 else "/tmp/village-shots")
OUT.mkdir(parents=True, exist_ok=True)
STUB = """window.__said=[];window.SpeechSynthesisUtterance=function(t){this.text=t};
Object.defineProperty(window,'speechSynthesis',{value:{speak:u=>{window.__said.push(u.text);setTimeout(()=>u.onend&&u.onend(),30)},cancel(){},getVoices:()=>[{lang:'hi-IN'}],addEventListener(){},removeEventListener(){}}});"""
SCRIPT = {
    "hello": ["dadi", "ok", "ravi", "ok", "chiku", "ok"],
    "kitchen": ["dadi", "wrong:doodh#1", "take:paani#0", "dadi", "take:roti#2", "dadi", "take:doodh#1", "billi"],
    "garden": ["ravi", "take:aam#3", "take:aam#4", "take:aam#5", "take:lal#9", "take:seb#7", "chiku"],
}
problems = []
with sync_playwright() as p:
    browser = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 390, "height": 760}, has_touch=True)
    page.set_default_timeout(90000)
    page.add_init_script(STUB)
    page.on("pageerror", lambda e: problems.append(f"page error: {e}"))
    page.on("console", lambda m: m.type == "error" and problems.append(f"console: {m.text}"))
    page.goto(URL + "/hindi")
    page.get_by_role("button", name="Play").click()
    page.get_by_role("button", name="World", exact=False).and_(page.locator("nav button")).click()
    canvas = page.locator("canvas")
    canvas.wait_for()
    page.wait_for_timeout(2500)
    first = canvas.screenshot(path=OUT / "village.png")
    canvas.tap(position={"x": 60, "y": 250}); page.wait_for_timeout(2500)
    if canvas.screenshot(path=OUT / "walked.png") == first: problems.append("tapping the ground did not move")
    assert page.locator('[data-mission="kitchen"]').is_disabled(), "second mission should start locked"
    page.get_by_role("button", name="Walk there for me").click()
    for mission, moves in SCRIPT.items():
        page.locator(f'[data-mission="{mission}"]').click()
        for n, move in enumerate(moves):
            try:
                if move == "ok":
                    page.locator("[data-ok]").click(timeout=20000)
                else:
                    how, key = move.split(":") if ":" in move else ("visit", move)
                    page.locator(f'[data-go="{key}"]').click()
                    if how == "visit": page.wait_for_timeout(5000)
                    else:
                        pic = {"doodh": "🥛", "paani": "💧", "roti": "🫓", "aam": "🥭", "lal": "🌺", "seb": "🍎"}[key.split("#")[0]]
                        page.get_by_role("button", name=f"उठाओ {pic}").click(timeout=20000)
                        if how == "wrong": page.get_by_text("यह दूध है").wait_for(timeout=3000)
                page.wait_for_timeout(400)
            except Exception as e:
                page.screenshot(path=OUT / "stuck.png"); problems.append(f"{mission} step {n} {move}: {str(e).splitlines()[0]}"); break
        if n == 0: page.screenshot(path=OUT / "talk.png")
        done = page.get_by_text("Mission complete!").count()
        print(mission, "complete" if done else "NOT complete", flush=True)
        if not done: page.screenshot(path=OUT / "stuck.png"); print(page.locator("main, body").first.inner_text()[:420]); problems.append(f"{mission} not completed"); break
        page.screenshot(path=OUT / f"{mission}.png")
    page.locator('[data-go="monster"]').click()
    page.get_by_role("button", name="Open: Fruit shop game").click(timeout=20000)
    page.get_by_role("heading", name="Feed the Monster").wait_for(timeout=5000)
    print("shop door opens the game")
    saved = json.loads(page.evaluate("localStorage.getItem('quizmela-hindi')"))
    print("saved:", [k for k in saved["nodes"] if k.startswith("village")], saved["coins"], "coins,", len(saved["words"]), "words")
    # a time limit set by a grown-up shows the rest screen
    page.evaluate("""() => { const p = JSON.parse(localStorage.getItem('quizmela-hindi')); p.limit = 10; const k = Object.keys(p.days)[0]; p.days[k].seconds = 700; localStorage.setItem('quizmela-hindi', JSON.stringify(p)); }""")
    page.reload(); page.get_by_text("See you tomorrow").wait_for(timeout=8000); print("time limit works")
    browser.close()
print("PROBLEMS:", problems or "none")
sys.exit(1 if problems else 0)
