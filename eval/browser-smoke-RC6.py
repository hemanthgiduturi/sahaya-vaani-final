"""Key-free Chromium smoke with assisted text. No microphone or provider calls."""
import os
import socket
import subprocess
import time
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright

with socket.socket() as port_socket:
    port_socket.bind(("127.0.0.1", 0))
    port = port_socket.getsockname()[1]
origin = f"http://127.0.0.1:{port}"
env = dict(os.environ, PORT=str(port), HOST="127.0.0.1", GEMINI_API_KEY="", GEMINI_MODEL="", SARVAM_API_KEY="")
with subprocess.Popen(["node", "server.mjs"], env=env) as server:
    try:
        for _ in range(40):
            try:
                with urlopen(origin + "/api/config", timeout=1) as response:
                    assert response.status == 200
                    break
            except OSError:
                time.sleep(0.1)
        else:
            raise RuntimeError("RC6 HTTP server failed to start")

        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(
                executable_path=os.environ.get("CHROMIUM", "/usr/bin/chromium"), args=["--no-sandbox"]
            )
            context = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(origin)
            page.locator("#orb").click()
            page.locator("#allowText").click()

            def send(text, expected=None):
                page.locator("#typed").fill(text)
                with page.expect_response(lambda r: r.url.endswith("/api/converse")) as event:
                    page.locator("#assist button").click()
                assert event.value.ok
                if expected:
                    expect(page.locator("#drawerReply")).to_contain_text(expected)

            send("గత నెల కరెంట్ బిల్లు 400 వచ్చింది. ఈ నెల 1800 వచ్చింది.")
            expect(page.locator("#fields")).to_contain_text('"amountDelta": 1400')
            send("1800 కాదు 1850")
            expect(page.locator("#fields")).to_contain_text('"amountDelta": 1450')
            send("What is the difference?", "1450 rupees")
            send("Prepare the draft.", "say “prepare the draft.”")
            send("okay", "another question")
            expect(page.locator("#print")).to_be_disabled()
            send("Prepare the draft.", "The draft is ready")
            expect(page.locator("#print")).to_be_enabled()
            print("PASS: typed electricity context, correction, explicit draft review and bilingual draft")

            page.locator("#save").click()
            expect(page.locator("#approval")).to_be_visible()
            page.locator("#reject").click()
            expect(page.locator("#restore")).to_be_disabled()
            page.locator("#save").click()
            expect(page.locator("#approval")).to_be_visible()
            page.locator("#approve").click()
            expect(page.locator("#restore")).to_be_enabled()
            page.wait_for_function("navigator.serviceWorker.controller !== null")
            context.set_offline(True)
            page.reload()
            page.locator("#handle").click()
            page.locator("#restore").click()
            expect(page.locator("#fields")).to_contain_text('"savedCopy"')
            expect(page.locator("#fields")).to_contain_text('"currentAmount": 1850')
            context.set_offline(False)
            page.locator("#erase").click()
            expect(page.locator("#restore")).to_be_disabled()
            page.reload()
            page.locator("#handle").click()
            expect(page.locator("#restore")).to_be_disabled()
            print("PASS: explicit save, offline viewing and deletion after reload")
            assert not errors, errors
            browser.close()
    finally:
        server.terminate()
