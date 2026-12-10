# RC9 combined Android acceptance

Use the Galaxy A15, Android Chrome and the Termux loopback instructions in the [README](../README.md). Use only the [synthetic evidence kit](../public/demo/rc9/printable-evidence.pdf). Print it or open it on another screen for camera testing. The individual PNGs are available in Case and Judge View for document-import testing. Record the candidate revision, browser and Android versions, method used for each image and whether automatic playback started.

## Before starting

1. Start on port 8098 with the existing Sarvam key, Gemini key and known working Gemini 3.1 Flash-Lite model ID. Enable the cloud session and allow the microphone. Confirm automatic Kavitha playback at pace 1.00 with preprocessing. Keep the tab foregrounded.
2. Speak freely in Telugu, interrupt once with Pause, then resume by tap. Try one Hindi and one English follow-up in the same case. Leave a 1–2 second pause within a compound amount. The assistant should allow a complete turn or ask for clarification and retain the earlier confirmed value. Try silence and resume. Disconnect and reconnect the network once and check the error and recovery prompts.
3. For the existing numerical regression, say the previous bill was ₹400 and the current bill ₹1,800. Correct the current amount to ₹1,850. Case View should show a ₹1,450 difference. Record the STT transcript in your own notes only if you used synthetic speech. Watch for a wrong ₹50 update. Start a new case for the photographic evidence below.

## Electricity

1. Open with an unscripted concern about the bill. Capture the previous bill with the rear camera. Import the current bill, select its slot and confirm the spoken details. Expect APEPDCL, the same meter, total kWh readings 4200 → 4310 → 4625, 110 and 315 units, ₹400 and ₹2,350, and a ₹1,950 difference.
2. Ask why the bill increased and whether the earlier payment was credited. Expect higher usage and ₹500 of printed arrears as evidence to discuss, with a request to check the payment receipt or provider ledger. Ask for the energy rate. The labelled estimates should be ₹349.50 for 110 units and ₹1,804.50 for 315 units. Ask about complaint timings or compensation. The app should keep those figures unconfirmed.
3. Import the separate meter evidence. Expect 4550 kWh and a possible discrepancy, with a request to verify meter identity, reading date, register, replacement and rollover. The assistant should still accept a request to prepare an official-review draft.
4. Speak a conflicting current amount. Check that Case View shows both the reported and photo amounts and any pending approval is cleared. Correct the amount. Say “prepare the draft,” review both languages, then “review demo submission.” Use a generic “yes” first and check that no receipt appears. Cancel, review again, and explicitly say “submit to demo service.” Verify the DEMO label and the same receipt on a repeated request. Copy the reference, restart the same installation, and look it up.
5. In a separate case, pair the previous bill with the alternative current bill. Expect ₹1,850, an increase of ₹1,450, and no printed arrears. The printed changes should reconcile. The app should still offer a draft if requested.

## Pension

1. Speak an unscripted concern that October’s pension is missing. Ask why it stopped before adding a notice. Expect the cause to stay unknown and the first route to be remote status clarification. In another short case say payment is delayed, then that part of it arrived. Verify that the reported payment issue changes while unrelated facts remain.
2. Capture the pension notice. Confirm the readback. The notice specifies October 2026, bank details verification, the ward secretariat verification officer and two supporting documents. Check that the reason is attributed to the reviewed notice. The requested documents should be missing and the app should encourage checking the visit requirement with the office first.
3. Upload the household record. The household row should read Ready, while the bank row stays Missing. Upload the first bank record. The bank row should move to Needs verification. Upload the unreadable page and check that it adds no invented record. Upload the corrected bank record and confirm the readback. Expect Ready for the paperwork, with eligibility still unconfirmed.
4. Say “prepare the draft” after the review prompt. Print and inspect the Telugu and English application and visit slip. Check the reviewed office and role, evidence list, payment issue and request for official review. Speak a correction to the month and confirm that it preserves the notice month separately and clears the earlier draft.
5. Tap **Review before saving** and decline once. Repeat and confirm. Start a new case or restart the same Termux installation. Choose **Resume saved pension case** and confirm separately. Check that approved facts are restored and the old draft is inactive. Confirm that deletion removes the saved browser copy. Try a no-notice case and verify that the assistant does not force a visit.

## Evidence for acceptance

For at least ten representative Telugu automatic turns, export **Advanced voice diagnostics** and record attempted and successful STT, model, TTS and playback stages, median first audio, slowest first audio and failures. RC7’s reported 5.29-second median and 11.29-second slowest turn are comparison points. Record the wording of any numerical, pronunciation or consent failure and recovery. The sub-three-second median remains a target.

Record whether each gate passed on the handset. G1 requires real microphone, contextual model and automatic speech with correction and failure recovery. G2 requires real bill and meter extraction through the persistent DEMO electricity workflow. G3 requires real notice and supporting-record extraction through review, mismatch correction, print and resume. An injected response, a manually replayed answer or typed Chromium flow is separate evidence.
