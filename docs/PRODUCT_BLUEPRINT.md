# Master Product Blueprint

SAHAYA VAANI

Built through voice. Built for voice.

**Finale release baseline | Version 1.1 | 8 December 2026**

## Vision

Making government services accessible through every citizen’s voice. Citizens should not have to learn the language of technology or bureaucracy; technology should understand the citizen.

## Mission

Zero visits wherever possible.
One prepared visit whenever necessary.

## Product promise

A multilingual, voice-first civic companion that listens, understands, reads supporting evidence, explains verified procedures, prepares professional documents and guides citizens to the appropriate next action.

**Speak like a neighbour. Understand like an intelligent assistant. Document like a professional.**

## How to use this blueprint

This is the reference for design, development, acceptance testing, release decisions and the final demonstration. Compare every build against it. Do not expand scope unless a change directly improves one of the two flagship journeys.

Competition ambition: first prize; top 15 is a meaningful milestone, not a promised outcome. All requirements and targets below describe intended functionality unless supported by recorded test evidence. This is an internal product specification, not the official Round 3 scoring rubric.


---

# 01 / Competition requirements

Source basis: the original Round 1 and Round 2 requirements supplied by the founder in this conversation, plus the founder’s report that Round 3 continues the earlier work without separate special requirements. The latter is not independently verified here.

| Official emphasis / requirement | Sahaya Vaani response and evidence |
| --- | --- |
| R1 Idea: voice essential first; specific problem second | Hands-free civic journeys, two precise scenarios and a screen-free controlled test. |
| R1 Prompt: voice flow weighted most; then error handling and buildability | Live conversation, corrections, accents, noise, code-mixing, camera recovery; versioned implementation and repeatable tests. |
| R1 Impact: beneficiaries and change first; then measurement and risk | Concrete citizen outcomes, measurable controlled metrics, transparent assumptions and institutional risk. |
| R2: one core end-to-end flow; main task by speaking | Electricity is primary; pension proves the complementary visit pathway. Both use the same voice-first platform. |
| R2: public repository; Docker Compose; startup without keys | Public source, .env.example, no committed secrets, clean-machine startup and test logs. |
| R2: YouTube, public/unlisted, <=3 min; pitch PDF <=30 pages / 10 MB | Working demonstration and text-native deck covering problem, users, dependencies and launch plan. |
| R2: optional public live URL | Target a reachable HTTPS deployment matching the submitted build. Not a mandatory pass criterion. |
| Theme: built hands-free with Wispr Flow | Genuine dictated development prompts, corrections and recorded provenance. |

Round 3: preserve the submitted Round 2 release, show its evolution into a finished product, and follow any organiser directions on permissible pre-work and live building. Continuation does not by itself establish permission to complete everything before the venue.


---

# 02 / Problem, users and scope

## The genuine problem

People can know that their electricity bill is unusually high or that their pension has stopped without knowing what caused it, who is responsible, what evidence is needed, or how to act. Public service availability does not guarantee practical accessibility. Forms, unfamiliar terminology, document requirements and repeat visits can create dependence on others.

## Who we design for

- Citizens with limited literacy or digital proficiency: speak in everyday language, without needing to read, write or type.

- Ordinary smartphone users: a faster, less complicated way to understand and pursue a civic task.

- Blind and visually impaired citizens: a screen-independent design target; no claim of proven independent use without suitable user testing.

## Where and when

Initial focus: Andhra Pradesh; Telugu first, with Hindi and English and natural code-mixing. Electricity bills recur monthly; anomalous bills and pension interruptions arise when a problem occurs. The frequency of actual access barriers is not measured in this project.

## Exactly two flagship journeys

- Zero Visit: unexpected electricity bill, with remote complaint preparation, review, and simulated submission and status.

- One Prepared Visit: pension stopped, with a sample official response requiring in-person verification and a complete preparation plan.

## Explicit scope boundaries

