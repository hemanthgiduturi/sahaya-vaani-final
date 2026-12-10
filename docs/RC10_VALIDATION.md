# RC10 stabilization evidence

RC9 rollback is `ebc19b0c4e7ae4d691e4d74ded6564cef4c1d8c2`. The two citizen journeys and government source-verification boundaries are unchanged in scope.

## What the handset established

The founder reported repeated HTTP 503 responses from Gemini 3.1 Flash-Lite, and a successful direct previous-bill extraction with Gemini 3.5 Flash-Lite in 2.875 seconds. RC9 imported and read both synthetic bills, calculated the ₹1,950 increase, prepared the draft and reviewed submission. Submission displayed “The demo service is unavailable. You can retry.” These are RC9 observations. The original handset filesystem path, errno and storage type were unavailable for this investigation.

## Receipt investigation and repair

The RC9 submit logic validates the revision, amounts, total, provider, session identifier and fingerprint. An invalid or expired review is rejected before storage. Inside the store, directory preparation, writes, file sync, hard-link publication, readback and cleanup could all produce the same generic message. In an isolated copy of RC9, an injected `EPERM` at the hard-link syscall reproduced the exact message for the valid ₹400/₹2,350 request. The same request succeeded when the syscall was restored. The Cloud filesystem probe supported hard links. The handset root cause is unconfirmed.

RC10 writes a private staging directory with a synced receipt, then atomically renames that directory within the same filesystem. A completed receipt directory is non-empty. A competing writer cannot replace it and returns the winner’s receipt. The ledger directory is synced before acknowledgement. Partial staging data is never returned as a receipt. Reference derivation and revision-bound approval still apply. Existing RC9 JSON records remain readable. The disposable Termux probe checks both operations at the chosen storage location.

Storage diagnostics expose a safe operation and category, such as `publish/storage_permission`, `sync/storage_unsupported` or `validate/invalid_receipt_request`. The UI offers a corrective action without exposing a raw filesystem path, request identifiers or provider response. If the phone reports a storage error, record the two probe lines and the UI code. Use a writable private Termux directory.

## Provider and language evidence

- Independent configuration and mocked REST checks cover conversation and vision, transient 503 recovery, retry limits, provider backoff, cancellation and preservation of approved facts.
- Both workflows passed controlled API checks in English, Telugu and Hindi. Document extraction and model interpretations were injected. Spoken approval phrases were supplied as text.
- Chromium verified the English default, localized Telugu consent, Hindi controls, continued case facts after language switching, two document workflows, offline viewing and simulated audio playback. The English and Telugu provider voice contracts were exercised with injected responses. The downloaded Sarvam SDK lists the English conversational speaker IDs used in the audition.
- The full suite passed 165 tests, with zero failures or skips. All 146 RC9 regression cases were retained. Existing expectations changed for the candidate label and model ID, the new receipt path and exact spoken currency rendering. Legacy browser checks now select Telugu in the voice comparison and use the readable pension evidence label.
- The loopback Compose service used the Cloud proxy CA during dependency installation. Both the electricity receipt and the pension resume key survived a container restart.

RC10 still needs live Galaxy A15 camera and voice testing, a storage retry on the handset and fresh latency measurements. Current release testing did not use real Gemini or Sarvam requests. G1, G2 and G3 remain open.
