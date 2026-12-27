"""python tests/alone_e2e.py URL [shots]  Can a child play alone? Every activity says its task, nothing adult, no way out."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

URL, OUT = sys.argv[1], Path(sys.argv[2] if len(sys.argv) > 2 else "/tmp/alone-shots")
OUT.mkdir(parents=True, exist_ok=True)
# a device with NO Hindi voice (the case that used to show the banner); speech and clips are recorded instead of heard
STUB = """window.__said=[];window.SpeechSynthesisUtterance=function(t){this.text=t};
Object.defineProperty(window,'speechSynthesis',{value:{speak:u=>{window.__said.push(u.text);setTimeout(()=>u.onend&&u.onend(),30)},cancel(){},getVoices:()=>VOICES,addEventListener(){},removeEventListener(){}}});
HTMLMediaElement.prototype.play=function(){window.__said.push('clip:'+this.src);setTimeout(()=>this.onended&&this.onended(),30);return Promise.resolve()};"""
problems, clipped = [], {}

def heard(page, task):
    """The instruction on screen was spoken, by the device or by its recorded clips."""
    text = page.locator(f"[data-task] [lang=hi]").first.inner_text() if page.locator("[data-task] [lang=hi]").count() else ""
    if not text: return problems.append(f"{task}: no instruction on screen")
    before = page.evaluate("window.__said.length")
    page.locator("[data-task]").first.click()
    page.wait_for_timeout(250)
    if page.evaluate("window.__said.length") == before: problems.append(f"{task}: the instruction button said nothing")

def fit(page, name):
    """How far the lowest thing to tap sits below the bottom bar."""
    page.evaluate("scrollTo(0, 0)")
    over = page.evaluate("""() => { const nav = document.querySelector('nav[aria-label=Sections]'); const limit = nav ? nav.getBoundingClientRect().top : innerHeight;
      const low = [...document.querySelectorAll('[data-word],[data-card],[data-part],[data-choice],[data-slot]')].map(e => (e.closest('button') || e).getBoundingClientRect().bottom);
      return Math.round(Math.max(0, ...low) - limit); }""")
    if over > 0: clipped[name] = over
    if page.evaluate("document.documentElement.scrollWidth - innerWidth") > 1: problems.append(f"{name}: scrolls sideways")

def child_screen(page, name):
    if page.get_by_text("no Hindi voice").count(): problems.append(f"{name}: adult voice notice shown")
    links = page.eval_on_selector_all("a[href]", "a => a.map(x => x.getAttribute('href'))")
    if links: problems.append(f"{name}: ungated links {links}")

with sync_playwright() as p:
    browser = p.chromium.launch()
    for voices in ["[{lang:'hi-IN'}]", "[]"]:
        page = browser.new_page(viewport={"width": 390, "height": 844})
        page.add_init_script(STUB.replace("VOICES", voices))
        page.on("pageerror", lambda e: problems.append(f"page error: {e}"))
        page.goto(URL + "/hindi"); page.wait_for_timeout(1800)
        child_screen(page, "welcome")
        page.get_by_role("button", name="Back to QuizMela").click()
        child_screen(page, "welcome, leaving")
        page.get_by_role("button", name="Open").click()
        if page.locator("a[href='/']").count(): problems.append("gate opened with no answer")
        page.get_by_role("button", name="Play").click(); page.wait_for_timeout(1500)
        child_screen(page, "journey")
        page.close()

    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.add_init_script(STUB.replace("VOICES", "[{lang:'hi-IN'}]"))
    page.on("pageerror", lambda e: problems.append(f"page error: {e}"))
    page.goto(URL + "/hindi")
    page.evaluate("localStorage.setItem('quizmela-hindi', JSON.stringify({started:true, english:true}))"); page.reload()
    def nav(n):  # a fresh page, so no game is left open
        page.reload(); page.locator("nav[aria-label=Sections] button", has_text=n).click()

    nav("Games")
    games = page.locator("[data-game]").evaluate_all("e => e.map(x => x.dataset.game)")
    for g in games:
        if g == "show": continue
        nav("Games"); page.locator(f'[data-game="{g}"]').click()
        heard(page, f"{g} start")
        page.evaluate("window.__said=[]")
        page.get_by_role("button", name="Start").click(); page.wait_for_timeout(1200)
        if not page.evaluate("window.__said.length"): problems.append(f"{g}: silent on opening")
        heard(page, g); child_screen(page, g); fit(page, g)
        page.screenshot(path=OUT / f"{g}.png")

    nav("Games")
    brains = page.locator("[data-brain]").evaluate_all("e => e.map(x => x.dataset.brain)")
    for b in brains:
        nav("Games"); page.locator(f'[data-brain="{b}"]').click()
        page.get_by_role("button", name="खेलो").click(); page.wait_for_timeout(900)
        heard(page, b); child_screen(page, b); fit(page, b)
        page.screenshot(path=OUT / f"brain-{b}.png")

    nav("Journey"); page.get_by_role("button", name="Adventure Map").click()
    acts = page.locator("[data-activity]").evaluate_all("e => e.map(x => x.dataset.activity)")
    for a in acts:
        nav("Journey"); page.get_by_role("button", name="Adventure Map").click()
        page.locator(f'[data-activity="{a}"]').click()
        page.get_by_role("button", name="▶").first.click(); page.wait_for_timeout(500)
        heard(page, f"map {a}"); child_screen(page, f"map {a}")
    print("checked:", len(games) - 1, "arcade,", len(brains), "brain,", len(acts), "map activities")
    browser.close()
print("below the bottom bar (px):", clipped)
print("PROBLEMS:", problems or "none")
