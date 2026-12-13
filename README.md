# Sahaya Vaani RC12

An English-first, multilingual civic assistant for electricity bill review and stopped pensions in Andhra Pradesh. English, Telugu and Hindi share the same case. Use the language picker, or say “Could you speak in Telugu?” or “Could you switch to Hindi?” Telugu voice remains Kavitha by default. English voice comparison offers Simran, Deven and Zarina for the current cloud session.

**Finale candidate · 13 December 2026**  
Zero visits wherever possible. One prepared visit whenever necessary.

- [Install beside RC11 on Android or Windows](docs/RC12_INSTALL.md). Port 8112 and an isolated data folder keep RC11 available.
- [Electricity rehearsal, go/no-go checks and emergency fallback](docs/RC12_GATE.md).
- [Architecture, voice and camera sequences, and service extension proposal](docs/RC11_ARCHITECTURE.md).
- [Earlier RC11 regression evidence and open gates](docs/RC11_VALIDATION.md).

## Start on an existing Node.js 22.8+ installation

```sh
npm ci --omit=dev --ignore-scripts --no-audit --no-fund
node eval/check-demo-storage.mjs
npm run preview
```

The default key-free preview runs at **http://127.0.0.1:8099/**. If RC10 is already there, use the side-by-side instructions above. Choose assisted text and try “My electricity bill went up. Last month it was 400 rupees and this month it is 2350 rupees.” Or try “My pension stopped. I have no notice.” Key-free mode cannot demonstrate cloud speech, live contextual understanding or photo extraction.

For a cloud session keep existing credentials server-side and use the [private install commands](docs/RC12_INSTALL.md). The configured model defaults to `gemini-3.5-flash-lite`. Conversation and vision have independent model and fallback settings in `.env.example`. They require provider access. Node reads environment variables at startup. Each eligible transient failure allows at most one retry within a total budget. No automatic public deployment or government connectivity is provided.

## Guided camera

Describe the problem first. In electricity, tap **Start guided camera** directly. In either journey say “take a photo” or tap the camera and select **Start guided camera**. Then allow camera access. Put a single synthetic page on a dark surface. Cues suggest better light, steadier hands or a clearer image. A sustained, well-framed preview can capture one still. You can also tap **Take photo now**. Retake, cancel or explicitly send the chosen image to Gemini. Confirm the extracted details separately. Manual file and phone-camera alternatives remain available.

## Practice and acceptance

- [English-first RC11 acceptance and demonstration](docs/RC11_FINALE.md). Full earlier [handset regression script](docs/RC10_ANDROID_ACCEPTANCE.md) applies with port 8112.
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

Compose serves a key-free app on host loopback port 8080 with a persistent named volume. Browser regressions in `eval/` are typed or use injected provider responses. The [RC11 validation notes](docs/RC11_VALIDATION.md) distinguish simulated inputs and device reports. The RC11 rollback point is `296e3e5bcc7c78f9c28851dace62ad6845b08b07`.
