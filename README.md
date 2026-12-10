# Sahaya Vaani RC9

Private Android test candidate for high electricity bills and stopped pensions. RC9 combines APEPDCL bill review and demo-only complaint tracking with pension payment guidance, notice and supporting document review, and bilingual preparation for a visit when the reviewed notice asks for one. Kavitha remains the default Telugu voice.

## Upgrade on a Samsung Galaxy A15

Stop the earlier server with Ctrl+C. Keep its folder and data as a rollback copy. Save `Sahaya_Vaani_RC9.zip` to Android Downloads. Use Node 22.8 or later. If needed, grant Termux access using `termux-setup-storage` and install Node and unzip with `pkg install nodejs-lts unzip`.

```sh
mkdir -p "$HOME/sahaya-releases"
cd "$HOME/sahaya-releases"
unzip -n "$HOME/storage/downloads/Sahaya_Vaani_RC9.zip"
cd sahaya-vaani-rc9
node --version
npm ci --omit=dev --ignore-scripts --no-audit --no-fund
export SAHAYA_DEMO_DIR="$HOME/.sahaya-vaani-rc9/data"
```

Run `npm run preview` for a key-free check. Open **http://127.0.0.1:8098/** in Android Chrome and choose **Use assisted text**. For example, enter `Electricity bill. Last month 400. This month 1800.` or `My pension stopped. I have no notice.` Stop preview with Ctrl+C before starting cloud mode.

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
HOST=127.0.0.1 PORT=8098 npm start
```

Open the same loopback URL and choose **Allow cloud session**. Permit Chrome to use the microphone. To verify the full route, use the [Galaxy A15 acceptance script](docs/RC9_ANDROID_ACCEPTANCE.md). Keep the phone unlocked and the tab in the foreground. For rollback, stop RC9 and launch the preserved RC8 installation on port 8097 with its existing data directory.

### Demo data and official guidance

- [Download the nine-page synthetic electricity and pension kit](public/demo/rc9/printable-evidence.pdf). Individual images are available in Case and Judge View.
- Cloud activity sends authorised synthetic speech to Sarvam and case text to the configured Gemini service. Uploading a photo and approving its extracted details are separate actions. Use synthetic data for this release.
- The local demo ledger retains the reference, timestamp, DEMO status and minimal structured submission facts. It does not retain the image, conversation, citizen identity, or draft text. Copy the reference for later lookup or explicitly save a case copy in the PWA. Restarting on the same ledger directory preserves status.
- The [electricity source register](docs/ELECTRICITY_SOURCE_REGISTER.md) records primary-source access and applicability. Current official procedures, timelines and fees are gated until verified. The founder-audited FY 2026–27 LT-I(A) values are labelled as an energy-only reference. See the [combined knowledge register](docs/RC9_KNOWLEDGE_REGISTER.md). The app offers evidence-specific guidance and suggests using the official contact printed on the bill. The demo service is local and sends nothing to government or providers.

- Saving pension facts creates an encrypted resume copy in the browser after separate approval. Keep its data directory to retain the installation key across restarts. Photos and audio are not saved. Removing the browser copy removes the resume capsule.

### Engineering checks

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
docker compose up --build
```

Compose starts the key-free service on host loopback port 8080 and keeps the demo ledger in a named volume. Optional Chromium checks in `eval/` cover typed flows, voice integration with simulated inputs, and the photo-to-demo workflow with injected vision results. Actual Gemini extraction, natural voice and physical camera capture require Android acceptance evidence.
