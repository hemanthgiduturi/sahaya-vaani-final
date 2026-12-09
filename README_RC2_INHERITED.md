# Sahaya Vaani V4.0 RC2 — development checkpoint

This is an independent extension of the pension-only RC1, not a finished field-ready product. Neither the original ZIP nor Round 2 GitHub branch has been changed. Confirm organizer rules before incorporating pre-finale code into the competition submission.

## Quick phone test (no API keys, no npm installation)
If you have Termux on Android, download and extract the RC2 ZIP into Termux's home directory. Install Node.js and unzip if needed. In Termux:

```sh
termux-setup-storage
pkg install nodejs-lts unzip
mkdir -p ~/sahaya-v4-rc2
unzip ~/storage/downloads/Sahaya_Vaani_V4_0_RC2.zip -d ~/sahaya-v4-rc2
cd ~/sahaya-v4-rc2/sahaya-vaani-v4
node preview.mjs
```
Open Chrome at http://127.0.0.1:8091/ while Termux runs. If a different ZIP filename was saved, adjust the unzip command. Localhost is normally a secure browser context, but microphone recognition and TTS availability vary. Grant permissions only if comfortable; use fictional data. This preview uses no cloud API keys and is bound to loopback only. It does not process camera images or generate QR codes. Browser speech may itself use a network provider. The user may use the hidden Case & Judge View assisted text input to isolate engine behavior when speech is unavailable.

### Electricity test
Start a fresh case. Speak naturally or enter these test utterances one at a time (limited fallback understands these exact numeric patterns):
1. `electricity bill`
2. `450`
3. `1800`
4. `1800 కాదు 1850`
5. `100`
6. `105`
7. `yes`

Expected: previous bill 450, current bill 1850, amount difference 1400, units difference 5; no confirmed cause; a bilingual billing-review draft, not submitted. No claim of legitimate or erroneous bill. The citizen can also decline preparation. A bill can be reported verbally when OCR is unavailable. To test pension, use the new-case control in the hidden drawer, then `old age pension`, `2 months`, `వచ్చింది`, `లేదు`, `phone`, `అవును`.

## Full provider-backed server (experimental, unverified live)
See the inherited README_RC1_INHERITED.md for Express, Docker, provider configuration, privacy and limitations. Use Node 22 or newer. `npm install`, `npm start` or `docker compose up --build`. Configure API keys privately in the environment (or `node --env-file=.env server.mjs` with a local .env). Never commit or paste keys into chats. Provider model IDs and actual API contracts inherited from RC1 must be rechecked; no live cloud calls have been made in RC2. Server dependencies and Docker startup have not been validated here. This is not safe for public deployment with live secrets until authentication, HTTPS proxy-origin behavior, abuse controls and privacy are reviewed.

## What changed
- Automatic initial routing between electricity billing and interrupted pension, not a category menu. Unsupported intents are honestly redirected. No water workflow in this separate RC build.
- Electricity engine compares reported and citizen-confirmed document-readback bill amounts, units, days, arrears, and other charges. Numerical calculations are deterministic. No tariff correctness or actual meter defect certification. Unknowns explicitly permitted. Conflicting values block the draft. A citizen may still request review even if consumption increased.
- Cloud electricity extraction adapter returns bounded numeric fields, with citizen selection of bill period and explicit readback confirmation before use. Mock provider tests only.
- Numeric correction of an unambiguous earlier value does not overwrite the current pending question. Ambiguous numeric correction is not guessed by the deterministic parser.
- Hidden Judge View contains basic English electricity explanations, structured evidence and pension draft/summary (NOT full live English translation).
- Inherited PWA and pension engine, saved case, optional print, and device/browser voice fallback. Silence threshold in cloud recorder increased to 2.5 seconds; actual speech UX remains untested.
- Local-only dependency-free preview to minimize setup on a phone. Added start-new-case control. PWA cache version changed.

## Test evidence
- `npm test`: 87 passed, 0 failed (64 original + 23 new). See test-results.txt. Tests include deterministic and mocked provider cases, not real OCR/ASR quality.
- Actual localhost HTTP smoke: main screen, preview config, electricity correction and draft, pension draft and five PWA assets passed. See http-smoke-results.txt.
- JavaScript syntax checks passed. Android voice, camera, storage recovery, print and actual browser rendering not yet verified. Old browser-results-RC1.txt is from RC1, not RC2; no browser pass claimed.

## Still missing or incomplete
- Complete live Telugu voice journey, natural interruptions, phone microphone permissions, spoken camera consent, spoken fallback for OS dialogs, and no-reading usability verification. The current camera uses a browser confirmation and a physical camera control. Full voice-only is a target, not achieved. No full live English transcript.
- Correct DISCOM routing, tariff rule verification, actual pension checklist verification, and refreshed official knowledge; inherited pension references are not certified current. No public launch or sensitive documents.
- Electricity evidence comparison is not a full billing audit: meter IDs, dates, tariff slabs, payments, service identifiers, and precise dispute requirements still need design and verification. Use only fictional data.
- Government sandbox submission, demonstration acknowledgement and follow-up status tracking are not yet implemented. All drafts are NOT SUBMITTED. No real government API.
- Robust multi-case memory, true offline speech or OCR, field testing, citizen trust evidence, and final compliance checks remain open. Local storage is not app-encrypted. Key-free mode is deliberately limited.
- Exact pre-work permission and prize eligibility requirements are organizer decisions.

Next gate: run key-free preview on the actual phone, test voice and accessibility, then choose/configure validated cloud providers and verify camera using synthetic documents. Do not claim the checkpoint is a field-ready release.
