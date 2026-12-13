# RC12 | Electricity Zero Visit release gate

**Engineering candidate. Live acceptance is open.** Use only the synthetic demonstration pages. A receipt proves a local DEMO operation. No government complaint is filed. The presenter's first line should make this explicit.

## Strict mentor scorecard

These are provisional engineering evidence scores. The four maxima come from the mentors. The breakdown within each category is our own judgement. Unknowns receive no credit.

| Criterion | Score | Evidence and withheld credit |
|---|---:|---|
| Build depth | 38/50 | Custom evidence comparison, amount validation, source restrictions, revision control, bilingual drafts, durable idempotent DEMO receipts, the second pension workflow, camera checks and privacy controls have regression coverage. Withhold 12 for unverified live model accuracy, restricted official guidance and limited generalization beyond the tested evidence. |
| Live reliability | 5/20 | Credit for repeatable local receipt persistence, failure handling and recovery under controlled faults. Withhold 15 for the untested handset, venue network, API availability, Android playback and end-to-end timing. |
| Voice-first flow | 9/15 | Simulated foreground listening, two explicit photo confirmations, draft review, spoken refusal and DEMO commands work without typing. Withhold 6 for required taps, strict command recognition and untested real speech and interruptions. |
| User fit for voice | 7/15 | Tested localized prompts, spoken numerical explanations, guided retry and a visible receipt address concrete barriers. Withhold 8 for absent independent trials with target citizens, noisy-room testing and screen-reader evidence. |
| **Total** | **59/100** | **Controlled evidence only. This is neither an official score nor a prize prediction.** |

RC7 handset speech, RC9 image imports and RC10 storage probes are historical evidence. None proves this release works live. G1, G2 and G3 remain open. [Install beside RC11](RC12_INSTALL.md) and keep the rollback device warm.

## Before taking the stage

- Start the loopback server, open `http://127.0.0.1:8112/api/config`, and check release RC12 and the three enabled provider flags. Flags indicate configuration only. Make a **real** microphone turn and verify that speech returns automatically. Use a fresh session for judging.
- Put pages 1 and 2 from the [synthetic packet](../public/demo/rc9/printable-evidence.pdf) flat on a dark surface. Have [previous](../public/demo/rc9/electricity-previous.png) and [current](../public/demo/rc9/electricity-current.png) images in Downloads as a fallback. No real personal records. Close notifications and keep the server running.
- Rehearse the full path below twice. Record device, time, successful turns, wrong values, missing audio, manual recoveries and receipt status. Export timing diagnostics without citizen text or audio. Stop if a consequential action occurs without explicit authorization, if approval survives a correction, or if an unconfirmed value is used. Switch to the last rehearsed version if the new build fails. Do not claim handset acceptance from automation.

## English-first rehearsal

1. Tap the voice button and approve cloud speech. Say **“Why has my electricity bill gone up so much? I can’t read it.”** Expect a comparison offer and a way to show a bill. No category menu or typing.
2. Tap **Start guided camera** or say **“Take a photo”** and choose guided capture. Allow the camera. Briefly shade the page, then improve the light. Expect appropriate guidance, or use manual capture. Only the selected frame should be sent after **Send photo to Gemini**. Listen to the details, tap **Confirm by voice** and say **“Confirm the previous bill.”** Repeat with the second page and **“Confirm the current bill.”** Reject inaccurate readbacks and retake. Never talk over playback.
3. Expect ₹400 to ₹2,350, an increase of ₹1,950. Usage rises from 110 to 315 units across 31 and 30 days. Energy charges increase ₹1,455, arrears increase ₹500, fixed charges remain ₹35.50, and other charges decrease ₹5. If a component is unreadable, confirm the unknown or retake. A matching sum does not establish that the bill is correct.
4. Interrupt the script with **“What are arrears?”**, **“Did they charge me twice?”** or **“Was the period longer?”** Expect a direct answer using the current evidence. Ask which month the balance came from and whether a payment was credited through the official provider contact. The app cannot confirm a duplicate charge.
5. In rehearsal, say **“Actually my current bill was 2,300 rupees.”** Expect both ₹2,300 and the photo’s ₹2,350. Drafting must stay blocked. Correct with **“My current bill is 2,350 rupees.”** Expect the original difference. The citizen can request official review even if the app lacks a document or verified channel.
6. Say **“Prepare the draft”** then **“Review demo submission.”** Check the amounts and bilingual request. **“Yes”** must produce no receipt. **“No, don’t send anything”** must cancel the review. Review again and say **“Submit to demo service.”** Expect a visible DEMO reference and spoken confirmation that nothing went to the government.
7. Repeat the explicit submission and verify the identical reference. Say **“Check demo status.”** For a later lookup, say **“Save my case”** and explicitly approve the local copy. After restart use the same origin and storage folder, start a session and say **“Check saved demo status.”**
8. Outside the short pitch, test **“Could you switch to Telugu?”** and **“Could you switch to Hindi?”** with the same evidence. Check one failed photo retry, a deliberate pause, and a pension notice with a mismatched and corrected bank record. No eligibility or restoration promise.

## Short pitch and emergency recovery

**Opening** — “What if you couldn’t read your bill and had nobody to help? I’ll show you how Sahaya Vaani reads it, checks what changed and prepares a request. Government delivery is simulated.”

**Show** — Use the first four steps with one unscripted question. Show the draft, refusal of a simple yes, explicit submission and DEMO receipt. Do corrections and persistence live only if time permits. Keep pension ready as a second example on request.

**Engineering answer** — “Sarvam handles speech. Gemini interprets a turn or reads the chosen picture. Our code checks the evidence, calculates each change, flags conflicts, controls consent and issues one persistent demo receipt per reviewed request.” See the [architecture and diagrams](RC11_ARCHITECTURE.md). Scaling through service definitions is a proposal. Today there are two services.

| Symptom | Immediate response |
|---|---|
| Camera denied or slow | Use the native camera or file chooser with the same synthetic page. A chosen file goes to Gemini. Announce the fallback. |
| Unreadable or wrong extraction | Reject and retry once. If vision remains down, report the two amounts by voice. Do not attribute reported values or charges to a scan. |
| Model or audio unavailable | Pause, check connectivity, then resume or use Read last reply. Disclose limited mode. Assisted text can demonstrate the deterministic engine only. |
| DEMO send fails or response is lost | Check status before retrying the same reviewed request. Keep the same session and data folder. Never announce success without a receipt. |
| Candidate unstable | Return to the previously rehearsed RC11 window on port 8111. Start a fresh synthetic case. Never move a receipt or reuse approvals across installations. |

## Evidence boundaries

The regression command is `npm test`. RC11 had 179 checks. The 16 new checks in `rc12.test.mjs` cover topical questions, language, missing evidence, calculations, release of review, revision scope, provider failure and recovery. Only version expectations changed in the existing Node tests. Chromium scripts use synthetic inputs, injected speech or vision, and actual local application routes. The extended camera script exercises a continuous browser voice session including a duplicate and status lookup. No phone camera, live microphone, cloud provider or actual government endpoint is exercised by those scripts.