Do not add a third flagship journey. Existing Round 2 features should be preserved in the archived release and checked for regressions where carried forward. No claim of nationwide service coverage, universal accessibility, or government approval. No citizen interviews or field study in this deadline-constrained phase; controlled validation only.


---

# 03 / Voice is the interface

Alexa is an interaction benchmark, not a claim that our phone app has the same hardware or always-on capabilities. The citizen should be able to speak naturally while doing an ordinary activity, without repeatedly touching the microphone.

## Mandatory behaviour within an active session

- Accessible launch and permission flow; spoken greeting after a permitted user activation if the browser requires it. Automatic listening after each response.

- Natural turn-taking, short conversational replies, pauses, interruptions and spoken stop, repeat, continue, correct and start-new-case commands.

- Understand intent from ordinary speech; do not ask for a category or department. Remember all confirmed facts; avoid asking the same question again.

- Support Telugu as the primary live demo; Hindi, English and mixed-language input are test targets. Handle regional expressions, numbers, hesitation and common speech-recognition errors.

- Use a real conversational model rather than fixed question/answer scripts. Use structured tools for calculations, rules, evidence and case transitions.

- After completion, respond to new questions or end naturally. Silence must not trigger endless repeats. Distinguish “yes” as acknowledgement from explicit approval for a consequential action.

## Failure handling

If speech is unclear, clarify only the missing field. If the citizen does not know, record unknown and offer an alternative. If the network or microphone fails, explain the cause when known, preserve progress and offer an accessible retry or fallback. Never treat uncertain audio as consent.

## Outside the initial target

Wake-word activation from another room with the app closed or the phone locked, background always-listening and guaranteed far-field recognition are future work. OS permissions, hardware, acoustics and privacy make those distinct from active-session hands-free use.


---

# 04 / Journey A — Zero Visit

**Scenario:** a fictional household paid Rs 400 for a previous month and receives a Rs 1,800 current bill. The citizen is unsure why. Both printed sample bills are marked DEMO / NOT AN OFFICIAL DOCUMENT.

| Step | Live product behaviour |
| --- | --- |
| 1. Listen | Citizen explains in their own words; recognise both amounts if stated and confirm only uncertainty. |
| 2. Collect evidence | Ask for bills if helpful; guide camera positioning or offer spoken details / accessible digital document alternative. |
| 3. Understand | Extract provider, amount, billing period, units, readings, arrears and charges where visible; read back critical fields. |
| 4. Compare | Calculate Rs 1,400 increase. Compare periods, consumption and charges; use verified tariffs only if applicable. Never declare a billing error without evidence. |
| 5. Triage | Explain a supported cause, or say what is missing. If citizen still wants review, respect that choice. Identify applicable authority and route. |
| 6. Prepare / review | Generate bilingual complaint from confirmed facts and evidence. Read summary aloud; allow correction; request explicit submission consent. |
| 7. Act | Send structured request to clearly identified government sandbox, validate payload, return real sandbox response and DEMO reference. |
| 8. Follow up | Read simulated acknowledgement aloud; store status with consent; support voice status query, next steps and separate real-channel guidance. |

## Pass condition

Complete the workflow from a fresh session without mandatory text entry or menus; use live camera extraction, correct calculation, evidence-aware triage, voice approval, sandbox acknowledgement and status lookup. Real government submission is not demonstrated. Remote resolution is a goal, not a guaranteed outcome.


---

# 05 / Journey B — One Prepared Visit

**Scenario:** a fictional pension beneficiary has missed payments and receives a clearly labelled sample notice requiring physical verification. Do not assume every interrupted pension requires an office visit.

