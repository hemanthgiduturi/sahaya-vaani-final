# Sahaya Vaani RC6

A private Android test candidate for two civic journeys: high electricity bills and stopped pensions. RC6 remembers the active case, calculates bill differences, handles corrections and generates bilingual drafts. Drafts remain unsubmitted.

## Run on a Samsung Galaxy A15

Download and extract the RC6 source ZIP using Termux. Use an up-to-date Termux installation. Run these commands in its Bash shell.

```sh
pkg update
pkg install nodejs-lts unzip
termux-setup-storage
mkdir -p "$HOME/sahaya-vaani-rc6-test"
cd "$HOME/sahaya-vaani-rc6-test"
unzip "$HOME/storage/downloads/Sahaya_Vaani_RC6.zip"
cd sahaya-vaani-rc6
node --version
npm ci --omit=dev --ignore-scripts --no-audit --no-fund
```

Node 22.8 or newer is required. Keep the Termux service running during testing. Use a fresh test folder for each new ZIP.

### Key-free check

```sh
npm run preview
```

Open **http://127.0.0.1:8095/** in Android Chrome. Tap the orb and choose **Use assisted text**. Enter a synthetic concern such as `Electricity bill. Last month 400. This month 1800.` The mode is **Limited assistance**. Browser voice is a separate opt-in and may use a remote browser service. Stop the preview with Ctrl+C before starting the live provider session.

### Private test with existing authorised provider access

Use already-authorised accounts and remaining quota. Credentials are entered locally into the Termux Bash prompt and stay on the server process. Enter the model identifier exposed to your Gemini account, without the `models/` prefix.

```sh
read -rsp 'Existing Sarvam API key: ' SARVAM_API_KEY
printf '\n'
read -rsp 'Existing Gemini API key: ' GEMINI_API_KEY
printf '\n'
read -rp 'Available Gemini Flash model ID: ' GEMINI_MODEL
export SARVAM_API_KEY GEMINI_API_KEY GEMINI_MODEL
HOST=127.0.0.1 PORT=8095 npm start
```

Open the same loopback URL in Chrome, tap the orb, choose **Allow cloud session**, and allow Chrome to use the microphone. Keep the tab in the foreground, with the phone unlocked. The default Sarvam recognition setting detects language automatically. If detecting a short utterance fails, open the case drawer, set Telugu, Hindi or English, close the drawer, and resume. The drawer reports the input and output providers used and whether the most recent interpreted turn used the contextual model.

Stop with Ctrl+C and clear the shell variables when finished.

```sh
unset SARVAM_API_KEY GEMINI_API_KEY GEMINI_MODEL
```

The keyed app binds to loopback only. Test with fictional facts and synthetic evidence. Cloud transmission, photo analysis and local case saving have separate controls. **Delete session and saved copy** clears the local copy and attempts to discard the active backend session. The server expires inactive sessions after 25 minutes. Provider data retention is governed by the connected account.

### Provider notes

- **Sarvam.** The SDK verifies the contract for Saaras v4 REST `codemix` with auto-detection, and Bulbul v3 REST with Priya and Telugu/Hindi/English language codes. Bulbul v3 preserves RC5’s reported standalone voice configuration. Device audio format/playback, quota, latency and voice quality need live verification. [Sarvam SDK on PyPI](https://pypi.org/project/sarvamai/0.1.50/) · [Official SDK source](https://github.com/sarvamai/sarvam-python-sdk)
- **Contextual model.** The candidate uses Gemini Flash with structured JSON output and an account-selected model ID. The adapter validates proposals and the Node civic tools render factual results. Flash is the first choice to test for short multimodal turns, latency and cost. The Cloud audit verified the structured-output parameter in the official SDK. Exact model availability and account pricing remain unverified. [Google SDK](https://github.com/googleapis/python-genai) · [Model list](https://ai.google.dev/gemini-api/docs/models) · [Pricing](https://ai.google.dev/gemini-api/docs/pricing)
- To list authorised Flash model identifiers after exporting `GEMINI_API_KEY`, use the following optional read-only check. It prints model IDs and sends no case data.

```sh
node --input-type=module - <<'JS'
const key = process.env.GEMINI_API_KEY;
if (!key) throw Error('Set the key locally first.');
const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=100', {
  headers: { 'x-goog-api-key': key }, signal: AbortSignal.timeout(10000)
});
if (!r.ok) throw Error('Model list unavailable (HTTP ' + r.status + ').');
for (const model of (await r.json()).models ?? []) {
  if (/flash/i.test(model.name) && model.supportedGenerationMethods?.includes('generateContent')) {
    console.log(model.name.replace(/^models\//, ''));
  }
}
JS
```

[Samsung live test script](docs/G1_PHONE_TEST.md)

## Engineering

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
docker compose up --build
```

Compose starts the key-free service on host loopback port 8080. Run `python3 eval/browser-smoke-RC6.py` for the optional Chromium assisted-text smoke when Playwright is installed. The RC1 smoke and inherited docs are historical. Current test and gate status is in [Project status](docs/PROJECT_STATUS.md).
