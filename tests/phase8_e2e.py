"""Account management, password reset, legal pages and the health dashboard in a real browser.
python tests/phase8_e2e.py [shots_dir]   (needs a built app and the database in DATABASE_URL, default the local one)"""
import os, re, signal, socket, subprocess, sys, threading, time, urllib.request
from playwright.sync_api import sync_playwright, expect

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else "."
URL = "http://localhost:3109"
DB = os.environ.get("DATABASE_URL", "postgres://quiz:quiz@localhost:5432/quizmela")
AXE = os.path.join(ROOT, "node_modules", "axe-core", "axe.min.js")

# a stand-in mail server that keeps every message
mail = []
smtp = socket.create_server(("127.0.0.1", 0))
def serve(conn):
    f = conn.makefile("rb"); conn.sendall(b"220 test\r\n")
    for line in f:
        if line.upper().startswith(b"DATA"):
            conn.sendall(b"354 go\r\n"); body = b""
            for part in f:
                if part == b".\r\n": break
                body += part
            mail.append(body.replace(b"=\r\n", b"").replace(b"=3D", b"=").decode()); conn.sendall(b"250 ok\r\n")
        elif line.upper().startswith(b"QUIT"): conn.sendall(b"221 bye\r\n"); break
        else: conn.sendall(b"250 ok\r\n")
    conn.close()
def accept():
    while True:
        try: conn, _ = smtp.accept()
        except OSError: return
        threading.Thread(target=serve, args=(conn,), daemon=True).start()
threading.Thread(target=accept, daemon=True).start()

env = {**os.environ, "PORT": "3109", "SMTP_URL": f"smtp://127.0.0.1:{smtp.getsockname()[1]}/?ignoreTLS=true", "MAIL_FROM": "quiz@test.dev", "APP_URL": URL, "SUPPORT_EMAIL": "help@test.dev", "DATABASE_URL": DB}
server = subprocess.Popen(["npm", "start"], cwd=ROOT, env=env, stdout=open(f"{OUT}/p8_server.log", "w"), stderr=subprocess.STDOUT, start_new_session=True)

def link(kind):
    for _ in range(100):
        for m in reversed(mail):
            found = re.search(rf"{URL}/{kind}#[\w-]+", m)
            if found: return found.group(0)
        time.sleep(0.1)
    raise AssertionError(f"no {kind} mail")

findings, errors = [], []
def audit(page, name):
    page.evaluate(open(AXE, encoding="utf-8").read())
    for v in page.evaluate("async () => (await axe.run(document, {runOnly: ['wcag2a','wcag2aa']})).violations.map(v => v.id + ' ' + v.nodes[0].target)"):
        findings.append(f"{name}: {v}")
    if page.evaluate("document.documentElement.scrollWidth > innerWidth + 1"): findings.append(f"{name}: scrolls sideways")

try:
    for _ in range(150):
        try: urllib.request.urlopen(URL + "/api/ready"); break
        except Exception: time.sleep(0.2)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for width, height, size in [(1280, 800, "desktop"), (820, 1180, "tablet"), (390, 844, "phone")]:
            email = f"acct-{size}-{int(time.time())}@test.dev"
            page = browser.new_context(viewport={"width": width, "height": height}, accept_downloads=True).new_page()
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("console", lambda m: m.type == "error" and "Failed to load resource" not in m.text and errors.append(m.text))

            page.goto(URL + "/host")
            page.get_by_role("button", name="Create an account").click()
            expect(page.get_by_role("link", name="privacy policy")).to_be_visible()
            page.get_by_label("Your name").fill("Meera"); page.get_by_label("Email").fill(email); page.get_by_label("Password").fill("first password")
            page.get_by_role("button", name="Create account").click()
            expect(page.get_by_role("navigation", name="Host")).to_be_visible()

            page.goto(link("verify"))
            page.get_by_role("button", name="Confirm").click()
            expect(page.get_by_role("status")).to_contain_text("confirmed"); audit(page, f"verify {size}")

            page.goto(URL + "/account")
            expect(page.get_by_text("Email confirmed.")).to_be_visible(); audit(page, f"account {size}")
            page.screenshot(path=f"{OUT}/p8_account_{size}.png", full_page=True)
            with page.expect_download() as download: page.get_by_role("link", name="Download my data").click()
            assert email in open(download.value.path(), encoding="utf-8").read()
            page.get_by_label("Current password").fill("not the password"); page.get_by_label("New password").fill("second password")
            page.get_by_role("button", name="Change password").click()
            expect(page.get_by_role("status")).to_contain_text("isn't right")
            page.get_by_label("Current password").fill("first password")
            page.get_by_role("button", name="Change password").click()
            expect(page.get_by_role("status")).to_contain_text("Password changed")
            page.get_by_role("button", name="Sign out on every device").click()
            expect(page.get_by_role("heading", name="Host sign in")).to_be_visible()

            page.get_by_role("link", name="Forgot your password?").click()
            page.get_by_label("Email").fill(email); page.get_by_role("button", name="Email me a link").click()
            expect(page.get_by_role("status")).to_contain_text("reset link"); audit(page, f"forgot {size}")
            page.goto(link("reset"))
            page.get_by_label("New password").fill("third password"); page.get_by_role("button", name="Save password").click()
            expect(page.get_by_role("status")).to_contain_text("Password changed")
            page.get_by_role("link", name="Back to sign in").click()
            page.get_by_label("Email").fill(email); page.get_by_label("Password").fill("third password")
            page.get_by_role("button", name="Sign in").click()
            expect(page.get_by_role("navigation", name="Host")).to_be_visible()

            page.goto(URL + "/admin/system")  # an ordinary host is refused
            expect(page.locator("main [role=alert]")).to_contain_text("Not found")
            subprocess.run(["psql", DB, "-qc", f"update users set role='admin' where email='{email}'"], check=True)
            page.reload()
            expect(page.get_by_role("heading", name="System health")).to_be_visible(); expect(page.get_by_text(re.compile(r"^OK, \d+ ms"))).to_be_visible()
            audit(page, f"system {size}")
            page.screenshot(path=f"{OUT}/p8_system_{size}.png", full_page=True)

            for path in ["/", "/support", "/legal/privacy", "/legal/terms", "/legal/cookies", "/join"]:
                page.goto(URL + path); page.wait_for_load_state("networkidle"); audit(page, f"{path} {size}")
            # every link on the home and support pages leads somewhere
            for path in ["/", "/support"]:
                page.goto(URL + path)
                for href in set(page.eval_on_selector_all("a[href^='/']", "a => a.map(x => x.getAttribute('href'))")):
                    status = page.request.get(URL + href).status
                    if status != 200: findings.append(f"{path}: link {href} answers {status}")

            page.goto(URL + "/account")
            page.get_by_label("Password to confirm deletion").fill("third password")
            page.get_by_label("I understand this is permanent").check()
            page.get_by_role("button", name="Delete my account").click()
            page.wait_for_url(URL + "/")
            assert page.request.get(URL + "/api/me").status == 401
            print(f"{size}: account journey passed")
        browser.close()
finally:
    os.killpg(server.pid, signal.SIGTERM); server.wait(timeout=20); smtp.close()

print("ERRORS:", errors or "none")
print(f"AUDIT: {len(findings)} finding(s)", *findings, sep="\n  ")
if errors or findings: sys.exit(1)
print("PHASE 8 E2E PASSED")
