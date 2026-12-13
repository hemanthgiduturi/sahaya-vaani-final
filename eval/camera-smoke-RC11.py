"""Real headless Chrome, synthetic canvas MediaStream, injected speech and vision. No phone or paid API."""
import os
import socket
import subprocess
import time
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright

SERVER = """
import { createApp } from './server.mjs';
let bill = 0;
createApp({
  env: { GEMINI_API_KEY: 'fixture' }, model: null,
  documentVision: async (image, mime, { workflow }) => {
    if (mime !== 'image/jpeg' || image.length < 1000) throw Error('expected encoded JPEG');
    if (workflow === 'pension') return { available: true, clear: true, document: {
      type: 'pension_notice', synthetic: true, reason: 'bank_verification', action: 'present_documents',
      subjectName: 'Synthetic only', office: 'secretariat', required: ['bank_record'] } };
    if (++bill === 2) return { available: true, clear: false };
    if (bill === 3) throw Error('injected provider outage');
    const fields = bill === 5
      ? { amount: 2350, units: 315, days: 30, energyCharge: 1804.5, arrears: 500, otherCharges: 10 }
      : { amount: 400, units: 110, days: 31, energyCharge: 349.5, arrears: 0, otherCharges: 15 };
    return { available: true, clear: true, document: { type: 'electricity_bill',
      bill: { provider: 'APEPDCL', fixedCharge: 35.5, ...fields } } };
  }
}).listen(Number(process.env.CAMERA_TEST_PORT), '127.0.0.1');
"""

FIXTURE = """
window.inputs = [];
window.spoken = [];
window.clashes = [];
window.screenMode = 'dark';
window.cameraRequests = [];
window.streams = [];
window.tracksStopped = () => streams.every(stream => stream.getTracks().every(track => track.readyState === 'ended'));
let speaking = false, listening = false;
Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class {
  constructor(text) { this.text = text; }
}});
Object.defineProperty(window, 'speechSynthesis', { value: {
  getVoices: () => ['en-IN','te-IN','hi-IN'].map(lang => ({ lang, localService: true })),
  cancel() { speaking = false; },
  speak(item) {
    if (listening) clashes.push('prompt during recognition');
    speaking = true;
    spoken.push(item.text);
    item.onstart?.();
    setTimeout(() => { speaking = false; item.onend?.(); }, 20);
  }
}});
window.SpeechRecognition = class {
  start() {
    if (speaking || !tracksStopped()) clashes.push('recognition during prompt or camera');
    listening = true;
    const transcript = inputs.shift();
    if (transcript) setTimeout(() => {
      this.onresult?.({results:[[{transcript}]]});
      this.onend?.();
    }, 40);
  }
  abort() { listening = false; }
};
Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {value: async constraints => {
  cameraRequests.push(constraints);
  if (screenMode === 'deny') throw new DOMException('fixture', 'NotAllowedError');
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 960;
  const c = canvas.getContext('2d');
  const stream = canvas.captureStream(15);
  streams.push(stream);
  const draw = () => {
    if (!stream.active) return;
    c.fillStyle = '#202020';
    c.fillRect(0,0,720,960);
    if (screenMode === 'sample') {
      const scale = Math.min(590 / sample.naturalWidth, 814 / sample.naturalHeight);
      const w = Math.round(sample.naturalWidth * scale), h = Math.round(sample.naturalHeight * scale);
      c.drawImage(sample, (720-w)/2, (960-h)/2, w, h);
    } else if (screenMode !== 'dark') {
      c.fillStyle = '#f8f8f8';
      c.fillRect(90,96,540,768);
      if (screenMode !== 'blank') {
        c.fillStyle = '#202020';
        for (let y = 160; y < 760; y += 48) {
          for (let x = 150; x < 520; x += 52) c.fillRect(x,y,40,12);
        }
      }
    }
    requestAnimationFrame(draw);
  };
  draw();
  return stream;
}});
"""

