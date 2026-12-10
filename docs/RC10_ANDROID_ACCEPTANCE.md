# RC10 English-first Android acceptance

Use the Galaxy A15, foreground Android Chrome and the [Termux commands](../README.md). Use only the [synthetic evidence kit](../public/demo/rc9/printable-evidence.pdf). Record the Git revision, Android and Chrome versions, model names, source of each photo, and the action taken for any failure. Do not share credentials or personal documents.

## Check storage and providers

1. Run `node eval/check-demo-storage.mjs` with the private data directory from the README. Record both lines. If investigating an older location, set `SAHAYA_DEMO_DIR` for that command only. The probe creates and removes a disposable folder and does not inspect old receipts.
2. Open **http://127.0.0.1:8099/** in a fresh Chrome tab. Confirm English on the opening screen, consent dialog, greeting and Case View. Start the cloud session and allow the microphone.
3. In **Advanced voice diagnostics → Voice comparison**, listen to the same sample in Simran, Deven and Zarina. Choose one and use **Use this English voice**. Verify the next automatic English turn uses it. Switch to Telugu and verify Kavitha. Test Hindi independently.
4. Confirm a spoken “Could you speak in Telugu?” and “Could you switch to Hindi?” change the interface and reply without resetting the case. Switch back through the language picker. Try an ambiguous amount correction and listen for a clarification in one language. Connect and disconnect the network once. Check that the case remains intact and that retry is offered. If the provider returns 503, capture the sanitized stage code from diagnostics.

## Electricity in English

1. Speak naturally about the increased bill. Open a photo review of the previous APEPDCL bill and say “Confirm the previous bill” after tapping **Confirm by voice**. Repeat for the current bill. Use an actual camera for one image and file import for the other. Test the tap alternative once.
2. Expect ₹400 and ₹2,350, an increase of ₹1,950. Ask what changed. Energy charges rose ₹1,455, arrears rose ₹500, other charges fell ₹5, and fixed charges were unchanged. The figures explain the printed increase. Ask how to check the arrears and expect guidance to compare the receipt and ask the provider to trace the credit.
3. Optionally add the meter evidence. Expect a possible discrepancy with a request to verify meter identity, reading date and register. Ask a tariff or deadline question. The energy-only reference is qualified. Fees, legal deadlines and eligibility remain unverified.
4. Say “Prepare the draft” and “Review demo submission.” Say “yes” and check that no receipt appears. Then say “Submit to demo service.” Expect a visible DEMO reference and timestamp. Say it again and confirm the reference is identical. Close and restart the same installation and check the receipt by its reference.
5. If submission fails, copy just the operation/code shown below the demo controls and the storage probe lines. Check a simulated corrected amount in a fresh case, for example ₹1,800 to ₹1,850, and confirm that a potentially truncated amount leaves ₹1,800 intact pending clarification.

## Pension in English

1. Give a natural account of a missing payment. Ask why before showing the notice. Expect the reason to stay unknown and remote clarification to be offered first.
2. Upload the notice and confirm its readback. Expect the documented bank verification issue, ward secretariat route, and relevant documents. Confirm that the notice asks for a visit and the app suggests confirming the need to travel first.
3. Review the household record, the mismatched bank record and the corrected bank record. Check that missing or mismatched evidence remains visible until reviewed. Try the unreadable page. Confirm that **Ready** applies to the paperwork.
4. Prepare and print the bilingual draft. Save with consent, start a new session, resume with consent, and verify the old draft stays inactive. Recheck that a remote route is offered when there is no reviewed visit instruction.

## Telugu and Hindi retests

Repeat the full electricity and pension sequences above, once per language. Choose the language before the test and keep that test’s speech in the same language except for one deliberate switch mid-case. In Telugu, try “గత నెల బిల్లు అని నిర్ధారించండి” and “ఈ నెల బిల్లు అని నిర్ధారించండి”. In Hindi, try “पिछला बिल की पुष्टि करें” and “इस महीने का बिल की पुष्टि करें”. Confirm a pension notice with “పత్రాన్ని నిర్ధారించండి” or “दस्तावेज़ की पुष्टि करें”. Retain the accessible tap alternative if recognition is unreliable.

| Gate | Required live evidence |
| --- | --- |
| G1 | Real microphone, contextual interpretation and automatic spoken reply. Verify correction, switching, interruption, replay, silence, errors and recovery. |
| G2 | Real bill extraction for both periods, correct comparison and explicit review and submission, then receipt lookup after Termux restart. |
| G3 | Real notice and supporting-record extraction, document mismatch and correction, readiness, print, save and resume. |

Export **Advanced voice diagnostics** for at least ten representative automatic spoken turns. Report attempted, completed and failed turns, median and slowest first audio. File import, replay, typed turns and injected provider responses are separate evidence. Record each gate as open until its full handset check passes.
