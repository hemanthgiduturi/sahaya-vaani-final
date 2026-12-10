"""Chromium test with simulated mic, media events, and provider responses."""
import base64
import io
import json
import os
import socket
import subprocess
import time
import wave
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
                with urlopen(origin + "/api/config", timeout=1):
                    break
            except OSError:
                time.sleep(0.1)
        else:
            raise RuntimeError("RC7 HTTP server failed to start")

        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(
                executable_path=os.environ.get("CHROMIUM", "/usr/bin/chromium"), args=["--no-sandbox"]
            )
            page = browser.new_page(viewport={"width": 390, "height": 844})
            page.add_init_script("""(() => {
              window.fixtureAudio = [];
              Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
                value: async () => ({getTracks: () => [{stop(){}}]})
              });
              window.AudioContext = class {
                state = 'suspended';
                destination = {};
                async resume() {
                  this.state = 'running';
                  window.fixtureAudio.push(navigator.userActivation.isActive ? 'gesture' : 'resume');
                }
                async close(){ this.state = 'closed'; }
                createAnalyser() {
                  let frame = 0;
                  return {fftSize: 8, getFloatTimeDomainData(samples){samples.fill(frame++ < 4 ? .05 : 0)}};
                }
                createMediaStreamSource(){ return {connect(){}}; }
                async decodeAudioData(){ return {}; }
                createBufferSource(){
                  return {
                    connect(){}, disconnect(){},
                    start(){ window.fixtureAudio.push('play'); setTimeout(() => this.onended?.(), 80); },
                    stop(){ window.fixtureAudio.push('stop'); }
                  };
                }
              };
              window.MediaRecorder = class {
                state = 'inactive';
                mimeType = 'audio/webm';
                start(){this.state = 'recording';}
                stop(){
                  this.state = 'inactive';
                  queueMicrotask(() => {
                    this.ondataavailable?.({data:new Blob([new Uint8Array([26,69,223,163,1])], {type:'audio/webm'})});
                    this.onstop?.();
                  });
                }
              };
            })();""")
            requests = {"stt": 0, "tts": 0, "audition": 0}
            stage = {"state": "ok", "ms": 40}
            page.route("**/api/config", lambda route: route.fulfill(json={
                "contextual": True, "sarvam": True, "vision": False, "release": "RC7"
            }))

            def speech_in(route):
                requests["stt"] += 1
                route.fulfill(json={"available": True, "stage": stage,
                    "text": "గత నెల కరెంట్ బిల్లు 400 వచ్చింది. ఈ నెల 1800 వచ్చింది."})

            def turn(route):
                response = route.fetch()
                route.fulfill(response=response, json={**response.json(), "modelStage": stage, "mode": "contextual"})

            def speech_out(route):
                requests["tts"] += 1
                route.fulfill(json={"available": True, "stage": stage, "audio": "UklGRg==",
                    "model": "bulbul:v3", "speaker": "priya"})

            def audition(route):
                requests["audition"] += 1
                assert route.request.post_data_json["voice"] == "kavitha"
                route.fulfill(json={"available": True, "stage": stage, "audio": "UklGRg==",
                    "model": "bulbul:v4-flash", "speaker": "kavitha_te_conversation"})

            page.route("**/api/stt", speech_in)
            page.route("**/api/converse", turn)
            page.route("**/api/tts", speech_out)
            page.route("**/api/tts/audition", audition)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(origin)
            page.locator("#orb").click()
            page.locator("#allowCloud").click()
            expect(page.locator("#voiceTiming")).to_contain_text("firstAudio: 1/1 timed successes", use_inner_text=False)
            expect(page.locator("#voiceTiming")).to_contain_text("playback: 1/1 timed successes", use_inner_text=False)
            page.locator("#handle").click()
            assert page.evaluate("fixtureAudio[0]") == "gesture"
            assert requests["stt"] == 1, requests
            assert requests["tts"] == 2, requests
            print("PASS: simulated automatic provider cascade unlocked on tap and recorded first audio and completion")
            page.locator("#review").click()
            page.wait_for_function("fixtureAudio.filter(x => x === 'play').length === 3")
            assert requests["tts"] == 2, requests
            page.locator("#advanced summary").click()
            page.locator("#auditionLanguage").select_option("te-IN")
            page.locator("#auditionVoice").select_option("kavitha")
            page.locator("#auditionPlay").click()
            expect(page.locator("#auditionStatus")).to_contain_text("kavitha_te_conversation")
            assert requests["audition"] == 1
            with page.expect_download() as download:
                page.locator("#exportTiming").click()
            with open(download.value.path(), encoding="utf-8") as result:
                report = json.load(result)
            assert report["automaticTurns"] == 1
            assert report["summary"]["firstAudio"]["succeeded"] == 1
            assert all("text" not in record and "audio" not in record for record in report["turns"])
            assert not errors, errors
            print("PASS: replay used cached audio, Telugu audition returned selected model, export excluded audio and text")
            pcm = io.BytesIO()
            with wave.open(pcm, "wb") as wav:
                wav.setparams((1, 2, 16000, 0, "NONE", "not compressed"))
                wav.writeframes(b"\0" * 16000)
            real = browser.new_page()
            real.goto(origin)
            real.evaluate("""async (sample) => {
              const { unlockAudio, playAudio } = await import('/voice.js');
              const button = document.createElement('button');
              button.textContent = 'Test WAV playback';
              document.body.append(button);
              button.onclick = async () => {
                unlockAudio();
                await new Promise(resolve => setTimeout(resolve, 300));
                const events = [];
                await playAudio(sample, new AbortController().signal, {
                  onStart: () => events.push('start'),
                  onEnd: () => events.push('end')
                });
                const controls = new AbortController();
                let completed = false;
                try {
                  await playAudio(sample, controls.signal, {
                    onStart: () => setTimeout(() => controls.abort(), 50),
                    onEnd: () => completed = true
                  });
                } catch (error) {
                  if (error.name === 'AbortError' && !completed) events.push('cancelled');
                }
                button.dataset.events = events.join(',');
              };
            }""", base64.b64encode(pcm.getvalue()).decode())
            real.get_by_text("Test WAV playback").click()
            expect(real.get_by_text("Test WAV playback")).to_have_attribute("data-events", "start,end,cancelled")
            print("PASS: Chromium decoded a synthetic WAV, emitted start/completion and cancelled a second playback")
            browser.close()
    finally:
        server.terminate()
