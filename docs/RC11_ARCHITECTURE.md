# Sahaya Vaani RC11 | How a citizen’s request becomes a reviewed action

**The short answer for a judge**

Sarvam converts speech to text and speaks the answer. Gemini proposes a structured interpretation or reads one approved photo. Sahaya Vaani decides what is known, what still needs a question and which actions are allowed. A citizen can reject a reading, correct one amount, or decline a draft without starting again. The only submission destination is our local DEMO ledger. The pension journey prepares paperwork without deciding eligibility.

## 1. One spoken turn

```mermaid
sequenceDiagram
    actor C as Citizen
    participant P as Chrome PWA
    participant S as Express and sessions
    participant A as Sarvam
    participant G as Gemini
    participant R as Civic engine
    participant D as Local DEMO ledger
    C->>P: Choose language and grant session permissions
    P->>S: Create session with explicit mode
    S-->>P: Session ID, version and greeting
    loop Active foreground voice turns
        C->>P: Speak
        P->>P: Detect speech and a pause, stop microphone
        P->>S: POST /api/stt with speech consent and audio
        S->>S: Check session, consent, file limits and signature
        S->>A: Saaras v4 recognition
        A-->>P: Transcript via Express
        P->>S: POST /api/converse with text, version and sequence
        S->>R: Work on an isolated case copy
        alt Exact control or protected action
            R->>R: Check command, revision and authorization
        else Contextual turn with cloud consent
            R->>G: Recent turns, relevant facts, question and topics
            G-->>R: Proposed JSON plan
            R->>R: Validate route, fields, numbers and allowed intent
        else Limited mode
            R->>R: Label limited help and apply local rules
        end
        R->>R: Compare evidence, ask, explain or prepare draft
        opt Explicit reviewed DEMO submission only
            R->>D: Validate fingerprint and publish once
            D-->>R: Receipt or storage error
        end
        R-->>S: Case changes and controlled reply
        S->>S: Reject stale work or advance session version
        S-->>P: Updated view and reply
        P->>S: POST /api/tts with version
        S->>A: Speak the current server reply
        A-->>P: WAV via Express
        P->>P: Play, finish, then resume listening if active
    end
```

The diagram follows a cloud turn. Local camera, repeat and save shortcuts can branch in `public/app.js` before conversation. Browser voice uses the browser recognition engine, which may be remote. Assisted text bypasses microphone capture. Neither mode impersonates Gemini conversation. Image processing is a separate permission even in a text session.

- **On the phone** — `public/voice.js` records a foreground turn with MediaRecorder, measures audio energy, and defaults to a 1.8-second pause. Two empty or echo-like turns pause the loop. Tapping can stop playback. Leaving the page stops active work. There is no background wake word or proven spoken interruption during playback.
- **At the server** — `server.mjs` limits keyed mode to loopback, checks host, origin, session and consent, bounds payloads and provider calls, and rejects malformed media. `sessions.mjs` manages a bearer session, sequence ordering, case copies, cancellation and version checks. The version orders requests. The case revision tracks evidence changes. A token for approving a document, saving or resuming expires after two minutes and is bound to its purpose, case revision and version.
- **Understanding** — `context-model.mjs` requests constrained JSON. `conversation.mjs` supplies recent context, missing facts, unknowns and relevant topic records. The model proposes a route, intent, language and field updates. The application checks enums, field bounds and duplicates. `numeric-turn.mjs` and `spoken-numbers.mjs` check amounts against the utterance. Uncertain corrections require clarification. An exact action command follows separate code.
- **Knowledge** — `civic-knowledge.mjs` filters versioned catalogs by jurisdiction, provider, topic and effective date, returning at most four records. It withholds executable guidance without the required verification and retrieval metadata. Electricity context can include short verified excerpts. Pension context includes topic and status. The knowledge register documents unresolved sources. No new government information was added in RC11.
- **Delivery** — `voice-text.mjs` formats values for speech. `bulbul.mjs` selects Bulbul v4 Flash, including Kavitha for Telugu, with Priya v3 fallback. `adapters.mjs` calls the providers. `gemini-client.mjs` uses independent model settings and at most two attempts within a total budget of 9 seconds for conversation and 15 seconds for vision. The browser discards stale audio and can replay the latest response. Diagnostics contain stage timings and error classes. Camera cues are separate from measured automatic turns.