| Step | Live product behaviour |
| --- | --- |
| 1. Listen | Citizen explains missed pension; remember duration and any details given. Ask only relevant questions. |
| 2. Read notice | Capture or import the sample notice; explain its plain-language meaning; distinguish what the notice states from unknown cause. |
| 3. Decide route | Check whether remote action is suitable. In this scenario, the notice explicitly requires in-person verification. Explain why. |
| 4. Prepare checklist | Use actual notice content and verified applicable requirements. Identify office, documents, purpose and any known appointment/fee/timeline; say unknown when not verified. |
| 5. Check documents | Inspect sample supporting documents individually; identify visible name/field mismatch, missing pages or unreadable image; never certify official authenticity. |
| 6. Resolve readiness | Explain what is missing and how to obtain or correct it. Do not mark ready while a critical item is missing. |
| 7. Produce action pack | Create bilingual officer-facing summary, checklist and counter slip. Read actionable guidance aloud; ask for confirmation and consent to save. |
| 8. Continue later | Recover saved case, replay preparation guidance, and accept post-visit updates; use sandbox only for simulated department responses. |

## Pass condition

Citizen understands where to go, why, what to carry, what to request and what remains unresolved. Demonstrate a missing/mismatched document and a corrected readiness state. One prepared visit means preparedness, not a guaranteed one-visit resolution.


---

# 06 / Intelligence and architecture

One application with replaceable providers and deterministic civic tools. The conversational model interprets and communicates; it does not get unchecked authority to invent facts or perform actions.

| Layer | Responsibility / acceptance |
| --- | --- |
| Voice input | Real microphone capture and speech recognition; Telugu, code-mixing, pauses and recognition diagnostics. |
| Conversation | Real model with recent conversation context and structured case state; answer new questions and call allowed tools. |
| Voice output | Natural Indian-language speech, streamed where feasible; control interruption and avoid microphone echo loops. |
| Document vision | Real camera/upload; quality checks, relevant field extraction, confidence and source provenance. |
| Civic knowledge | Versioned official-source references with jurisdiction, effective date, retrieval date and uncertainty; no invented rules. |
| Case / action engine | Deterministic math, validation, source conflict resolution, consent, draft versions and state transitions. |
| Integration adapter | Sandbox and future authorised production implementations behind a documented interface. |
| Persistence / UI | Minimal citizen view; consent-aware case recovery; optional English Judge Lens and safe diagnostic mode. |

## Provider decision

Initial candidate: Sarvam speech recognition and synthesis; evaluate its conversational model and a suitable multimodal provider. Compare actual Telugu comprehension, naturalness, latency, errors, cost, privacy and availability before selecting. The successful standalone Sarvam TTS test is not proof of the full voice loop.

Keep the existing deterministic engine as a safety layer. Separate the citizen interface from privileged operations and keep credentials only on the backend. No dependence on ChatGPT Plus as an API subscription.


---

# 07 / Accessibility and interface

## Screen-independent design

No essential instruction, decision, consent request or status may be communicated only visually. Give audible state cues, short spoken prompts, accessible control names, meaningful focus order, large touch targets, and Android TalkBack support. A user must always be able to stop listening or speaking.

## Camera should enhance access, not block it

- Offer voice-guided capture, document-edge and blur feedback, and auto-capture where reliable; never claim image quality is good if it is not.

- Offer an accessible digital document import or citizen-reported data pathway when appropriate. Unknown information remains unknown. Do not pretend a voice estimate replaces required documentary evidence.

- Do not require blind users to visually inspect framing, confirm text on screen or read a colour-coded status. Test camera guidance separately from no-camera paths.

## Visual language

Tricolour-inspired palette: restrained saffron accent, warm white/ivory background, navy text and voice orb, green success accents. Preserve strong contrast and readable typography. Do not imitate an official government identity or imply endorsement.

## Minimal citizen screen

One central voice control, clear listening/thinking/speaking state, camera, stop/pause and accessible exit. Optional transcript and document views. No compulsory categories, menus or dashboards. Judge Lens is separate and English-facing: translation, evidence, corrections, calculations, tool results and demo status; do not expose private information.

## Evidence standard

