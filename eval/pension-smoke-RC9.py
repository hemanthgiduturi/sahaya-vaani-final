"""Real Chromium UI, consent, privacy, print and resume with injected vision responses."""
import os
import socket
import subprocess
import tempfile
import time
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright

NODE = """
import { createApp } from './server.mjs';
import { pensionKey } from './pension-snapshot.mjs';

const subjectName = 'Lakshmi Synthetic';
const fixtureOutputs = [
  { type:'pension_notice', subjectName, period:'2026-10', reason:'bank_verification',
    action:'present_documents', office:'secretariat', role:'verification_officer', required:['household_record','bank_record'] },
  { type:'household_record', subjectName },
  { type:'bank_record', subjectName:'Synthetic L.', accountState:'inactive' },
  null,
  { type:'bank_record', subjectName, accountState:'active' }
];
let next = 0;
createApp({ env:{ GEMINI_API_KEY:'fixture', GEMINI_MODEL:'fixture' }, model:null,
  resumeKey:pensionKey(process.env.RC9_TEST_STORE),
  documentVision:async (image, mime, options) => {
    if (!image.length || mime !== 'image/png' || !options.structuredPension) throw Error('Invalid test upload');
    const document = fixtureOutputs[next++];
    return { available:true, clear:!!document, document:document && {...document, synthetic:true} };
  }
}).listen(Number(process.env.RC9_TEST_PORT),'127.0.0.1');
"""


def start(env, origin):
    server = subprocess.Popen(["node", "--input-type=module", "-e", NODE], env=env)
    for _ in range(40):
        try:
            with urlopen(origin + "/api/config", timeout=1):
                return server
        except OSError:
            time.sleep(0.1)
    server.terminate()
    raise RuntimeError("Loopback fixture server did not start")


def stop(server):
    server.terminate()
    server.wait(timeout=5)


with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
origin = f"http://127.0.0.1:{port}"

with tempfile.TemporaryDirectory(prefix="sahaya-rc9-browser-") as data:
    env = dict(os.environ, RC9_TEST_STORE=data, RC9_TEST_PORT=str(port))
    server = start(env, origin)
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(
                executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"), args=["--no-sandbox"]
            )
            context = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
            page = context.new_page()
            page.add_init_script("window.print = () => document.body.dataset.printCalled = '1'")
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))

            def open_session():
                page.goto(origin)
                page.locator("#orb").click()
                page.locator("#allowText").click()
                expect(page.locator("#drawer")).to_be_visible()

            def send(text):
                page.locator("#typed").fill(text)
                with page.expect_response(lambda response: response.url.endswith("/api/converse")) as event:
                    page.locator("#assist button").click()
                assert event.value.ok

            def photo(name, readable=True):
                page.locator("#hide").click()
                page.locator("#camera").click()
                with page.expect_file_chooser() as dialog:
                    page.locator("#approve").click()
                with page.expect_response(lambda response: response.url.endswith("/api/vision")) as event:
                    dialog.value.set_files("public/demo/rc9/" + name)
                assert event.value.ok
                if readable:
                    expect(page.locator("#approval")).to_be_visible()
                    expect(page.locator("#billPeriod")).to_be_hidden()
                    with page.expect_response(lambda response: response.url.endswith("/api/document/approve")) as review:
                        page.locator("#approve").click()
                    assert review.value.ok
                else:
                    expect(page.locator("#reply")).to_contain_text("couldn’t read")
                page.locator("#handle").click()

            open_session()
            send("My pension stopped. I received a notice.")
            send("Why did it stop?")
            expect(page.locator("#drawerReply")).to_contain_text("reason is still unknown")
            photo("pension-notice.png")
            expect(page.locator("#fields")).to_contain_text("Bank details verification")
            expect(page.locator("#fields")).to_contain_text("Missing")
            photo("household-record.png")
            photo("bank-record.png")
            expect(page.locator("#fields")).to_contain_text("Needs verification")
            photo("unreadable-record.png", readable=False)
            expect(page.locator("#fields")).to_contain_text("Could not read")
            photo("bank-record-updated.png")
            expect(page.locator("#fields")).to_contain_text("Ready")
            send("prepare the draft")
            page.locator("#print").click()
            expect(page.locator("#paper")).to_contain_text("Pension payment review application")
            expect(page.locator("#paper")).to_contain_text("కార్యాలయ సందర్శన వివరాలు")
            assert "Lakshmi" not in page.locator("#paper").text_content()
            print("PASS: typed pension intake, mocked photo readback, missing/mismatched/unclear checks and bilingual print")

            page.locator("#save").click()
            page.locator("#reject").click()
            expect(page.locator("#restore")).to_be_disabled()
            page.locator("#save").click()
            page.locator("#approve").click()
            expect(page.locator("#restore")).to_be_enabled()
            stop(server)
            server = start(env, origin)
            open_session()
            page.locator("#resumeSavedPension").click()
            expect(page.locator("#approvalTitle")).to_contain_text("Resume the saved pension case")
            page.locator("#approve").click()
            expect(page.locator("#fields")).to_contain_text("Bank details verification")
            expect(page.locator("#fields")).to_contain_text("Ready")
            expect(page.locator("#print")).to_be_disabled()
            open_session()
            page.locator("#typed").fill("resume my pension case")
            page.locator("#assist button").click()
            expect(page.locator("#approvalTitle")).to_contain_text("Resume the saved pension case")
            page.locator("#reject").click()
            expect(page.locator("#route")).to_contain_text("No active case")
            page.locator("#erase").click()
            expect(page.locator("#restore")).to_be_disabled()
            assert not errors, errors
            print("PASS: separate browser save/resume approvals, resume across service restart, prior draft inactive and deletion")
            browser.close()
    finally:
        stop(server)
