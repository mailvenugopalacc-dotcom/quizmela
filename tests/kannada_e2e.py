"""Plays every level of the Kannada draft games, with two wrong tries in each game.
python3 tests/kannada_e2e.py http://localhost:3100 [screenshot dir] [game ids, comma separated]"""
import ast, json, os, re, sys
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
AXE = open(f"{ROOT}/../node_modules/axe-core/axe.min.js").read()
DATA = json.load(open(f"{ROOT}/../lib/kannada/quests.json"))
SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
ONLY = sys.argv[3].split(",") if len(sys.argv) > 3 else None
GAMES = [g for g in DATA["games"] if not ONLY or g["id"] in ONLY]
problems, errors = [], []
# the same helpers that play the Hindi games
tree = ast.parse(open(f"{ROOT}/games_e2e.py").read())
exec(compile(ast.Module([n for n in tree.body if isinstance(n, ast.FunctionDef)], []), "games_e2e.py", "exec"))

def kannada(page, where):
    said = page.get_by_role("status").inner_text()
    if not re.search("[\u0c80-\u0cff]", said) or re.search("[\u0900-\u0963]", said): problems.append(f"{where}: says {said!r}")

with sync_playwright() as pw:
    b = pw.chromium.launch()
    page = b.new_page(viewport={"width": 390, "height": 760}, has_touch=True, is_mobile=True)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(sys.argv[1] + "/kannada")
    page.get_by_role("button", name="Play").click()
    page.locator("[data-quests]").click()
    page.locator("[data-quest]").first.wait_for()
    check(page.locator("[data-quest]").count() == len(DATA["games"]) + 1, "wrong number of games")  # plus Treasure Hunt
    shot(page, "list")
    for game in GAMES:
        page.locator(f'[data-quest="{game["id"]}"]').click()
        for n, level in enumerate(game["levels"]):
            again = False
            while True:
                page.locator("[data-again]" if again else "[data-start]" if n == 0 else "[data-next]").click()
                total = min(game["rounds"], len(level["items"]))
                missed = 0
                for r in range(total):
                    try: page.locator("[data-clue]").wait_for()
                    except Exception:
                        page.screenshot(path="/tmp/stuck.png")
                        raise SystemExit(f"stuck {game['id']} L{n+1} r{r+1} {problems} {errors}")
                    page.wait_for_timeout(650)
                    key = page.locator("[data-scene]").get_attribute("data-item")
                    item = next(i for i in level["items"] if i["p"] == key)
                    where = f"{game['id']} L{n+1} r{r+1}"
                    fits(page, where)
                    if r == 0: shot(page, f"{game['id']}-L{n+1}")
                    before = page.locator("[data-clue]").element_handle()
                    wanted = 2 if (n, r) == (0, 1) and not again else 0
                    either = game["scene"] == "bridge" and not set(item["a"]) - {o[0] for o in [item["a"]] + item.get("alt", [])}
                    if game["free"]: wanted = 0
                    if game["scene"] == "order" and len(set(item["a"])) < 2: wanted = 0
                    if wanted and not either: missed += 1
                    play_round(page, game, item, where, wanted)
                    if wanted and not either and game["scene"] not in ("kingdom",):
                        if page.get_by_role("status").count(): kannada(page, where)
                    page.wait_for_function("el => !el.isConnected", arg=before, timeout=12000)
                score = page.locator("[data-score]").inner_text()
                check(score.startswith(f"{total - missed} of {total}"), f"{game['id']} L{n+1}: {score}")
                if missed and (total - missed) / total < 0.8:
                    again = True
                    continue
                break
        page.get_by_role("button", name="Levels").click(); page.get_by_role("button", name="⬅ Games").click()
        print("played", game["id"], len(game["levels"]), "levels", flush=True)
    if page.evaluate("localStorage.getItem('quizmela-hindi')"): problems.append("wrote into the Hindi save")
    b.close()
print("PROBLEMS:", problems or "none", "ERRORS:", errors or "none")
