"""Chromium runs the actual PWA, upload route and disk-backed demo. Vision output is injected."""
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

node = """
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createApp } from './server.mjs';
import { createDemoStore } from './demo-store.mjs';

const digest = data => createHash('sha256').update(data).digest('hex');
const fixtures = new Map([
  ['previous-bill.png', { provider: 'APEPDCL', amount: 400, units: 70, days: 31, readingStart: 4230, readingEnd: 4300,
    periodStart: '2026-01-01', periodEnd: '2026-02-01', energyCharge: 310, fixedCharge: 60, arrears: 0, otherCharges: 30 }],
  ['current-bill.png', { provider: 'APEPDCL', amount: 1800, units: 220, days: 28, readingStart: 4300, readingEnd: 4520,
    periodStart: '2026-02-01', periodEnd: '2026-03-01', energyCharge: 1190, fixedCharge: 60, arrears: 500, otherCharges: 50 }]
].map(([name,bill]) => [digest(readFileSync('public/demo/' + name)), bill]));
createApp({
  env: { GEMINI_API_KEY: 'fixture-no-network', GEMINI_MODEL: 'fixture' }, model: null,
  demoStore: createDemoStore(process.env.RC8_TEST_STORE),
  documentVision: async (bytes, mime, {workflow}) => {
    if (workflow !== 'electricity' || mime !== 'image/png') throw Error('Unexpected document');
    const bill = fixtures.get(digest(bytes));
    return { available: true, clear: !!bill, ...(bill ? { document: { type: 'electricity_bill', bill } } : {}) };
  }
}).listen(Number(process.env.RC8_TEST_PORT), '127.0.0.1');
"""

with tempfile.TemporaryDirectory(prefix="sahaya-rc8-browser-") as data:
    env = dict(os.environ, RC8_TEST_STORE=data, RC8_TEST_PORT=str(port))

    def start():
        server = subprocess.Popen(["node", "--input-type=module", "-e", node], env=env)
        for _ in range(40):
            try:
                with urlopen(origin + "/api/config", timeout=1):
                    return server
            except OSError:
                time.sleep(.1)
        server.terminate()
        raise RuntimeError("RC8 local fixture server failed to start")

    def stop(server):
        server.terminate()
        server.wait(timeout=5)

    server = start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(
                executable_path=os.environ.get("CHROMIUM", "/usr/bin/chromium"), args=["--no-sandbox"]
            )
            page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))

            def session():
                page.goto(origin)
                page.locator("#orb").click()
                page.locator("#allowText").click()
                expect(page.locator("#drawer")).to_be_visible()

            def turn(text, reply=None):
                page.locator("#typed").fill(text)
                with page.expect_response(lambda response: response.url.endswith("/api/converse")) as finished:
                    page.locator("#assist button").click()
                assert finished.value.ok
                if reply:
                    expect(page.locator("#drawerReply")).to_contain_text(reply)

            def picture(name, period=None):
                page.locator("#hide").click()
                page.locator("#camera").click()
                expect(page.locator("#approval")).to_be_visible()
                with page.expect_file_chooser() as dialog:
                    page.locator("#approve").click()
                with page.expect_response(lambda response: response.url.endswith("/api/vision")) as request:
                    dialog.value.set_files("public/demo/" + name)
                assert request.value.ok
                if period:
                    expect(page.locator("#approval")).to_be_visible()
                    expect(page.locator("#approve")).to_be_disabled()
                    expect(page.locator("#approvalDetails")).to_contain_text("Amount due")
                    page.locator("#billSlot").select_option(period)
                    with page.expect_response(lambda response: response.url.endswith("/api/document/approve")) as approval:
                        page.locator("#approve").click()
                    assert approval.value.ok
                else:
                    expect(page.locator("#reply")).to_contain_text("couldn’t read")
                page.locator("#handle").click()

            session()
            turn("My electricity bill went up")
            assert page.locator("#photoCapture").get_attribute("capture") == "environment"
            picture("unreadable-bill.png")
            assert "₹400" not in page.locator("#fields").inner_text()
            picture("previous-bill.png", "previous")
            expect(page.locator("#fields")).to_contain_text("₹400")
            picture("current-bill.png", "current")
            expect(page.locator("#fields")).to_contain_text("₹1400")
            expect(page.locator("#fields")).to_contain_text("4300 → 4520")
            expect(page.locator("#fields")).to_contain_text("APEPDCL")
            expect(page.locator("#drawerReply")).to_contain_text("say “prepare the draft")
            turn("What should I do next?", "Arrears increased by ₹500")
            turn("The current bill is 1850 rupees.", "the document differ")
            expect(page.locator("#fields")).to_contain_text("Current bill · your report")
            expect(page.locator("#fields")).to_contain_text("₹1850")
            expect(page.locator("#fields")).to_contain_text("Current bill · confirmed photo")
            expect(page.locator("#fields")).to_contain_text("₹1800")
            expect(page.locator("#demoReview")).to_be_disabled()
            turn("The current bill is 1800 rupees.", "say “prepare the draft")
            turn("Prepare the draft.", "The draft is ready")
            page.locator("#demoReview").click()
            expect(page.locator("#demoSend")).to_be_enabled()
            turn("yes", "another question")
            expect(page.locator("#demoReceipt")).to_be_hidden()
            page.locator("#demoRefuse").click()
            expect(page.locator("#demoSend")).to_be_disabled()
            page.locator("#demoReview").click()
            expect(page.locator("#demoSend")).to_be_enabled()
            page.locator("#demoSend").click()
            expect(page.locator("#demoReceipt")).to_be_visible()
            reference = page.locator("#receiptReference").inner_text()
            assert reference.startswith("DEMO-"), reference
            turn("submit to demo service", "original reference")
            expect(page.locator("#receiptReference")).to_have_text(reference)
            print("PASS: APEPDCL photo review, both conflict values, proactive draft, consent and idempotent DEMO receipt")
            expect(page.locator("#savedStatus")).to_be_hidden()
            page.locator("#typed").fill("save my case")
            page.locator("#assist button").click()
            expect(page.locator("#approvalTitle")).to_contain_text("Save a copy")
            page.locator("#reject").click()
            expect(page.locator("#savedStatus")).to_be_hidden()
            page.locator("#save").click()
            page.locator("#approve").click()
            expect(page.locator("#savedStatus")).to_be_visible()
            stop(server)
            server = start()
            session()
            with page.expect_response(lambda r: r.url.endswith("/api/demo/status")) as saved:
                page.locator("#typed").fill("check saved demo status")
                page.locator("#assist button").click()
            assert saved.value.ok
            expect(page.locator("#receiptReference")).to_have_text(reference)
            expect(page.locator("#demoLookupMessage")).to_contain_text("Nothing was sent to the government")
            print("PASS: approved save and fresh status by command after restart without retyping the reference")
            session()
            page.locator("#demoLookupReference").fill(reference)
            page.locator("#demoLookup button").click()
            expect(page.locator("#demoReceipt")).to_be_visible()
            expect(page.locator("#receiptReference")).to_have_text(reference)
            expect(page.locator("#receiptStatus")).to_contain_text("No official submission")
            assert not errors, errors
            print("PASS: actual receipt lookup after server restart with no case details exposed")
            browser.close()
    finally:
        stop(server)
