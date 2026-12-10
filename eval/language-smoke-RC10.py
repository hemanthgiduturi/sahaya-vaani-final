"""Key-free mobile Chromium check for language preferences and case continuity."""
import os
import socket
import subprocess
import tempfile
import time
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright


with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
origin = f"http://127.0.0.1:{port}"

with tempfile.TemporaryDirectory(prefix="sahaya-rc10-language-") as data:
    env = dict(os.environ, HOST="127.0.0.1", PORT=str(port), SAHAYA_DEMO_DIR=data,
               GEMINI_API_KEY="", SARVAM_API_KEY="")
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
                raise RuntimeError("Key-free RC10 server did not start")

            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(
                    executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"), args=["--no-sandbox"]
                )
                page = browser.new_page(viewport={"width": 393, "height": 851}, is_mobile=True, has_touch=True)
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(origin)
                expect(page.locator("html")).to_have_attribute("lang", "en")
                expect(page.locator("#reply")).to_have_text("Hello! How can I help?")
                page.locator("#orb").click()
                expect(page.locator("#consent h2")).to_have_text("Start a session")
                page.locator("#consentLanguage").select_option("te-IN")
                expect(page.locator("#consent h2")).to_have_text("సెషన్ మొదలుపెట్టండి")
                expect(page.locator("#allowText")).to_have_text("టెక్స్ట్ ద్వారా కొనసాగించండి")
                page.locator("#allowText").click()

                def send(text):
                    page.locator("#typed").fill(text)
                    with page.expect_response(lambda response: response.url.endswith("/api/converse")) as event:
                        page.locator("#assist button").click()
                    assert event.value.ok

                send("గత నెల కరెంట్ బిల్లు 400 వచ్చింది. ఈ నెల 1800 వచ్చింది.")
                expect(page.locator("#fields")).to_contain_text("₹1400")
                expect(page.locator("#drawer h2")).to_have_text("కేసు వివరాలు")
                send("Could you speak in English?")
                expect(page.locator("html")).to_have_attribute("lang", "en")
                expect(page.locator("#drawerReply")).to_have_text("We can continue in English.")
                expect(page.locator("#fields")).to_contain_text("Previous bill")
                expect(page.locator("#fields")).to_contain_text("₹1400")
                page.locator("#drawerLanguage").select_option("hi-IN")
                expect(page.locator("html")).to_have_attribute("lang", "hi")
                expect(page.locator("#drawerReply")).to_have_text("अब हम हिन्दी में बात कर सकते हैं।")
                expect(page.locator("#fields")).to_contain_text("पिछला बिल")
                expect(page.locator("#fields")).to_contain_text("₹1400")
                expect(page.locator("#camera")).to_have_attribute("aria-label", "दस्तावेज़ जोड़ें")
                page.reload()
                expect(page.locator("html")).to_have_attribute("lang", "hi")
                expect(page.locator("#reply")).to_contain_text("नमस्कार")
                assert not errors, errors
                print("PASS: English default, Telugu consent, spoken-command switch, Hindi selector and preserved active case facts")
                print("PASS: localized labels, native document language and retained preference after reload")
                browser.close()
        finally:
            server.terminate()
