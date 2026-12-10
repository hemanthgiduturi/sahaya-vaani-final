# RC8 Android acceptance | electricity

Use Samsung Galaxy A15 and Android Chrome. Record candidate SHA, Chrome build, network, exact Gemini model ID, speech configuration, and whether the evidence is typed, a photo, or an actual camera capture. Start the private Termux server from the [upgrade instructions](../README.md). Bring the [printable bills](../public/demo/printable-bills.pdf) on paper or a second display for the camera exercise. On one phone, try importing the PNGs first.

## 1. Evidence and guidance

1. Start a cloud session. Say a natural Telugu concern about a high electricity bill. Check that the app identifies the billing case and offers to review the bills. Rephrase without repeating previously given facts.
2. Use the camera control or say “scan bill.” Approve the separate external-photo consent. Tap **Take a photo** and capture the printed previous bill. Check that Gemini reads APEPDCL, January 1–February 1, ₹400, 70 kWh, readings 4230→4300, and ₹0 arrears. Choose **Previous** and explicitly confirm the readback. Upload/import and check the current bill as **Current**.
3. The current fixture shows February 1–March 1, ₹1,800, 220 kWh, readings 4300→4520, and ₹500 arrears. Verify that the two periods, amounts, units, readings and charge fields remain separate, including the source labels. Capture a blurry photo or import the unreadable fixture and verify that it does not become accepted evidence. Cancel one consent to verify no upload.
4. Ask how much the bill changed. Expect ₹1,400. Ask what increased and what to do next. The synthetic components reconcile: energy +₹880, fixed unchanged, arrears +₹500, other +₹20. The app can highlight arrears and advise checking its underlying period/payment posting. It must leave the actual tariff and billing accuracy unconfirmed.
5. Ask about the applicable tariff, a complaint deadline and escalation. Look for a source-specific answer only if the source register has actually been completed and the source applies. With the shipped register, expect an honest unverified answer and guidance to check the official contact on the bill.
6. Try saying that the current amount was ₹1,850. In Case and Judge View, check **Current bill · your report** is ₹1,850 and **Current bill · confirmed photo** is ₹1,800. The conflict must prevent preparation or demo submission until resolved. Use a complete Telugu compound correction. Try a short ambiguous “50” correction and verify that it cannot overwrite the confirmed amount. Resolve the conflict explicitly or return to the synthetic amount. If the photos are in reversed date slots, re-confirm them in the correct slots.

## 2. Draft, simulated submission and receipt

7. After the second photo or after resolving a conflict, the app reads the comparison and offers to draft. Explicitly say `ముసాయిదా సిద్ధం చేయండి` or `prepare the draft`. Verify the bilingual draft has the provider, evidence and a specific request to check readings and charges. Ask a spontaneous question after preparation and confirm the existing draft remains available.
8. Say `డెమో అభ్యర్థనను సమీక్షించండి` or `review demo submission`. Hear the amounts and demo-only language. Say `సరే` or `yes` and verify nothing is sent. Try `పంపవద్దు` or `no` during review and verify the approval is cleared. Try sending after a correction or after more than five minutes without rereview. Each must remain unsent.
9. Review again and say `డెమో సేవకు పంపండి` or `submit to demo service`. Hear that the **demo service** received it. Record the actual **DEMO-…** reference and timestamp shown under Case and Judge View. Repeat the exact submission command and confirm the original reference returns. Query `డెమో స్థితి` or `check demo status` aloud in the active case.
10. Copy the reference, stop and restart the server with the same `SAHAYA_DEMO_DIR`, and start a new session. Paste the reference in **Demo submission and status**. Confirm the timestamp and DEMO status survive without revealing the previous conversation or case details. Check that a different arbitrary reference returns no record. No part of this flow files an official complaint.

## 3. Voice and release evidence

- Run ten representative automatic Telugu turns with Kavitha at pace 1.00 and preprocessing enabled. Include multi-fact intake, compound corrections, an interruption with the orb, useful follow-ups, and both silence and a mid-number pause. Use the existing RC7 diagnostic export. Keep the failed/cancelled records. Compare first-audio timing with the founder's RC7 baseline of 5.29 s median and 11.29 s slowest. Mean/median stage times for RC7 were not provided.
- Try one Hindi and one English query. Locale-specific speaker defaults apply. An unavailable provider should produce a bounded failure and leave the case intact. Repeat key-free with text to verify useful comparison and the local sandbox without any cloud service.
- Record live extraction separately from the simulated Chromium extraction test. Track field accuracy, incorrect or repeated questions, completion time, first-audio timing and manual actions. Camera permission, physical framing, TalkBack and naturalness require handset evidence.

G1 and full G2 stay open until handset evidence and official-source verification are attached. Sandbox status is simulated, and the backend storage and acknowledgement are real within that sandbox.