with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
origin = f"http://127.0.0.1:{port}"
env = dict(os.environ, CAMERA_TEST_PORT=str(port), GEMINI_API_KEY="", SARVAM_API_KEY="")
with subprocess.Popen(["node", "--input-type=module", "-e", SERVER], env=env) as server:
    try:
        for _ in range(50):
            try:
                with urlopen(origin + "/api/config", timeout=1):
                    break
            except OSError:
                time.sleep(.1)
        else:
            raise RuntimeError("Camera fixture server did not start")
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"), args=["--no-sandbox"])
            page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
            page.set_default_timeout(8000)
            page.add_init_script(FIXTURE)
            errors, uploads = [], []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("request", lambda r: uploads.append(r.headers.get("x-sahaya-consent")) if r.url.endswith("/api/vision") else None)
            el = lambda name: page.locator("#" + name)
            click = lambda name: el(name).click()

            page.goto(origin)
            page.evaluate("inputs.push('My electricity bill went up', 'take a photo')")
            click("orb")
            click("allowBrowser")
            expect(el("guidedStart")).to_be_visible()
            assert page.evaluate("cameraRequests.length") == 0
            page.evaluate("screenMode = 'deny'")
            click("guidedStart")
            expect(el("approvalDetails")).to_contain_text("permission was denied")
            expect(el("takePhoto")).to_be_visible()
            expect(el("approve")).to_be_visible()
            page.wait_for_function("spoken.some(x => x.includes('permission was denied'))")
            assert not uploads
            print("PASS: spoken camera shortcut, explicit access, denied permission and both fallback choices")

            page.evaluate("screenMode = 'dark'")
            click("guidedStart")
            expect(el("cameraHint")).to_contain_text("dark.")
            page.wait_for_function("spoken.some(x => x.includes('looks dark'))")
            page.evaluate("screenMode = 'blank'")
            expect(el("cameraHint")).to_contain_text("clear detail")
            click("cancelCamera")
            assert page.evaluate("tracksStopped()")
            assert not uploads
            print("PASS: real Chrome video and canvas on synthetic frames, spoken lighting and detail guidance, track release")

            expect(el("startBillCamera")).to_be_visible()
            click("startBillCamera")
            expect(el("snap")).to_be_enabled()
            assert not uploads and not el("approval").is_visible()
            print("PASS: one tap to guided local preview, no early upload")
            click("snap")
            expect(el("sendFrame")).to_be_visible()
            assert page.evaluate("tracksStopped()") and not uploads
            def sample(name):
                page.evaluate("""async name => {
                  window.sample = new Image();
                  sample.src = '/demo/rc9/' + name + '.png';
                  await sample.decode();
                  screenMode = 'sample';
                }""", name)

            sample("electricity-previous")
            click("retake")
            expect(el("sendFrame")).to_be_visible()
            assert page.evaluate("tracksStopped()") and not uploads
            assert page.evaluate("cameraRequests.every(r => !r.audio && r.video.facingMode.ideal === 'environment')")
            page.evaluate("document.getElementById('sendFrame').click(); document.getElementById('sendFrame').click()")
            expect(el("approvalDetails")).to_contain_text("₹400")
            assert uploads == ["photo"]
            assert "₹400" not in el("fields").text_content()
            page.evaluate("inputs.push('yes', 'confirm the previous bill')")
            click("approvalVoice")
            expect(el("approvalVoiceHint")).to_contain_text("confirm the previous bill")
            expect(el("approval")).to_be_visible()
            click("approvalVoice")
            expect(el("approval")).to_be_hidden()
            expect(el("fields")).to_contain_text("₹400", use_inner_text=False)
            print("PASS: manual, retake, auto capture, one consented JPEG, no early edit and explicit spoken approval")

            for count in [2, 3]:
                click("camera")
                click("guidedStart")
                expect(el("snap")).to_be_enabled()
                click("snap")
                click("sendFrame")
                expect(el("retryPhoto")).to_be_visible()
                if count == 2:
                    expect(el("reply")).to_contain_text("couldn’t read")
                else:
                    expect(el("reply")).to_contain_text("unavailable")
                expect(el("fields")).to_contain_text("₹400", use_inner_text=False)
                assert len(uploads) == count and page.evaluate("tracksStopped()")
            page.wait_for_function("spoken.some(x => x.includes('Try another photo'))")
            assert page.evaluate("clashes") == []
            click("retryPhoto")
            click("reject")
            print("PASS: unreadable photo and injected outage retain prior bill, speak retry and avoid microphone overlap")

            page.reload()
            click("orb")
            click("allowText")
            el("typed").fill("My pension stopped. I have a notice.")
            page.locator("#assist button").click()
            expect(el("route")).to_contain_text("Stopped pension")
            click("hide")
            click("camera")
            sample("pension-notice")
            click("guidedStart")
            expect(el("sendFrame")).to_be_visible()
            click("sendFrame")
            expect(el("approvalDetails")).to_contain_text("Bank details verification")
            click("approve")
            expect(el("fields")).to_contain_text("Bank details verification", use_inner_text=False)
            assert uploads == ["photo"] * 4
            assert page.evaluate("tracksStopped()")
            print("PASS: synthetic electricity and pension sample pages auto-captured on a dark canvas, injected review")

            click("camera")
            sample("unreadable-record")
            click("guidedStart")
            expect(el("snap")).to_be_enabled()
            page.wait_for_timeout(3000)
            expect(el("sendFrame")).to_be_hidden()
            click("cancelCamera")
            assert page.evaluate("tracksStopped()")
            print("PASS: unreadable sample stays manual")
            click("camera")
            click("guidedStart")
            expect(el("snap")).to_be_enabled()
            page.evaluate("window.dispatchEvent(new Event('pagehide'))")
            expect(el("guided")).to_be_hidden()
            assert page.evaluate("tracksStopped()") and len(uploads) == 4
            print("PASS: pagehide during preview releases tracks with no image upload")

            for lang, marker in [("te-IN", "వెలుతురు"), ("hi-IN", "रोशनी")]:
                with page.expect_response(lambda r: r.url.endswith("/api/session/language")):
                    el("language").select_option(lang)
                expect(page.locator("html")).to_have_attribute("lang", lang[:2])
                page.evaluate("screenMode = 'dark'")
                click("camera")
                click("guidedStart")
                expect(el("cameraHint")).to_contain_text(marker)
                page.wait_for_function("word => spoken.some(x => x.includes(word))", arg=marker)
                page.keyboard.press("Escape")
                expect(el("guided")).to_be_hidden()
                assert page.evaluate("tracksStopped()")
            assert len(uploads) == 4
            assert not errors, errors
            print("PASS: Telugu and Hindi instructions reached injected speech, Escape released all tracks")
            # Exercise one continuous foreground session through the real local
            # engine and DEMO service. Speech, camera frames and vision are fixtures.
            page.reload()
            el("language").select_option("en-IN")
            page.evaluate("inputs.push('Why is my electricity bill so high?')")
            click("orb")
            click("allowBrowser")
            expect(el("reply")).to_contain_text("take a photo")
            for slot, amount in [("previous", "400"), ("current", "2350")]:
                sample("electricity-" + slot)
                click("startBillCamera")
                expect(el("sendFrame")).to_be_visible()
                click("sendFrame")
                expect(el("approvalDetails")).to_contain_text("₹" + amount)
                page.evaluate("slot => inputs.push('confirm the ' + slot + ' bill')", slot)
                if slot == "current":
                    page.evaluate('''inputs.push("How many extra units?", "What are arrears?",
                        "Is the bill correct?", "Can you write the complaint for me?",
                        "review demo submission", "yes", "submit to demo service",
                        "submit to demo service", "check demo status", "pause")''')
                click("approvalVoice")
                expect(el("approval")).to_be_hidden()
                if slot == "previous":
                    expect(el("reply")).to_contain_text("this month’s bill")
            expect(el("startBillCamera")).to_be_hidden()
            expect(el("reply")).to_contain_text("demo service has your request", timeout=25000)
            expected = ["₹1950", "205 more units", "older balance", "billing error",
                        "draft is ready", "review the two", "Nothing new was sent",
                        "demo service received", "original reference", "Nothing was sent to the government"]
            replies = page.evaluate("spoken")
            cursor = 0
            for marker in expected:
                cursor = next(i + 1 for i in range(cursor, len(replies)) if marker in replies[i])
            assert el("receiptReference").text_content().startswith("DEMO-")
            expect(el("homeReceipt")).to_be_visible()
            expect(el("homeReceipt")).to_contain_text("No official submission")
            expect(el("homeReference")).to_have_text(el("receiptReference").text_content())
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            assert page.evaluate("clashes") == [] and page.evaluate("tracksStopped()")
            assert len(uploads) == 6 and not errors, errors
            print("PASS: continuous injected speech, two synthetic guided photos, follow-ups, review, no generic consent, DEMO send, duplicate and status without typing")
            browser.close()
    finally:
        server.terminate()
