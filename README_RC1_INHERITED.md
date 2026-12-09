# Sahaya Vaani V4.0 — independent release candidate
**One Tap. Just Talk.** Voice-native interrupted NTR Bharosa pension understanding and resolution assistance. This clean repo does not modify the previous V3.2.2 main branch. No government integration, confirmed diagnosis or pension restoration is claimed.

## Run locally (Node 22 or Docker)
```sh
cp .env.example .env # optional; blank keys are supported
# Edit .env locally, never commit keys.
docker compose up --build
# Open http://localhost:8080 on the host.
```
Or `npm install` then `node --env-file=.env server.mjs` (or `npm start` if using environment variables already). `npm test` runs the core and mocked provider tests without third-party packages. The Docker image needs network access to download the base image and npm packages. Dependency direct versions are pinned; a lockfile could not be generated here. Run `npm install` in a connected environment and commit the resulting lockfile before release.

For a phone, use an HTTPS deployment or secure local development tunnel with access control. Browser microphone/camera and service workers require a secure context (localhost works on the host). Compose intentionally binds to localhost only; do not publicly expose API-key-backed endpoints without authentication, rate limits and a privacy review. No public deployment is included.

## Keys and operation modes
- `GEMINI_API_KEY`: Gemini JSON extraction and image understanding, default `GEMINI_MODEL=gemini-3.8-flash`. Without key or on converse failure: limited, deterministic Telugu/Tenglish parser. No fake OCR. Vision is unavailable without cloud key.
- `SARVAM_API_KEY`: Saaras v4 REST codemix STT, Bulbul v3 REST TTS (`SARVAM_SPEAKER=shubh` by default). Cloud speech requires consent. If absent/unavailable, use browser SpeechRecognition/speechSynthesis where supported. Browser ASR may itself require network. Real speech quality and mixed language accuracy are not established. The browser may require an initial gesture/permissions; continuous turn-taking is enabled after consent, not background recording. Tap the orb to interrupt; spoken barge-in during audio playback is not implemented.
- No-key demo: consent, open drawer, use assisted text: `old age`, `2 months`, `వచ్చింది`, `లేదు`, `phone`, `అవును`. The core returns a bilingual remote-assistance draft. Use microphone if supported. No-key camera cannot interpret a document; verbal answers remain possible. No false government registration.
- With Gemini, camera button asks upload consent, lets user capture/select photo, returns proposed readback. Say `అవును` to approve; otherwise it is discarded. This does not authenticate the document. The app does not request Aadhaar or account numbers; use synthetic documents only during prototype demos.

## Files
- `engine.mjs`: deterministic case state, bounded fields, route selection and bilingual drafts; imports `knowledge.json`.
- `adapters.mjs`: fallback parser, provider request wrappers, explicit case/document confirmation, fixed spoken questions and readback.
- `server.mjs`: Express endpoints, bounded JSON, multer RAM-only uploads, QR generation, static assets. `/api/config`, `/api/converse`, `/api/vision`, `/api/stt`, `/api/tts`, `/api/qr`.
- `public/`: green PWA, case drawer, browser/sarvam audio turn manager, IndexedDB, service worker and local reassurance audio. QR contains limited non-identifying case metadata, not full sensitive documents.
- `engine.test.mjs`, `adapters.test.mjs`: original and expanded regression tests; `test-results.txt` is actual output.
- `eval/`: optional browser test harness, not production server. `python eval/browser-smoke.py` requires Playwright and Chromium. Its attempted run in the build environment was blocked by Chromium administrator policy; see `browser-results.txt`.
- `AUDIT.md`: acceptance status, caveats, and next verification gates.

## Architecture and evidence
The model may extract citizen-reported fields; it cannot decide routes or report submission. Case state is revisioned and confirmation invalidated by changes. Notice readback is not proof of authenticity or a confirmed stop reason. Sources are inherited from the starter and need periodic independent review; exact stop-code rules remain blocked. The three routes are remote assistance, prepared visit **candidate**, and verify first. There is no government submission API or queue.

The service worker caches the shell and local reassurance audio; IndexedDB saves confirmed case snapshots, draft and last reply after each completed turn. It does not store the raw transcript or photo. A lost in-flight turn may have to be repeated; zero data loss is not guaranteed. Offline new neural speech/OCR and live verification are not available. Resume is attempted after reconnect only if the session was active. Storage can fail/be cleared. Offline audio is an experimental local eSpeak Telugu recording, not a validated natural speaker.

Uploads stay in RAM on our server; original mutable buffers are overwritten in `finally`. JavaScript/HTTP/provider copies (e.g. Base64 and Blob) cannot be guaranteed erased. Provider data retention is outside our control. Regex redaction is best effort, not comprehensive PII detection. Local case data is not app-encrypted. No real sensitive documents until privacy review. Deleting local data does not delete provider history. Do not publish actual citizen data. The server is a local prototype, not production-secure or multi-user authenticated.

## Documentation sources for provider contract
- Gemini model evidence: https://discuss.ai.google.dev/t/gemini-3-7-flash-requests-are-answered-as-gemini-3-8-flash/187817
- Sarvam STT: https://docs.sarvam.ai/api-reference/speech-to-text/transcribe
- Sarvam TTS: https://docs.sarvam.ai/api-reference/text-to-speech/convert

## First run acceptance sequence
1. `npm install` or Docker build. Confirm app and `/api/config` work, then `npm test`.
2. Run the no-key sequence above; confirm route, bilingual draft, print and QR scan.
3. Configure keys locally, repeat with spoken mixed-language cases; verify latency and errors, camera clear/blurry/incomplete using synthetic examples.
4. Test pause/interruption, deny microphone, camera cancellation, offline and reload, resume and deletion on target Samsung phone via HTTPS.
5. Review source with Gemini, verify civic sources, document actual Wispr Flow usage and record actual outcomes. Do not present prototype as field validated.
