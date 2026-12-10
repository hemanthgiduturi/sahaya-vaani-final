# Sahaya Vaani repository instructions
Read docs/PRODUCT_BLUEPRINT.md, HACKATHON_RULES.md, PROJECT_STATUS.md, ARCHITECTURE.md, VOICE_EXPERIENCE.md, ACCEPTANCE_TESTS.md and BUILD_PLAN.md before changing anything. Paths are relative to docs/ except this file. Official competition rules supersede project plans. Ask owner before advancing if pre-work permission is unclear.

## Non-negotiables
- Exactly two flagship workflows: electricity bill grievance and pension readiness. Preserve original Round 2 commit/release; never force push, delete historical work, or replace the whole repo. Owner-approved separate branch and small reviewable commits only.
- Voice is the primary interface: real contextual model, English default, Telugu and Hindi support, code-mixing, active-session hands-free target. Do not patch phrase lists as the primary intelligence strategy. Keep deterministic validation. No mandatory reading/typing/menu navigation in supported paths after launch permissions.
- Real voice, real document extraction, real generated drafts and workflow tools. Government connectivity sandbox only: spoken and visible DEMO labels, actual sandbox response, explicit approval and idempotency. Never claim official filing or approval.
- No invented procedures, documents, fees, deadlines, evidence or results. Distinguish reported, extracted, calculated, verified and simulated data. Unknown stays unknown. Require confirmation of conflicts before sensitive action.
- Use synthetic documents only for demos. Consent before external transmission, retention, or submission; reject generic acknowledgement as consent. Keep keys server-side; no secrets in repo, outputs, screenshots, logs, browser or fixtures. No production government adapter. Do not expand access or spending without owner consent.
- Preserve key-free startup. Provider failures must be labelled, bounded, recoverable. No fake AI fallback. No new framework/provider/dependency unless justified; validate current provider APIs before integrating. No assumption that ChatGPT Plus covers API usage.
- Prefer focused, minimal changes and phone-friendly UI. Test each milestone. Report actual results, skipped tests and limitations. Never label a mock/automated test as a live device test. Record actual Wispr use only.

## Engineering workflow
1. Inspect repository, identify commit, branches, current commands and constraints; read-only audit first.
2. Propose scope, touched files, tests, risks and rollback; obtain approval for milestone.
3. Run baseline and regression tests; add targeted tests. Use actual package scripts. RC5 uses Node >=22, `node --test`, `node --check public/app.js`, `npm start` and `docker compose up --build` (Docker availability unconfirmed). Do not assume original Round 2 uses same commands.
4. Report diff, tests with counts and logs, limitations, security impacts, manual phone steps, and next gate. Update status; do not claim release readiness until gates pass. Never deploy publicly or submit competition entries without explicit approval.

## Active final-development branch
The founder accepted G0 and authorised the RC5 import and G1 work in `hemanthgiduturi/sahaya-vaani-final` on `round3-development`. The original Round 2 repository is outside the integration path. Keep main unchanged until the owner authorises a merge. The freeze is 11 December 2026 at 12:00 IST. Prefer Samsung Android Chrome and Termux for private keyed testing. Treat the live Android microphone-to-model-to-speech check as required G1 evidence.
