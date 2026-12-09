# Sahaya Vaani V4.0 RC5 — development checkpoint

Round 2 baseline remains unchanged. RC5 extends RC4 with targeted parsing and speech diagnostics fixes. Usual bill and actual previous bill are separate until confirmed. Case & Judge View displays the temporary redacted last recognized input and the last input/output provider; opening the drawer pauses the microphone. This is not a production-ready or final competition release.

## Phone: key-free preview
```sh
mkdir -p ~/sahaya-v4-rc5
unzip ~/storage/downloads/Sahaya_Vaani_V4_0_RC5.zip -d ~/sahaya-v4-rc5
cd ~/sahaya-v4-rc5/sahaya-vaani-v4
PREVIEW_PORT=8095 node preview.mjs
```
Open http://127.0.0.1:8095/. Preview disables cloud keys by design.

## Phone: optional cloud voice (private local testing only)
From the extracted directory, in Termux bash:
```sh
npm install --omit=dev --no-audit --no-fund
read -rsp 'Sarvam API key: ' SARVAM_API_KEY; echo
export SARVAM_API_KEY
HOST=127.0.0.1 PORT=8095 node server.mjs
```
Open http://127.0.0.1:8095/. Keep the key private; never put it into public source or screenshots. After stopping the server, `unset SARVAM_API_KEY` clears the shell variable. A new terminal session requires setting it again. Optional voice-probe.mjs can test the TTS API using a fixed fictional greeting before running the server (`node voice-probe.mjs`). It creates sarvam-test.wav in the local folder. No private data is sent for the probe. Sarvam is configured for Telugu only in this checkpoint; standalone TTS call confirmed on participant phone; live app STT/TTS and Android voice still require verification. If configured voice fails, browser fallback may be used; inspect the hidden Case & Judge View for last input/output source. Internet and credits are needed. Use fictional cases only.

Optional Gemini key may enable extraction/vision, but is not required for Sarvam or main screen. Provider-backed features have not been live tested. Do not expose this server with keys publicly without authentication, rate limits, proxy and privacy review.

## Tests and Docker
`node --test` requires no third-party packages. `docker compose up --build` is the intended judge path (port 8080); Docker files retained, actual container startup not validated in this environment. `.env.example` lists placeholder variables; no real keys included. See RC5_STATUS.txt and test-results.txt. Previous RC1/RC2 documentation is historical, not current validation.

## Known limitations
Targeted intent rules, not unrestricted AI conversation; two workflows only, Round 2 broader routing is not re-integrated. No verified official submission, acknowledgement, or government integration. Camera uses optional Gemini, not live tested. No full multilingual or full-duplex voice claim. Key-free preview does not use Sarvam. Phone and citizen accessibility tests, deployment and competition compliance remain open.
