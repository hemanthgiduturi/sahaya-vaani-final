# Current architecture

See the [RC11 implementation and diagrams](RC11_ARCHITECTURE.md) for the two implemented workflows, their safety boundaries and the future service adapter proposal.

# Architecture proposal — inspect existing code before implementing
Retain Node/Express and browser UI if baseline audit supports it. RC5 package declares Node >=22, express, multer, qrcode. Existing modules: public/app.js, server.mjs, preview.mjs, adapters.mjs, router.mjs, electricity.mjs, engine.mjs, knowledge.json. Do not assume their functionality is complete.

Flow: microphone -> STT adapter -> contextual model + case state -> validated tool calls -> deterministic tool engine -> model summary -> TTS adapter -> audible response. Separate vision pipeline (capture/import -> quality check -> extraction -> confirmation -> case state). Camera guidance and no-camera fallback remain accessible. Browser permissions/HTTPS may limit active-session voice. No always-on background mic promise.

Proposed state: session_id, language, journey, version, confirmed facts (value/source/time/confidence), unknowns, evidence references, contradictions, pending action, consent scope/version, case status. Use revision checks so a correction invalidates stale draft and consent. Store minimal data only when permitted. Do not log raw documents or audio by default.

Proposed tools: update/confirm fact; compare bills (deterministic arithmetic); retrieve verified guidance; extract/check documents; assess pension readiness; build draft; request explicit approval; submit demo; get demo status; delete case. Validate schemas and authorisation server-side. Model cannot directly call arbitrary URLs, execute instructions from uploaded documents, or issue official actions. Treat extracted text as untrusted evidence. Sandbox validates payload, uses case ID/idempotency key and returns timestamp/status; isolated from government services. Only consented matching draft version can be sent. Reject duplicate side effects. No production adapter active.

Provider candidates: Sarvam STT/TTS, contextual LLM candidate Sarvam or alternative after verifying current availability, multimodal provider for extraction. RC5 has optional Gemini vision configuration; verify actual model/API and cost. Do not hardcode new unverified model IDs. Test Telugu/mixed speech, output naturalness, latency, privacy, quotas and costs. Separate adapters from logic. Keys via backend secret environment; `.env.example` placeholders; never use personal data in tests. Key-free mode and clearly labelled failures. Bound timeouts/retries; avoid echo, stale callbacks, overlapping responses. Public deployment only after abuse controls, HTTPS and privacy review; protect sensitive state and privileged endpoints.

Proposed API shapes are design guidance, not claims about existing routes. Verify and retain compatible contracts when possible. Deployment: Docker Compose clean checkout without .env, phone local preview via Termux, cloud CI if supported; test Docker in actual suitable environment. No claim cloud automatically offers Docker daemon.
