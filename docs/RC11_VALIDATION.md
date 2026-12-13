# RC11 | Reproducible evidence

**Candidate only.** The application code at `4becc71f020ea9a574f156decd7ba007ea674f5e` was retested in [run 49083900812](https://github.com/hemanthgiduturi/sahaya-vaani-final/actions/runs/49083900812) at `fb2c6b91e57a6ee314914b3a2ae722f3c799807e` with the installation instructions and revised CI. Use the [branch run list](https://github.com/hemanthgiduturi/sahaya-vaani-final/actions/workflows/rc11-check.yml?query=branch%3Around3-development) for the run matching the exact packaged commit. Each package job requires the three preceding checks and verifies the extracted source against the commit. No provider keys, personal documents, paid API calls or official submissions were used in automated verification.

| Check | Observed result | Interpretation |
| --- | --- | --- |
| [Baseline](https://github.com/hemanthgiduturi/sahaya-vaani-final/actions/runs/49082179764) | 165 passed, 0 failed, 0 skipped and five Chrome scripts | The first commit added the private CI file only. Application and tests were identical to RC10. |
| [Linux Node and Chrome](https://github.com/hemanthgiduturi/sahaya-vaani-final/actions/runs/49083900812/job/150984826501) | 179 passed, 0 failed, 0 skipped, 0 cancelled. Six browser scripts passed. Bash install and storage checks passed in a temporary Linux home. | Real Node, Express, local disk and headless Chrome. Browser speech and provider results injected where needed. Linux Bash does not establish Android compatibility. |
| [Windows Server 2025](https://github.com/hemanthgiduturi/sahaya-vaani-final/actions/runs/49083900812/job/150984826520) | 179 passed, 0 failed, 0 skipped, 0 cancelled. Receipt and pension probes passed. PowerShell archive install passed. | Same suite run twice across platforms. Static serving used a directory containing spaces. No physical laptop camera test. |
| [Docker Compose](https://github.com/hemanthgiduturi/sahaya-vaani-final/actions/runs/49083900812/job/150984826289) | Key-free build, config and guided-camera shell verified at startup and after restart | Real container on GitHub runner. Provider flags false. No real AI traffic. |

The original 165 tests are retained, with the server release-label assertion updated from RC10 to RC11. The pension mismatch assertions now require a useful explanation without repeating the name. Eleven new tests in `rc11.test.mjs` and three additional HTTP cases in `server.test.mjs` cover lighting, defocus, missing edges, drift, low resolution, cooldowns, denial, late permission, duplicate capture, encoding cancellation, platform paths, key reload, constrained guide speech, and preservation of previously confirmed evidence on both journeys.

The first [Compose probe](https://github.com/hemanthgiduturi/sahaya-vaani-final/actions/runs/49083582389/job/150983842952) hit a connection reset immediately after container start. The original retry flag handled refused connections but missed this reset. The revised bounded readiness probe checks the actual response and page after startup and restart. [Retest](https://github.com/hemanthgiduturi/sahaya-vaani-final/actions/runs/49083751702) passed. This is evidence of recovery in this setup, without establishing a universal cause of startup failure.

## Browser evidence

| Script in eval | What was exercised |
| --- | --- |
| browser-smoke-RC6.py | Typed correction, bilingual draft, explicit save, offline view and delete |
| voice-smoke-RC7.py | Simulated microphone and providers, replay, audition, private timing export, actual browser decode and cancellation of a synthetic WAV |
| electricity-smoke-RC8.py | Injected bill readings, conflicts, draft, review and refusal, one real local DEMO receipt, duplicate prevention, approved save and fresh lookup after restart with and without typing the reference |
| pension-smoke-RC9.py | Injected notice, matching and mismatched records, unreadable photo, correction, print invocation and save/resume after restart, rejection of a resume request |
| language-smoke-RC10.py | English default, Telugu consent, English switch, Hindi selection and retained case |
| camera-smoke-RC11.py | Actual Chrome video and JPEG encoding from a generated canvas stream with synthetic kit pages. Permission denial, spoken cue events, low light, manual and auto shutter, retake, cancel, page exit, no upload before send, one upload after a double click, unreadable page, provider failure and both services. Speech and extraction injected. No real lens, human listening or interaction with a live model. |

Reproduce with Node 22.8+ using `npm ci --ignore-scripts --no-audit --no-fund`, `npm test` and `node eval/check-demo-storage.mjs`. See [the exact job](../.github/workflows/rc11-check.yml) for the six Python Playwright scripts and Compose assertions. The interactive installation uses the same npm dependency versions as RC10.

## Evidence boundaries

The founder reported an RC9 hard-link permission failure and successful RC10 publication and reload on Android. Those observations are specific to that test location and build. RC11 adds Windows directory handling while keeping file sync and the Android/Linux path. Power-cut durability, microphone audio, speaker intelligibility, foreground permission behavior, real document accuracy, network resilience, latency, TalkBack and independent completion on the Galaxy A15 remain open. A cloud configuration flag cannot demonstrate service availability.

Follow [the live checklist](RC11_FINALE.md) on the intended device. Only observed, correctly attributed results count. G1, G2 and G3 stay open.