Founder performs controlled eyes-closed / screen-independent and TalkBack checks. These demonstrate tested interaction paths, not independent accessibility for all blind users. Field validation and testing with visually impaired citizens are deferred; report that limitation.


---

# 08 / Real work, simulated connectivity

**Real AI. Real voice. Real document intelligence. Real workflows. Simulated government connectivity.** The demo is a genuine running system, not a collection of hardcoded responses or prerecorded conversations.

## Sandbox contract

- Use a separate test service or clearly isolated backend route with a defined submission payload, validation, case ID, idempotency key, timestamp, acknowledgement and status endpoint.

- Require explicit citizen approval before simulated submission. Handle validation failures, duplicate requests, service errors and retry safely.

- Generate a receipt from the sandbox response, not a preloaded image. Persist and retrieve the same case status. Label the mode, spoken confirmation, receipt and reference number as simulated (for example DEMO-SV-...).

- Production adapter is disabled until authorised government access exists. Never show a sandbox acknowledgement as a government acknowledgement. “Submitted to demo service” is a valid state; “officially submitted” requires genuine evidence.

## Demo evidence kit

Create synthetic previous/current electricity bills; a second explainable-increase example; sample pension notice; matching and mismatched supporting documents; and one unreadable/incomplete example. Use fictional identifiers and prominent demo labels; no official seal or real personal information.

Use actual paper documents for live camera capture if printing is available, or clearly labelled display/import alternatives. Do not preload extraction answers. Generate the grievance, checklist and receipt at runtime.

## What integration-ready means

The adapter can be replaced without redesigning the citizen interface, subject to actual government API contracts, authentication, required fields, accessibility, consent and security reviews. It does not mean the product is authorised for public official submission or proven market-ready.


---

# 09 / Civic integrity and reliability

## Evidence rules

- Keep citizen-reported, document-extracted, calculated, verified-rule and official-response values distinct. Preserve source and timestamp; resolve conflicting critical values before final approval.

- Use Confirmed / Possible / Unknown internally. A photographed amount is evidence of printed content, not proof that the billed amount is valid. A missing pension credit is not proof of the reason.

- Use primary official material for procedural claims. Identify jurisdiction, version/date, source URL and limitations. Unknown deadlines, fees or required documents must remain unknown.

## Consent and security

- Explicit permission before external transmission, sensitive data saving or submission; no consent inferred from generic acknowledgements. Minimise data, redact logs, offer clear/delete case controls.

- Server-side API keys, .env.example placeholders, .gitignore, no credentials in browser bundle, repo, logs or demo recordings. HTTPS for deployed use; rate limits and error handling.

- No invented official outcomes, hidden charges, or fake receipts. No bypassing OTP, CAPTCHA, identity verification or official authentication.

## Recovery

Preserve case progress safely when connectivity fails, after consent. Use locally available calculations and cached guidance where tested. Cloud recognition, vision and model calls may need internet. Never promise fully offline AI or guaranteed voice availability.

## Release constraints

Key-free startup must work; show a clear “key not set” message for features requiring credentials. A labelled fallback may demonstrate local rules, not impersonate live AI. Document third-party outage and cost risks; use bounded retries, timeouts and a safe degraded mode.


---

# 10 / Roadmap and milestone gates

Work in this order; the dates are planning windows, not commitments or permission to do restricted pre-finale work. Stop and fix a failed gate before stacking more features. Preserve the Round 2 tag/release and RC5 backup.

