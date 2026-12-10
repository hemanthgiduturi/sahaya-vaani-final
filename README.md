# Sahaya Vaani RC8

Private Android test candidate for high electricity bills and stopped pensions. RC8 adds reviewable bill evidence, deterministic comparisons, bilingual grievance drafts, and a persistent demo-only submission journey. It uses the founder-approved Kavitha Telugu voice by default.

## Upgrade on a Samsung Galaxy A15

Stop RC7 with Ctrl+C. Keep the existing installation and its copy of the project. Download the current RC8 ZIP to Android Downloads, then run these commands in the same Termux shell. The separate APEPDCL folder preserves any previous RC8 installation. If Termux lacks storage access, run `termux-setup-storage` first. Node 22.8 or later is required.

```sh
mkdir -p "$HOME/sahaya-vaani-rc8-apepdcl"
cd "$HOME/sahaya-vaani-rc8-apepdcl"
unzip "$HOME/storage/downloads/Sahaya_Vaani_RC8.zip"
cd sahaya-vaani-rc8
node --version
npm ci --omit=dev --ignore-scripts --no-audit --no-fund
export SAHAYA_DEMO_DIR="$HOME/.sahaya-vaani-rc8/demo"
```

For a key-free check, run `npm run preview`, then open **http://127.0.0.1:8097/** in Android Chrome. Choose **Use assisted text**, and say or enter a synthetic concern such as `Electricity bill. Last month 400. This month 1800.` You can compare, draft and submit to the local DEMO service. Camera extraction and the contextual model need cloud access. Stop preview with Ctrl+C before starting cloud mode.

### Start cloud mode on loopback

Use the same Sarvam and Gemini credentials already exported in Termux and the exact Gemini 3.1 Flash-Lite model ID that worked on RC7. If they are unset, enter the existing values privately as shown here. Nobody needs to send a key in chat.

```sh
if [ -z "${SARVAM_API_KEY:-}" ]; then
  read -rsp 'Existing Sarvam API key: ' SARVAM_API_KEY
  printf '\n'
fi
if [ -z "${GEMINI_API_KEY:-}" ]; then
  read -rsp 'Existing Gemini API key: ' GEMINI_API_KEY
  printf '\n'
fi
if [ -z "${GEMINI_MODEL:-}" ]; then
  read -rp 'Your working Gemini 3.1 Flash-Lite model ID: ' GEMINI_MODEL
fi
export SARVAM_API_KEY GEMINI_API_KEY GEMINI_MODEL
export SARVAM_TTS_MODEL='bulbul:v4-flash'
export SARVAM_TTS_SPEAKER_TE='kavitha_te_conversation'
export SARVAM_TTS_SPEAKER_HI='simran_hi_conversation'
export SARVAM_TTS_SPEAKER_EN='simran_en_conversation'
export SARVAM_TTS_PACE='1.00'
export SARVAM_TTS_PREPROCESS=true
HOST=127.0.0.1 PORT=8097 npm start
```

Open the same loopback URL and choose **Allow cloud session**. Permit Chrome to use the microphone. To verify the full route, use the [Galaxy A15 acceptance script](docs/RC8_ANDROID_ACCEPTANCE.md). Keep the phone unlocked and the tab in the foreground. RC7's port 8096 remains available for rollback. Stop the server before changing versions. Use separate demo directories for different test runs if needed.

### Demo data and official guidance

- [Download the printable synthetic APEPDCL bill pair](public/demo/printable-bills.pdf). The PWA also offers previous, current and unreadable PNGs in Case and Judge View.
- Cloud activity sends authorised synthetic speech to Sarvam and case text to the configured Gemini service. Uploading a photo and approving its extracted details are separate actions. Use synthetic data for this release.
- The local demo ledger retains the reference, timestamp, DEMO status and minimal structured submission facts. It does not retain the image, conversation, citizen identity, or draft text. Copy the reference for later lookup or explicitly save a case copy in the PWA. Restarting on the same ledger directory preserves status.
- The [electricity source register](docs/ELECTRICITY_SOURCE_REGISTER.md) records primary-source access and applicability. Current official procedures, tariff rates, timelines and fees are gated until verified. The app offers evidence-specific guidance and suggests using the official contact printed on the bill. The demo service is local and sends nothing to government or providers.

### Engineering checks

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
docker compose up --build
```

Compose starts the key-free service on host loopback port 8080 and keeps the demo ledger in a named volume. Optional Chromium checks in `eval/` cover typed flows, voice integration with simulated inputs, and the photo-to-demo workflow with injected vision results. Actual Gemini extraction, natural voice and physical camera capture require Android acceptance evidence.
