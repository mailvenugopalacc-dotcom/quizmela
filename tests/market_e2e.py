"""python tests/market_e2e.py URL [shots_dir]  The market errand in all four languages, with a reload in the middle."""
import json, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

URL, OUT = sys.argv[1], Path(sys.argv[2] if len(sys.argv) > 2 else "/tmp/market-shots")
OUT.mkdir(parents=True, exist_ok=True)
STUB = """window.__said=[];window.SpeechSynthesisUtterance=function(t){this.text=t};
Object.defineProperty(window,'speechSynthesis',{value:{speak:u=>{window.__said.push(u.text);setTimeout(()=>u.onend&&u.onend(),30)},cancel(){},getVoices:()=>[{lang:'hi-IN'},{lang:'kn-IN'},{lang:'te-IN'},{lang:'ta-IN'}],addEventListener(){},removeEventListener(){}}});"""
problems = []
with sync_playwright() as p:
    browser = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
    for path, key in [("hindi", "quizmela-hindi"), ("kannada", "quizmela-kannada"), ("telugu", "quizmela-telugu"), ("tamil", "quizmela-tamil")]:
        page = browser.new_page(viewport={"width": 390, "height": 760}, has_touch=True)
        page.set_default_timeout(90000)
        page.add_init_script(STUB)
        page.on("pageerror", lambda e: problems.append(f"page error: {e}"))
        page.on("console", lambda m: m.type == "error" and problems.append(f"console: {m.text}"))
        saved = lambda: json.loads(page.evaluate(f"localStorage.getItem('{key}')"))
        page.goto(f"{URL}/{path}?tab=world")
        page.get_by_role("button", name="Play").click()
        page.locator("canvas").wait_for()
        page.locator('[data-mission="market"]').click()

        def walk(who):
            page.get_by_role("button", name="Walk there for me").click()
            page.locator(f'[data-go="{who}"]').click()
            page.get_by_role("button", name="Walk there for me").click()
        def say(line): page.locator(f'[data-say="{line}"]').click()
        def at(node): page.locator(f'[data-market="{node}"]').wait_for()

        try:
            walk("dadi"); page.locator('[data-say="yes.ji"]').wait_for(); page.screenshot(path=OUT / f"{path}-ask.png"); say("again"); say("yes.ji")
            walk("ravi"); page.locator('[data-say="how"]').wait_for(); say("how"); say("want.seb")
            at("greet"); page.screenshot(path=OUT / f"{path}-wrong.png"); say("want.aam"); say("n2")
            page.locator('[data-coin="2"]').click(); page.locator('[data-paid="2"]').wait_for()
            before = saved()["market"]
            page.reload(); page.locator("canvas").wait_for()
            if saved()["market"] != before: problems.append(f"{path}: the errand changed on reload")
            walk("ravi"); page.locator('[data-paid="2"]').wait_for(); page.screenshot(path=OUT / f"{path}-pay.png")
            page.locator('[data-coin="2"]').click(); say("thanks"); at("home")
            walk("dadi"); at("done"); page.get_by_text("Mission complete!").wait_for(); page.screenshot(path=OUT / f"{path}-done.png")
            s = saved()
            if "village:market" not in s["nodes"]: problems.append(f"{path}: finishing was not saved")
            page.locator('[data-mission="market"]').click()
            if saved()["market"]["order"] != 1: problems.append(f"{path}: the list did not change")
            said = page.evaluate("window.__said")
            print(path, "complete;", s["coins"], "coins;", len(said), "lines spoken after reload", flush=True)
            fps = page.evaluate("""() => new Promise(done => { let n = 0; const t = performance.now();
                const tick = () => { n++; performance.now() - t < 3000 ? requestAnimationFrame(tick) : done(n / 3); }; requestAnimationFrame(tick); })""")
            print(path, f"frames per second here (software graphics): {fps:.0f}", flush=True)
        except Exception as e:
            page.screenshot(path=OUT / f"{path}-stuck.png"); problems.append(f"{path}: {str(e).splitlines()[0]}")
        page.close()
    browser.close()
print("PROBLEMS:", problems or "none")
sys.exit(1 if problems else 0)