| Gate / suggested window | Exit evidence required |
| --- | --- |
| G0 — Freeze / Dec 8 | Blueprint approved; exact scope, official rules, permitted pre-work and repository plan recorded. |
| G1 — RC6 / Dec 8–9 | Real contextual model + voice loop; corrections, unknowns, post-draft questions, stop/repeat. Device tests and diagnostics. |
| G2 — Electricity / Dec 9–10 | Real bill capture + comparison, verified guidance, bilingual draft, consent, sandbox receipt and status. |
| G3 — Pension / Dec 10 | Notice explanation, remote/visit decision, document checks, readiness and spoken officer pack. |
| G4 — Hardening / Dec 11 | Controlled noise, accents, interruption, network, screen-free, TalkBack, consent and conflict tests; fix critical defects. |
| G5 — Release / Dec 11–12 | Public repo, secret scan, Docker Compose clean start, deployment if feasible, versioned test report and recovery backup. |
| G6 — Finale / Dec 12–13 | Demo documents, genuine Wispr evidence, timed rehearsal, deck and video; on-site permitted build and submission. |

## Current starting point

RC5 is the latest development checkpoint discussed. Prior tests reported 101 passes, and Sarvam standalone TTS returned audio. The founder observed repeated questions in earlier device tests. Contextual LLM integration, end-to-end sandbox, actual camera and final Docker/deployment validation remain unproven. Re-run baseline tests before changes.

Next technical step after approval: inspect RC5, test the conversational provider and implement RC6 with a real structured tool-calling conversation loop. No more isolated phrase patches as the main intelligence strategy.


---

# 11 / Controlled acceptance test suite

No citizen interviews, surveys or field study before the finale. Use repeatable controlled cases in the room, real smartphone sessions, synthetic printed documents and varied test utterances. A second AI can audit code, not substitute for device tests.

| Group / minimum count | Representative tests |
| --- | --- |
| Voice & context / 10 | Two amounts in first utterance; correction; “unknown”; follow-up after draft; stop/repeat; long pause; interrupt; code-mixing; language switch; silence/no repeat. |
| Electricity / 8 | Live capture; amount comparison; units/charges; explainable increase; unexplained increase; evidence conflict; consent denied; sandbox receipt/status. |
| Pension / 8 | Notice capture; unknown reason; remote alternative; visit-required notice; missing doc; mismatch; corrected readiness; spoken action pack. |
| Robustness / 8 | Noise; hesitant speech; tested accent variants; misheard number; blurry image; network outage; mic permission failure; provider timeout. |
| Accessibility / 6 | Screen-independent voice flow A and B; TalkBack navigation; accessible capture/fallback; audible errors; accessible stop/privacy controls. |
| Security & release / 6 | No keys startup; no secret exposure; no unapproved submission; duplicate prevention; honest demo labelling; clean Docker startup. |

**Minimum planned cases: 46.** Target at least 90% pass overall and 100% pass of critical cases. Automated logic tests are additional evidence; real device voice/camera tests cannot be replaced by HTTP or mocked tests.

## Record for every case

Test ID, build version, device/provider, input and expected result, actual result, pass/fail, evidence link, criticality, and defect/retest status. Record time to action, number of repeated questions and mandatory text/navigation actions. No invented results.


---

# 12 / Internal 100-point readiness scorecard

This is a founder-defined evaluation, not a predicted judge score. Award points only with recorded evidence; score each row in proportion to demonstrated checks, with zero for an untested capability. Record actual score after each milestone.

| Dimension | Max | What earns full credit |
| --- | --- | --- |
| Natural voice and context | 25 | Active hands-free loop, real model, memory, natural Telugu, interruption and follow-up. |
| Two end-to-end journeys | 24 | 12 each: electricity remote action; pension verified visit preparation. |
| Robustness / error recovery | 12 | Noise, accents, code-mixing, misheard values, network and camera recovery. |
| Accessibility / simple UI | 10 | Screen-independent paths, TalkBack, spoken guidance and clear controls. |
| Civic evidence and safety | 8 | Verified procedures, source separation, accurate math, consent and honest status. |
| Engineering / reproducibility | 8 | Secure keys, stable backend, key-free startup, clean Docker, public repository. |
| Impact and measured evidence | 7 | Specific users, meaningful benefit, controlled measurements, honest risk. |
| Wispr / demo quality | 6 | Genuine voice-built evidence, coherent live presentation, required artifacts. |

## Release decision