## 2. One photograph

```mermaid
flowchart TD
    A[Citizen requests a photo] --> B[Pause recognition and explain choices]
    B --> C{Choose a source}
    C -->|Start guided camera| D[Browser permission and rear camera preference]
    D -->|Denied or unavailable| E[Speak options and restore chooser]
    E --> C
    D --> F[Local video to small canvas]
    F --> G{Light, detail, motion and visible margins}
    G -->|Poor or uncertain| H[Spoken hint with cooldown]
    H --> F
    G -->|Sustained acceptable frames| I[Capture one JPEG and stop tracks]
    F -->|Manual shutter| I
    F -->|Cancel or leave| J[Stop tracks and discard local image]
    I --> K{Citizen decision}
    K -->|Retake| D
    K -->|Cancel| J
    K -->|Send photo to Gemini| M[One approved upload to Express]
    C -->|Choose and send file or phone photo| M
    M --> N[Check consent, session, sequence, size and format]
    N --> O[Gemini Vision and service-specific validation]
    O -->|Failed or unreadable| P[Explain and offer retry with prior evidence intact]
    P --> B
    O -->|Proposal| Q[Read back and request approval]
    Q -->|Explicit confirmation and bill period if needed| R[Commit reviewed facts and recompute case]
    Q -->|Reject| S[Discard proposal]
```

`public/camera-dialog.js` coordinates permission, preview, review, cancellation and object URL disposal. `public/guided-camera.js` samples a video-only stream about four times per second, downscaled to 240 pixels on the longest side. It measures central luminance, interframe differences and edge detail in the body of the page. Horizontal and vertical scans must agree on a bright rectangular region with four corners and margins against a darker surface. Small previews, gaps and drifting edges block automatic capture. The shutter requires at least seven qualifying samples spanning at least 1.8 seconds and a short side of at least 480 source pixels. A manual shutter remains available.

These are conservative heuristics. Textured backgrounds can fool them. White desks, rotation, glare, camera noise or sparse forms can prevent capture. They cannot identify the document, prove it is legible or justify a left, right, up or down instruction. No preview stream leaves the browser. Review produces one JPEG up to 2048 pixels on its longest side. The camera closes before upload. The native phone picker and file chooser retain their own explicit choose-and-send actions.

`public/guide-copy.js` supplies fixed English, Telugu and Hindi instructions. A matching local voice is preferred. After cloud consent a missing voice can fall back to a fixed cue via `/api/tts/guide`. That route receives a cue ID and uses the session language. No frame or citizen text goes through that route. The spoken instruction can reveal the kind of problem, such as low light. Session consent prompts rely on local speech or the screen reader. Local video checks need no provider. Reading the page requires a configured, reachable Gemini service.

`router.mjs` selects the extraction prompt. Uploaded audio and photos use bounded in-memory buffers which are cleared after processing. This describes application handling, without a claim about third-party retention. A photo can change the case only through a validated proposal and explicit approval. Failed attempts can flag unclear paperwork and invalidate a draft for safety. They cannot silently replace a confirmed bill or notice. For dates, tariffs and reported values see the [knowledge register](RC9_KNOWLEDGE_REGISTER.md).

## 3. Our engineering and the service boundary

