# Sahaya Vaani RC10

An English-first, multilingual civic assistant for electricity bill review and stopped pensions in Andhra Pradesh. English, Telugu and Hindi share the same case. Use the language picker, or say “Could you speak in Telugu?” or “Could you switch to Hindi?” Telugu voice remains Kavitha by default. English voice comparison offers Simran, Deven and Zarina for the current cloud session.

## Samsung Galaxy A15 upgrade in Termux

Keep the RC9 installation and its data directory for rollback. Stop its server with Ctrl+C. Download `Sahaya_Vaani_RC10.zip` into Android Downloads. If needed, grant access with `termux-setup-storage` and run `pkg install nodejs-lts unzip`. Use Node 22.8 or later.

```sh
mkdir -p "$HOME/sahaya-releases"
cd "$HOME/sahaya-releases"
unzip -n "$HOME/storage/downloads/Sahaya_Vaani_RC10.zip"
cd sahaya-vaani-rc10
node --version
npm ci --omit=dev --ignore-scripts --no-audit --no-fund
export SAHAYA_DEMO_DIR="$HOME/.sahaya-vaani-rc10/data"
node eval/check-demo-storage.mjs
```

Keep `SAHAYA_DEMO_DIR` in private Termux storage under `$HOME`. The storage probe uses disposable synthetic files and reports RC9 hard-link support separately from RC10 receipt publication and reload. It never reads existing case files.

For a key-free check, run `npm run preview` and open **http://127.0.0.1:8099/** in Android Chrome. Choose **Use assisted text**. Try `My electricity bill went up. Last month it was 400 rupees, and this month it is 2350 rupees.` or `My pension stopped. I have no notice.` Stop preview with Ctrl+C before starting cloud mode.

### Start cloud mode on loopback

Use the existing credentials privately in the same Termux shell. The two model settings are independent. If Google reports that the candidate ID is unavailable, copy the exact model ID used for the successful direct extraction into `GEMINI_VISION_MODEL`. Use an account-enabled model that supports structured JSON for conversation.

```sh
if [ -z "${SARVAM_API_KEY:-}" ]; then
  read -rsp 'Existing Sarvam API key: ' SARVAM_API_KEY
  printf '\n'
fi
if [ -z "${GEMINI_API_KEY:-}" ]; then
  read -rsp 'Existing Gemini API key: ' GEMINI_API_KEY
  printf '\n'
fi
export SARVAM_API_KEY GEMINI_API_KEY
export GEMINI_CONVERSATION_MODEL='gemini-3.5-flash-lite'
export GEMINI_VISION_MODEL='gemini-3.5-flash-lite'
export GEMINI_CONVERSATION_FALLBACK_MODEL=''
export GEMINI_VISION_FALLBACK_MODEL=''
export SARVAM_TTS_MODEL='bulbul:v4-flash'
export SARVAM_TTS_SPEAKER_TE='kavitha_te_conversation'
export SARVAM_TTS_SPEAKER_HI='simran_hi_conversation'
export SARVAM_TTS_SPEAKER_EN='simran_en_conversation'
export SARVAM_TTS_PACE='1.00'
export SARVAM_TTS_PREPROCESS=true
HOST=127.0.0.1 PORT=8099 npm start
```

A fallback setting can name a second model already available to your account. When blank, one retry uses the primary model for a transient failure. Authentication, invalid input and a provider-requested backoff stop the attempt. Conversation has a 9-second total request budget and photo extraction has a 15-second budget. A failed photo can be retried with the same case open.

Open the loopback URL and choose **Allow cloud session**. Permit Chrome to use the microphone. Keep the tab in the foreground. For rollback, stop RC10 and restart the preserved RC9 folder on port 8098 with its own existing data directory. RC10 can read existing RC9 ledger records. Its new receipt format uses its own folder layout, so use the separate RC10 directory above.

## Practice and acceptance

- [English-first Android acceptance](docs/RC10_ANDROID_ACCEPTANCE.md) and [English demonstration walkthrough](docs/RC10_ENGLISH_DEMO.md).
- [Printable synthetic APEPDCL bills, meter and pension documents](public/demo/rc9/printable-evidence.pdf). Individual images are available in Case View.
- Photo upload and extracted-detail approval are separate. Use **Confirm by voice** or tap the review controls. Generic acknowledgements do not approve a photo or a DEMO submission.
- The DEMO service is local and has no government connection. Its ledger stores the reference, receipt time and minimal structured request fields. Audio, images, citizen identity and conversation text are excluded. Optional approved pension saves include an encrypted local resume copy.
- The [combined knowledge register](docs/RC9_KNOWLEDGE_REGISTER.md) records unverified rules and deliberately restricted claims.

## Engineering checks

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
docker compose up --build
```

Compose serves a key-free app on host loopback port 8080 with a persistent named volume. Browser regressions in `eval/` are typed or use injected provider responses. The [RC10 validation notes](docs/RC10_VALIDATION.md) separate those results from founder-reported RC9 handset observations.
