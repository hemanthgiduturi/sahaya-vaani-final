# Sahaya Vaani V4.0 — SV-001 / SV-002 starter baseline
Date: 2026-12-07. Status: proposed implementation baseline, not a completed product. The founder's 71-page notes are the design basis; knowledge.json separates sourced facts from prohibited inferences. G0 remains conditional.

## Product promise
A Telugu-speaking citizen can describe a missing NTR Bharosa pension, understand relevant evidence, receive a spoken explanation and prepare a citizen-confirmed next action without compulsory reading or typing within the app. Official channels retain control of eligibility, authentication, filing and resolution. Remote assistance and prepared visits are objectives, not guarantees.

## Functional requirements and acceptance evidence
| ID | Requirement | Acceptance check | Status in this package |
|---|---|---|---|
| FR01 | Open, greet, listen with permission | Actual Android foreground microphone test; clear pause/stop states | Not implemented |
| FR02 | Telugu/Tenglish natural speech | Diverse audio samples; measure semantic field accuracy and latency | Not implemented |
| FR03 | Stateful questions | Multiple fields in one turn; ask only missing fields; handle unknown | Structured reference module tested |
| FR04 | Corrections | Update one field and revoke stale confirmation | Structured reference module tested |
| FR05 | Camera and spoken guidance | Blurry/wrong/partial photo recovery; consent before upload; read back critical fields | Not implemented |
| FR06 | Civic knowledge | Versioned source references; no unverified cause or entitlement | Initial knowledge ledger and conservative routing tested |
| FR07 | Remote assistance | Explain 1902 and PGRS, require user action; no fake submission | Routing only tested |
| FR08 | Prepared visit | Explicit document instruction read back; advise verification of office before travel | Candidate route only tested |
| FR09 | Uncertainty | Unknown or unclear facts lead to clarification | Structured reference module tested |
| FR10 | Confirm and prepare | Bilingual draft only after current revision confirmed; distinguish draft from official registration | Structured reference module tested |
| FR11 | Speak output | Spoken summary and correction prompts, no mandatory reading | Not implemented |
| FR12 | Offline continuity | Reload/airplane-mode test, preserve data with consent; never claim offline ASR without testing | JSON round-trip only; no browser persistence implemented |
| FR13 | Privacy | No collection of OTP/full Aadhaar/bank data in core state; upstream upload consent, deletion, redaction, storage checks | Bounded field validation tested; full controls not implemented |
| FR14 | Follow-up | Save case with permission; separately verify acknowledgement; do not invent official status | Not implemented |
| FR15 | Reproducibility | Clean Docker Compose launch on separate machine; documented credentials/config | Not implemented in this package |

## Conversation and case-state contract
Adapters convert speech and document input to bounded, validated field patches. The pure engine receives enums and a missed-month count (1–12 or unknown; longer/unclear cases need expanded model or official verification). It never receives free text, photos or identifiers. Do not encode uncertainty as a guessed value. An unknown answer is different from a missing answer. Critical corrections reset confirmation. Document changes invalidate prior readback evidence. An OCR adapter must never mark `document_readback_confirmed` without actual citizen confirmation, and that flag does not establish authenticity.

Core fields: pension type, reported missed months, previous payment, notice availability, notice instruction, office named, evidence level, preference. A production adapter must additionally handle specific month/year references, correction ambiguity, beneficiary vs representative, locality if necessary, contradictory facts, consent and document evidence provenance. Do not add unnecessary Aadhaar/bank/OTP collection. A production draft must include necessary citizen-approved details and actual verified evidence; this starter intentionally produces a minimal general representation without personal data.

## Routes and outcomes
- Collect information: next missing field; allow unknown or skip where appropriate.
- Remote grievance assistance: prepare draft, explain 1902/PGRS and hand off under citizen control. Remote filing and resolution not guaranteed.
- Prepared visit candidate: only when a citizen-confirmed notice readback names a supported office. Confirm validity/current requirements before travel. Do not promise that an office visit is necessary or sufficient.
- Verify first: clarify missing evidence or uncertainty; use official channels. Never diagnose a stop code from a bill or passbook.
- All routes remain `not_submitted`. No official API, receipt or status integration exists here.

## Next engineering gate
Get the actual existing V3.2.2 source (ZIP or accessible repository). Run existing tests and inventory voice, camera and service architecture before deciding integration. Then build and test speech adapters (permission, turn-taking, interruption, corrections), camera adapter (consent and extraction), and local persistence. Verify on the actual Android target. Add 12 mixed-language audio cases, camera and offline browser tests, fair comparison, and eventual uncoached citizen testing. Do not count these as passed yet. Record actual Wispr Flow usage and check finale rules separately.