**Target: 90/100 or higher AND all critical gates pass.** A score cannot compensate for failure of a critical gate: both core journeys work live by voice; consent and evidence integrity; no fake official submission; key-free Docker startup; no exposed secrets; required public repo/video/deck readiness; organiser compliance. Screen-independent supported flows must be tested; external official-channel barriers disclosed.

Below 90: prioritise evidence gaps and defects, not cosmetic feature count. No score yet assigned: final product evidence has not been collected. Record actual points / 100, blocked gates and release decision at each checkpoint.


---

# 13 / Demonstration and deliverables

## Three-minute video structure (proposed)

| Time | Show, not tell |
| --- | --- |
| 0:00–0:20 | Genuine Indian access problem; mission and voice-first premise. |
| 0:20–1:35 | Electricity: natural speech, live camera, bill comparison, correction, consent, DEMO receipt/status. |
| 1:35–2:25 | Pension: notice, missing/mismatched document, spoken readiness plan and officer pack. |
| 2:25–2:45 | Screen-independent interaction, controlled evidence and genuine Wispr development clip. |
| 2:45–3:00 | Impact, institutional limitation and closing tagline. |

Use English subtitles or a separate English Judge Lens. For a live demo, adapt to the time the organisers provide; exact finale pitch duration is not established. Prepare a reliable backup recording, but identify it as recorded if live execution fails.

## Submission checklist

- Public GitHub repo, kept public through Round 3; preserve prior release and tag the final build. README, dependency list, .env.example, reproducible tests, Dockerfile/Compose, and clear demo mode.

- Run docker compose up from a clean checkout without .env or keys; verify exposed port serves the main application. Termux is only a local development/testing environment.

- YouTube public/unlisted, maximum 3 minutes; shows real working product. Text-native PDF deck, <=30 pages and <=10 MB, covering problem/solution, users/market, dependencies/cost risks, go-to-market.

- Optional public HTTPS link, no login wall, same build as repo, reachable during evaluation. Secure any public AI endpoint with abuse controls and data safeguards.

## Wispr Flow development evidence

Dictate actual requirements, bug reports, prompts and fixes with Wispr Flow. Retain short authentic clips or logs tied to changes. Do not claim all development was hands-free unless evidence supports it; no bonus marks assumed.


---

# 14 / Impact, launch and risk

## What changes for people

Citizens can express problems naturally, understand documents, correct mistakes, prepare official-quality information and pursue next steps without navigating a complex interface. Remote action may save a visit; prepared visits may reduce repeat trips. Neither outcome is guaranteed.

## Measurable targets — not achieved results

- Zero mandatory typing, reading or category navigation within supported app journeys after accessible launch/permissions.

- At least 90% controlled acceptance pass rate; 100% critical safety cases pass; measure response latency, task completion time, unnecessary repeated questions and document accuracy.

- Future pilot proposal: 100 citizens, target >=80% independent grievance preparation, median under 10 minutes, >=90% next-step comprehension, >=50% avoidable-visit reduction among relevant cases. These are inherited aspirations, not current field evidence.

## Market and launch

Start with Telugu-speaking households and pension beneficiaries in Andhra Pradesh; expand after validating the two workflows. Estimate market with sourced domestic connection and beneficiary counts for the pitch; no unsupported adoption estimates. A possible future route is partnerships with service centres, community groups and authorised departments, then language/state expansion. No partnerships are claimed.

## Main risk

Institutional dependency: authorised APIs and official procedures may differ or change; actual resolution depends on the responsible department. Other risks: model errors, voice latency, privacy, accessibility gaps, provider cost and network availability. Measure and disclose each; do not confuse a functioning sandbox with public deployment readiness.

## Final founder decision

Stay focused on two journeys, real capabilities, transparent simulation, evidence-based readiness and genuine Wispr usage. Do not claim first prize, public readiness or real-world accessibility before evidence supports it.

Built through voice. Built for voice.


---