| Concern | What we implement | External dependency |
| --- | --- | --- |
| Voice and access | Permissions, endpointing, silence and echo handling, cancellations, language, replay, speech formatting, cue pacing | Browser media APIs, Saaras and Bulbul |
| Understanding | Bounded context, structured contract, numeric grounding, deterministic routing and revision checks | Gemini proposes JSON |
| Document intelligence | Local measurement and shutter, image consent, typed field validation, provenance and discrepancy handling | Browser camera, Gemini reads an approved image |
| Electricity | `electricity-evidence.mjs`, `electricity-guide.mjs`, `electricity.mjs` compare periods, readings, charges and payment evidence, reconcile amounts and draft a bilingual request | Scoped catalog research with verification limits |
| Pension | `pension-evidence.mjs`, `pension.mjs` derive a notice-specific checklist, compare private name digests, identify inactive records, prepare the application and visit sheet | Reviewed notice and supporting evidence |
| Decisions | `demo-flow.mjs` checks the current draft, fingerprint, explicit review and a five-minute approval window. `demo-store.mjs` validates the delta, publishes once and returns real local status | No government API |
| Continuity | Optional browser summary, separate pension resume approval, AES-256-GCM resume capsule, minimal disk receipts, typed and native capture alternatives | Same origin, private server data folder and functioning browser storage |

The printed energy charge change in the practice pair is ₹1,455, arrears rise ₹500 and other charges fall ₹5. The fixed charge is unchanged. The sum is ₹1,950. This reconciles the totals and leaves the citizen free to request a review. For pension, a name difference is a reason to check the paperwork. An unreadable page never establishes eligibility, a cause of stoppage or a date of restoration.

## 4. Scaling the service catalog

```mermaid
flowchart LR
    subgraph Today[Implemented shared capabilities]
        UI[Voice and guided capture] --> API[Session and media boundaries]
        API --> Core[Context and validation]
        Core --> K[Scoped source retrieval]
        Core --> Power[Electricity rules and documents]
        Core --> Pension[Pension rules and documents]
        Power --> Review[Case revision and approval]
        Pension --> Review
        Review --> Pack[Readback, print and consented save]
        Review --> Demo[Electricity DEMO ledger]
    end
    subgraph Future[Proposed extension points]
        Registry[Versioned service registry] --> Select[Select a small set by need and jurisdiction]
        Select --> Spec[Definitions for fields, evidence, sources and channels]
        Spec --> Rules[Reviewed rule and validation adapters]
        Rules --> Contract[Safety, regression and language tests]
        Contract --> Adapter[Authorized channel or guidance only]
    end
    Core -. future lookup .-> Registry
    Rules -. reuse .-> Review
```

Today the application is a small modular Node service. The two routes share sessions, media, retrieval, confirmation and a print surface. Draft contents, visit planning and checks are still specialized. The route enums, field lists, prompts and some UI labels are wired to two services. Thousands of services and production throughput have not been tested.

For an additional service, first define its jurisdiction, effective dates, supported languages, citizen intents, fields, sensitivity and retention, document schemas, source register, verified channels and actions. Then implement a small reviewed adapter for eligibility or calculations, evidence conflicts, remote versus visit decisions and generated documents. Keep the shared consent check outside the adapter. Run multilingual fixtures for contradicting evidence, missing records, source expiry, refusal, repeat actions and outages before enabling it. Allow only approved adapters, with an independent rollback switch per service. A production submission needs an authorized contract, security review and a real receipt check.

Service count and concurrent usage are separate questions. Current defaults cap sessions at 32 per process, expire idle sessions after 25 minutes and limit each to 36 requests per minute. There are at most three active uploads and four provider calls per process. A larger deployment would need authenticated tenants, encrypted shared session storage, an atomic idempotency store, quotas, provider cost controls, monitoring and load tests. A catalog alone cannot deliver those guarantees.

## 5. Recovery and durability

Session state is volatile. Restarting loses unsaved turns. An approved save replaces one browser summary for this origin. Anyone with access to the same browser profile can see the summary. The encrypted pension capsule also needs the installation key in the private data directory. Restore requires a fresh confirmation. Drafts and approvals do not resume. Deleting the browser copy does not delete a published DEMO ledger entry.

A receipt is written in a private staging directory, its file is flushed and the directory is renamed on the same filesystem. Competing writers must read and match the winning record. A failed publish without a matching record is an error. Linux and Android retain directory synchronization. Windows skips unsupported directory synchronization and retains file flushing. A sudden power failure can therefore lose a recently renamed entry on Windows. The pension key uses exclusive creation and file flushing. It never uses a hard link or directory sync. A corrupt key fails startup rather than silently replacing the key.
